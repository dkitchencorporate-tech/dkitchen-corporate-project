-- 0137 (09/12/2026 · Claude; autorizada por karc0 en el chat el 09/12/2026):
-- Academia obligatoria para el licenciado y Entrenador diario (plan Academia Pro, fases A y B).
--   1. Ruta del licenciado: cobro listo + prueba de 1 € + certificado. Sin las tres, no vende (decisión de Alex 09/12).
--   2. Certificado: 8 lecciones + N1–N3 al 90 % + E1–E4 a pie y en digital + 3 días de Entrenador diario completos.
--      Se sella una vez (licencias.certificada_en). Dirección puede certificar a mano solo licencias de prueba (auditado).
--   3. Bloqueo en la base: dk.cobro_de_vendedor() dice al servidor si el código de un licenciado puede cobrar un alta.
--   4. Entrenador diario: repaso espaciado (cajas de Leitner) y objeciones contra reloj, guardado por persona.
BEGIN;

-- 1 ─ Certificado del licenciado
ALTER TABLE public.licencias ADD COLUMN IF NOT EXISTS certificada_en timestamptz;
ALTER TABLE public.licencias ADD COLUMN IF NOT EXISTS certificada_por text CHECK (certificada_por IN ('academia', 'direccion'));

-- 2 ─ Entrenador diario
CREATE TABLE IF NOT EXISTS public.academia_repaso (
  identidad uuid NOT NULL REFERENCES public.identidades(id) ON DELETE CASCADE,
  tarjeta text NOT NULL CHECK (length(tarjeta) BETWEEN 1 AND 24),
  caja smallint NOT NULL DEFAULT 0 CHECK (caja BETWEEN 0 AND 5),
  proxima date NOT NULL DEFAULT (now() AT TIME ZONE 'Europe/Madrid')::date,
  aciertos integer NOT NULL DEFAULT 0,
  fallos integer NOT NULL DEFAULT 0,
  actualizado timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (identidad, tarjeta)
);
CREATE TABLE IF NOT EXISTS public.academia_practica (
  id bigserial PRIMARY KEY,
  identidad uuid NOT NULL REFERENCES public.identidades(id) ON DELETE CASCADE,
  dia date NOT NULL DEFAULT (now() AT TIME ZONE 'Europe/Madrid')::date,
  tipo text NOT NULL CHECK (tipo IN ('repaso', 'reloj')),
  tarjeta text NOT NULL CHECK (length(tarjeta) BETWEEN 1 AND 24),
  acierto boolean NOT NULL,
  ms integer CHECK (ms BETWEEN 0 AND 600000),
  creado_en timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS academia_practica_identidad_dia ON public.academia_practica (identidad, dia);
ALTER TABLE public.academia_repaso ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academia_repaso FORCE ROW LEVEL SECURITY;
ALTER TABLE public.academia_practica ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academia_practica FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.academia_repaso, public.academia_practica FROM PUBLIC, dk_anon, dk_auth, dk_app;
REVOKE ALL ON SEQUENCE public.academia_practica_id_seq FROM PUBLIC, dk_anon, dk_auth, dk_app;

-- Días con el repaso del día completo (10 respuestas o más) y racha de días seguidos que acaba hoy o ayer.
CREATE OR REPLACE FUNCTION dk.repaso_dias(p_identidad uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO pg_catalog AS $$
  WITH d AS (
    SELECT dia FROM public.academia_practica WHERE identidad = p_identidad AND tipo = 'repaso'
     GROUP BY dia HAVING count(*) >= 10),
  g AS (SELECT dia, dia - (row_number() OVER (ORDER BY dia))::int AS grupo FROM d),
  r AS (SELECT max(dia) AS fin, count(*) AS n FROM g GROUP BY grupo)
  SELECT jsonb_build_object(
    'completos', (SELECT count(*) FROM d),
    'racha', coalesce((SELECT n FROM r WHERE fin >= (now() AT TIME ZONE 'Europe/Madrid')::date - 1 ORDER BY fin DESC LIMIT 1), 0),
    'hoy', (SELECT count(*) FROM public.academia_practica WHERE identidad = p_identidad AND tipo = 'repaso'
             AND dia = (now() AT TIME ZONE 'Europe/Madrid')::date));
$$;

-- 3 ─ Ruta del licenciado (se calcula siempre en la base; nadie la fabrica desde el navegador)
CREATE OR REPLACE FUNCTION dk.licencia_ruta(p_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO pg_catalog AS $$
  SELECT jsonb_build_object(
    'cobro', l.cobro_listo AND l.stripe_cuenta IS NOT NULL,
    'prueba', l.prueba_cobro_en IS NOT NULL,
    'lecciones', (SELECT count(DISTINCT bloque) FROM public.academia_intentos
                   WHERE identidad = l.id AND version = 'leccion' AND aprobado AND bloque IN ('L1','L2','L3','L4','L5','L6','L7','L8')),
    'tests', (SELECT count(DISTINCT bloque) FROM public.academia_intentos WHERE identidad = l.id AND bloque IN ('N1','N2','N3') AND version = 'test' AND nota >= 90),
    'escenarios', (SELECT count(DISTINCT bloque || version) FROM public.academia_intentos
                    WHERE identidad = l.id AND bloque IN ('E1','E2','E3','E4') AND version IN ('pie','digital') AND aprobado),
    'repaso', dk.repaso_dias(l.id),
    'certificada_en', l.certificada_en, 'certificada_por', l.certificada_por,
    'activa', l.estado = 'activa',
    'habilitada', l.estado = 'activa' AND l.cobro_listo AND l.stripe_cuenta IS NOT NULL AND l.prueba_cobro_en IS NOT NULL AND l.certificada_en IS NOT NULL)
  FROM public.licencias l WHERE l.id = p_id;
$$;

-- El licenciado consulta su ruta; si ya cumple todo, se sella el certificado (una sola vez).
CREATE OR REPLACE FUNCTION dk.licencia_mi_ruta()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
DECLARE v_id uuid := dk.identidad_actual(); r jsonb;
BEGIN
  IF NOT coalesce(dk.es_socio(), false) OR NOT EXISTS (SELECT 1 FROM public.licencias WHERE id = v_id) THEN RETURN NULL; END IF;
  r := dk.licencia_ruta(v_id);
  IF r->>'certificada_en' IS NULL AND (r->>'lecciones')::int = 8 AND (r->>'tests')::int = 3 AND (r->>'escenarios')::int = 8
     AND (r->'repaso'->>'completos')::int >= 3 THEN
    UPDATE public.licencias SET certificada_en = now(), certificada_por = 'academia' WHERE id = v_id AND certificada_en IS NULL;
    INSERT INTO public.auditoria (identidad, accion, detalle) VALUES (v_id, 'licencia.certificada', jsonb_build_object('por', 'academia'));
    r := dk.licencia_ruta(v_id);
  END IF;
  RETURN r;
END;
$$;

-- Lecciones en orden: la L(n) solo se registra con la L(n-1) aprobada; y al licenciado, de la L2 en adelante,
-- solo con su cobro listo y la prueba de 1 € pagada.
CREATE OR REPLACE FUNCTION dk.leccion_permitida(p_leccion text)
RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO pg_catalog AS $$
DECLARE v_id uuid := dk.identidad_actual(); v_n int; r jsonb;
BEGIN
  IF p_leccion !~ '^L[1-8]$' THEN RETURN 'lección no válida'; END IF;
  IF dk.rol_admin_actual() = 'direccion' THEN RETURN NULL; END IF;
  v_n := substr(p_leccion, 2)::int;
  IF v_n > 1 AND NOT EXISTS (SELECT 1 FROM public.academia_intentos WHERE identidad = v_id AND bloque = 'L' || (v_n - 1) AND version = 'leccion' AND aprobado) THEN
    RETURN 'Antes tienes que completar la L' || (v_n - 1) || '.';
  END IF;
  IF v_n > 1 AND coalesce(dk.es_socio(), false) THEN
    r := dk.licencia_ruta(v_id);
    IF r IS NOT NULL AND NOT ((r->>'cobro')::boolean AND (r->>'prueba')::boolean) THEN
      RETURN 'Para seguir, deja tu cobro listo en Central → Cobro: Stripe «Activo» y la prueba de 1 € pagada.';
    END IF;
  END IF;
  RETURN NULL;
END;
$$;

-- 4 ─ ¿Puede cobrar un alta este código? (lo pregunta el servidor antes de crear cualquier cobro)
CREATE OR REPLACE FUNCTION dk.cobro_de_vendedor(p_codigo text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO pg_catalog AS $$
  SELECT coalesce((
    SELECT jsonb_build_object('licencia', true, 'cuenta', CASE WHEN (r->>'habilitada')::boolean THEN l.stripe_cuenta END,
                              'habilitada', coalesce((r->>'habilitada')::boolean, false))
      FROM public.socios s JOIN public.licencias l ON l.id = s.id, LATERAL dk.licencia_ruta(l.id) r
     WHERE s.codigo = upper(btrim(p_codigo))),
    jsonb_build_object('licencia', false, 'cuenta', NULL, 'habilitada', true));
$$;

-- 5 ─ Dirección: ver rutas y certificar a mano (solo pruebas; queda auditado)
CREATE OR REPLACE FUNCTION dk.admin_licencias_ruta()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO pg_catalog AS $$
BEGIN
  IF NOT coalesce(dk.es_direccion(), false) THEN RAISE EXCEPTION 'no autorizado' USING ERRCODE = '42501'; END IF;
  RETURN coalesce((SELECT jsonb_object_agg(l.id, dk.licencia_ruta(l.id)) FROM public.licencias l), '{}'::jsonb);
END;
$$;

CREATE OR REPLACE FUNCTION dk.admin_licencia_certificar(p_id uuid, p_motivo text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
BEGIN
  IF NOT coalesce(dk.es_direccion(), false) THEN RAISE EXCEPTION 'no autorizado' USING ERRCODE = '42501'; END IF;
  IF length(btrim(coalesce(p_motivo, ''))) < 5 THEN RAISE EXCEPTION 'indica el motivo' USING ERRCODE = '22023'; END IF;
  UPDATE public.licencias SET certificada_en = now(), certificada_por = 'direccion' WHERE id = p_id AND certificada_en IS NULL;
  INSERT INTO public.auditoria (identidad, accion, detalle)
  VALUES (dk.identidad_actual(), 'licencia.certificada', jsonb_build_object('licencia', p_id, 'por', 'direccion', 'motivo', left(p_motivo, 300)));
END;
$$;

-- 6 ─ Entrenador diario: estado y respuestas (la corrección la hace el servidor con el banco de preguntas)
CREATE OR REPLACE FUNCTION dk.repaso_mio()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO pg_catalog AS $$
DECLARE v_id uuid := dk.identidad_actual();
BEGIN
  IF NOT dk.es_academia() THEN RAISE EXCEPTION 'no autorizado' USING ERRCODE = '42501'; END IF;
  RETURN jsonb_build_object(
    'tarjetas', coalesce((SELECT jsonb_agg(jsonb_build_object('t', tarjeta, 'caja', caja, 'proxima', proxima, 'aciertos', aciertos, 'fallos', fallos))
                           FROM public.academia_repaso WHERE identidad = v_id), '[]'::jsonb),
    'reloj', coalesce((SELECT jsonb_build_object('rondas', count(*), 'aciertos', count(*) FILTER (WHERE acierto),
                         'ms_medio', round(avg(ms) FILTER (WHERE acierto)))
                         FROM public.academia_practica WHERE identidad = v_id AND tipo = 'reloj'), '{}'::jsonb))
    || dk.repaso_dias(v_id);
END;
$$;

CREATE OR REPLACE FUNCTION dk.repaso_anotar(p_tarjeta text, p_acierto boolean, p_tipo text, p_ms integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
DECLARE v_id uuid := dk.identidad_actual(); v_hoy date := (now() AT TIME ZONE 'Europe/Madrid')::date;
        v_caja smallint; v_dias int[] := ARRAY[0, 1, 2, 4, 7, 15];
BEGIN
  IF NOT dk.es_academia() THEN RAISE EXCEPTION 'no autorizado' USING ERRCODE = '42501'; END IF;
  IF p_tipo NOT IN ('repaso', 'reloj') OR p_tarjeta !~ '^[A-Za-z0-9-]{1,24}$' THEN RAISE EXCEPTION 'dato no válido' USING ERRCODE = '22023'; END IF;
  IF (SELECT count(*) FROM public.academia_practica WHERE identidad = v_id AND dia = v_hoy) >= 300 THEN
    RAISE EXCEPTION 'límite diario de práctica' USING ERRCODE = 'P0001';
  END IF;
  INSERT INTO public.academia_practica (identidad, tipo, tarjeta, acierto, ms)
  VALUES (v_id, p_tipo, p_tarjeta, p_acierto, CASE WHEN p_ms BETWEEN 0 AND 600000 THEN p_ms END);
  IF p_tipo = 'repaso' THEN
    SELECT caja INTO v_caja FROM public.academia_repaso WHERE identidad = v_id AND tarjeta = p_tarjeta;
    v_caja := CASE WHEN p_acierto THEN least(coalesce(v_caja, 0) + 1, 5) ELSE 0 END;
    INSERT INTO public.academia_repaso (identidad, tarjeta, caja, proxima, aciertos, fallos, actualizado)
    VALUES (v_id, p_tarjeta, v_caja, v_hoy + CASE WHEN p_acierto THEN v_dias[v_caja + 1] ELSE 1 END,
            CASE WHEN p_acierto THEN 1 ELSE 0 END, CASE WHEN p_acierto THEN 0 ELSE 1 END, now())
    ON CONFLICT (identidad, tarjeta) DO UPDATE SET caja = excluded.caja, proxima = excluded.proxima,
      aciertos = academia_repaso.aciertos + excluded.aciertos, fallos = academia_repaso.fallos + excluded.fallos, actualizado = now();
  END IF;
  RETURN dk.repaso_dias(v_id);
END;
$$;

REVOKE ALL ON FUNCTION dk.repaso_dias(uuid), dk.licencia_ruta(uuid), dk.licencia_mi_ruta(), dk.leccion_permitida(text),
  dk.cobro_de_vendedor(text), dk.admin_licencias_ruta(), dk.admin_licencia_certificar(uuid, text),
  dk.repaso_mio(), dk.repaso_anotar(text, boolean, text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION dk.licencia_mi_ruta(), dk.leccion_permitida(text), dk.admin_licencias_ruta(),
  dk.admin_licencia_certificar(uuid, text), dk.repaso_mio(), dk.repaso_anotar(text, boolean, text, integer) TO dk_auth;
GRANT EXECUTE ON FUNCTION dk.cobro_de_vendedor(text) TO dk_aprovisionamiento;

COMMIT;
