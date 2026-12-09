-- 0140 (09/12/2026 · Claude; autorizada por Alex en el chat): Mi Agencia operativa.
--  1. Datos fiscales del licenciado (proveedor en los contratos automáticos): 4.º candado antes de la primera alta.
--  2. Tareas propias de cada licenciado (aisladas; Central las ve todas).
--  3. Plan semanal: el objetivo lo fija el licenciado (sugerido 15 visitas + 30 contactos).
--  4. Orden del día y semana: se montan solos con tareas, seguimientos, ruta, propuestas abiertas, tickets y repaso.
--  5. Central: resumen de todas las agencias (solo Dirección).
BEGIN;

-- 1 ─ Datos fiscales ─────────────────────────────────────────────────────────────
ALTER TABLE public.licencias ADD COLUMN IF NOT EXISTS fiscal_nombre text CHECK (char_length(fiscal_nombre) BETWEEN 2 AND 120);
ALTER TABLE public.licencias ADD COLUMN IF NOT EXISTS fiscal_nif text CHECK (fiscal_nif ~ '^[A-Z0-9]{9}$');
ALTER TABLE public.licencias ADD COLUMN IF NOT EXISTS fiscal_domicilio text CHECK (char_length(fiscal_domicilio) BETWEEN 8 AND 200);
ALTER TABLE public.licencias ADD COLUMN IF NOT EXISTS fiscal_en timestamptz;

-- NIF (DNI con letra de control), NIE (X/Y/Z con letra de control) o CIF (formato).
CREATE OR REPLACE FUNCTION dk.nif_valido(p text)
RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path TO pg_catalog AS $$
DECLARE v text := upper(regexp_replace(coalesce(p, ''), '[\s.-]', '', 'g')); n bigint;
BEGIN
  IF v ~ '^[0-9]{8}[A-Z]$' THEN
    n := substr(v, 1, 8)::bigint;
    RETURN substr('TRWAGMYFPDXBNJZSQVHLCKE', (n % 23)::int + 1, 1) = substr(v, 9, 1);
  ELSIF v ~ '^[XYZ][0-9]{7}[A-Z]$' THEN
    n := (translate(substr(v, 1, 1), 'XYZ', '012') || substr(v, 2, 7))::bigint;
    RETURN substr('TRWAGMYFPDXBNJZSQVHLCKE', (n % 23)::int + 1, 1) = substr(v, 9, 1);
  ELSIF v ~ '^[ABCDEFGHJNPQRSUVW][0-9]{7}[0-9A-J]$' THEN
    RETURN true;
  END IF;
  RETURN false;
END $$;

CREATE OR REPLACE FUNCTION dk.licencia_fiscal_mia()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO pg_catalog AS $$
  SELECT jsonb_build_object('nombre', l.fiscal_nombre, 'nif', l.fiscal_nif, 'domicilio', l.fiscal_domicilio, 'en', l.fiscal_en)
    FROM public.licencias l WHERE l.id = dk.identidad_actual();
$$;

CREATE OR REPLACE FUNCTION dk.licencia_fiscal_guardar(p_nombre text, p_nif text, p_domicilio text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
DECLARE v_nif text := upper(regexp_replace(coalesce(p_nif, ''), '[\s.-]', '', 'g'));
        v_nom text := btrim(regexp_replace(coalesce(p_nombre, ''), '\s+', ' ', 'g'));
        v_dom text := btrim(regexp_replace(coalesce(p_domicilio, ''), '\s+', ' ', 'g'));
BEGIN
  IF NOT dk.es_socio() THEN RAISE EXCEPTION 'Solo el licenciado' USING ERRCODE = '42501'; END IF;
  IF char_length(v_nom) NOT BETWEEN 2 AND 120 THEN RAISE EXCEPTION 'Escribe tu nombre completo o la razón social' USING ERRCODE = '22023'; END IF;
  IF NOT dk.nif_valido(v_nif) THEN RAISE EXCEPTION 'El NIF, NIE o CIF no es válido. Revisa números y letra' USING ERRCODE = '22023'; END IF;
  IF char_length(v_dom) NOT BETWEEN 8 AND 200 THEN RAISE EXCEPTION 'Escribe el domicilio fiscal completo (calle, número, código postal y localidad)' USING ERRCODE = '22023'; END IF;
  UPDATE public.licencias SET fiscal_nombre = v_nom, fiscal_nif = v_nif, fiscal_domicilio = v_dom, fiscal_en = now()
   WHERE id = dk.identidad_actual();
  IF NOT FOUND THEN RAISE EXCEPTION 'Licencia no encontrada' USING ERRCODE = 'P0002'; END IF;
  INSERT INTO public.auditoria (identidad, accion, detalle) VALUES (dk.identidad_actual(), 'licencia.fiscal', jsonb_build_object('nif_final', right(v_nif, 3)));
  RETURN dk.licencia_fiscal_mia();
END $$;

-- Para el contrato del cliente: el proveedor es el licenciado dueño de esa cuenta de Stripe.
CREATE OR REPLACE FUNCTION dk.licencia_fiscal_por_cuenta(p_cuenta text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO pg_catalog AS $$
  SELECT jsonb_build_object('nombre', l.fiscal_nombre, 'nif', l.fiscal_nif, 'domicilio', l.fiscal_domicilio, 'email', i.email::text)
    FROM public.licencias l JOIN public.identidades i ON i.id = l.id
   WHERE l.stripe_cuenta = p_cuenta AND l.fiscal_en IS NOT NULL;
$$;

-- Ruta: los datos fiscales pasan a ser condición para estar habilitada.
CREATE OR REPLACE FUNCTION dk.licencia_ruta(p_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO pg_catalog AS $$
  SELECT jsonb_build_object(
    'cobro', l.cobro_listo AND l.stripe_cuenta IS NOT NULL,
    'prueba', l.prueba_cobro_en IS NOT NULL,
    'fiscal', l.fiscal_en IS NOT NULL,
    'lecciones', (SELECT count(DISTINCT bloque) FROM public.academia_intentos
                   WHERE identidad = l.id AND version = 'leccion' AND aprobado AND bloque IN ('L1','L2','L3','L4','L5','L6','L7','L8')),
    'tests', (SELECT count(DISTINCT bloque) FROM public.academia_intentos WHERE identidad = l.id AND bloque IN ('N1','N2','N3') AND version = 'test' AND nota >= 90),
    'escenarios', (SELECT count(DISTINCT bloque || version) FROM public.academia_intentos
                    WHERE identidad = l.id AND bloque IN ('E1','E2','E3','E4') AND version IN ('pie','digital') AND aprobado),
    'repaso', dk.repaso_dias(l.id),
    'certificada_en', l.certificada_en, 'certificada_por', l.certificada_por,
    'activa', l.estado = 'activa',
    'habilitada', l.estado = 'activa' AND l.cobro_listo AND l.stripe_cuenta IS NOT NULL AND l.prueba_cobro_en IS NOT NULL
                  AND l.fiscal_en IS NOT NULL AND l.certificada_en IS NOT NULL)
  FROM public.licencias l WHERE l.id = p_id;
$$;

-- 2 ─ Tareas ─────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.agencia_tareas (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  identidad  uuid NOT NULL REFERENCES public.identidades(id) ON DELETE CASCADE,
  titulo     text NOT NULL CHECK (char_length(titulo) BETWEEN 2 AND 140),
  detalle    text CHECK (char_length(detalle) <= 1000),
  tipo       text NOT NULL DEFAULT 'tarea' CHECK (tipo IN ('tarea', 'visita', 'llamada', 'seguimiento', 'formacion', 'gestion')),
  fecha      date,
  hora       time,
  prioridad  smallint NOT NULL DEFAULT 2 CHECK (prioridad BETWEEN 1 AND 3),
  prospecto  uuid REFERENCES public.prospectos(id) ON DELETE SET NULL,
  hecha_en   timestamptz,
  creado_en  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS agencia_tareas_idx ON public.agencia_tareas (identidad, hecha_en, fecha);
ALTER TABLE public.agencia_tareas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agencia_tareas FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.agencia_tareas FROM PUBLIC, dk_anon, dk_auth, dk_app;

CREATE OR REPLACE FUNCTION dk.agencia_tarea_guardar(p_id uuid, p_titulo text, p_detalle text, p_tipo text, p_fecha date, p_hora time,
                                                    p_prioridad smallint, p_prospecto uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
DECLARE v_yo uuid := dk.identidad_actual(); v_id uuid;
BEGIN
  IF NOT dk.es_socio() THEN RAISE EXCEPTION 'Solo el licenciado' USING ERRCODE = '42501'; END IF;
  IF char_length(btrim(coalesce(p_titulo, ''))) NOT BETWEEN 2 AND 140 THEN RAISE EXCEPTION 'Escribe la tarea (de 2 a 140 letras)' USING ERRCODE = '22023'; END IF;
  IF p_fecha IS NOT NULL AND p_fecha NOT BETWEEN current_date - 365 AND current_date + 730 THEN RAISE EXCEPTION 'Fecha fuera de rango' USING ERRCODE = '22023'; END IF;
  IF p_prospecto IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.prospectos WHERE id = p_prospecto AND comercial_id = v_yo) THEN
    RAISE EXCEPTION 'Ese negocio no está en tu prospección' USING ERRCODE = '42501';
  END IF;
  IF p_id IS NULL THEN
    IF (SELECT count(*) FROM public.agencia_tareas WHERE identidad = v_yo AND hecha_en IS NULL) >= 1000 THEN
      RAISE EXCEPTION 'Tienes 1.000 tareas abiertas: cierra o borra alguna antes' USING ERRCODE = '54000';
    END IF;
    INSERT INTO public.agencia_tareas (identidad, titulo, detalle, tipo, fecha, hora, prioridad, prospecto)
    VALUES (v_yo, btrim(p_titulo), nullif(btrim(coalesce(p_detalle, '')), ''), coalesce(p_tipo, 'tarea'), p_fecha, p_hora, coalesce(p_prioridad, 2), p_prospecto)
    RETURNING id INTO v_id;
  ELSE
    UPDATE public.agencia_tareas SET titulo = btrim(p_titulo), detalle = nullif(btrim(coalesce(p_detalle, '')), ''), tipo = coalesce(p_tipo, 'tarea'),
           fecha = p_fecha, hora = p_hora, prioridad = coalesce(p_prioridad, 2), prospecto = p_prospecto
     WHERE id = p_id AND identidad = v_yo RETURNING id INTO v_id;
    IF v_id IS NULL THEN RAISE EXCEPTION 'Tarea no encontrada' USING ERRCODE = 'P0002'; END IF;
  END IF;
  RETURN v_id;
END $$;

CREATE OR REPLACE FUNCTION dk.agencia_tarea_estado(p_id uuid, p_accion text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
BEGIN
  IF NOT dk.es_socio() THEN RAISE EXCEPTION 'Solo el licenciado' USING ERRCODE = '42501'; END IF;
  IF p_accion = 'hecha' THEN UPDATE public.agencia_tareas SET hecha_en = now() WHERE id = p_id AND identidad = dk.identidad_actual();
  ELSIF p_accion = 'abrir' THEN UPDATE public.agencia_tareas SET hecha_en = NULL WHERE id = p_id AND identidad = dk.identidad_actual();
  ELSIF p_accion = 'manana' THEN UPDATE public.agencia_tareas SET fecha = current_date + 1 WHERE id = p_id AND identidad = dk.identidad_actual();
  ELSIF p_accion = 'borrar' THEN DELETE FROM public.agencia_tareas WHERE id = p_id AND identidad = dk.identidad_actual();
  ELSE RAISE EXCEPTION 'Acción no válida' USING ERRCODE = '22023'; END IF;
  IF NOT FOUND THEN RAISE EXCEPTION 'Tarea no encontrada' USING ERRCODE = 'P0002'; END IF;
END $$;

CREATE OR REPLACE FUNCTION dk.agencia_tareas_mias(p_desde date, p_hasta date)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO pg_catalog AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'titulo', t.titulo, 'detalle', t.detalle, 'tipo', t.tipo, 'fecha', t.fecha, 'hora', t.hora,
           'prioridad', t.prioridad, 'prospecto', t.prospecto, 'negocio', p.nombre, 'hecha_en', t.hecha_en)
           ORDER BY t.hecha_en NULLS FIRST, t.fecha NULLS LAST, t.hora NULLS LAST, t.prioridad), '[]'::jsonb)
    FROM public.agencia_tareas t LEFT JOIN public.prospectos p ON p.id = t.prospecto
   WHERE dk.es_socio() AND t.identidad = dk.identidad_actual()
     AND (t.hecha_en IS NULL OR t.hecha_en > now() - interval '14 days')
     AND (p_desde IS NULL OR t.fecha IS NULL OR t.fecha >= p_desde OR t.hecha_en IS NULL)
     AND (p_hasta IS NULL OR t.fecha IS NULL OR t.fecha <= p_hasta);
$$;

-- 3 ─ Plan semanal ───────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.agencia_plan (
  identidad        uuid PRIMARY KEY REFERENCES public.identidades(id) ON DELETE CASCADE,
  visitas_semana   smallint NOT NULL DEFAULT 15 CHECK (visitas_semana BETWEEN 1 AND 200),
  contactos_semana smallint NOT NULL DEFAULT 30 CHECK (contactos_semana BETWEEN 1 AND 500),
  zona             text CHECK (char_length(zona) <= 80),
  actualizado_en   timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.agencia_plan ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agencia_plan FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.agencia_plan FROM PUBLIC, dk_anon, dk_auth, dk_app;

CREATE OR REPLACE FUNCTION dk.agencia_plan_guardar(p_visitas smallint, p_contactos smallint, p_zona text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
BEGIN
  IF NOT dk.es_socio() THEN RAISE EXCEPTION 'Solo el licenciado' USING ERRCODE = '42501'; END IF;
  IF p_visitas NOT BETWEEN 1 AND 200 OR p_contactos NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'Objetivo fuera de rango' USING ERRCODE = '22023'; END IF;
  INSERT INTO public.agencia_plan (identidad, visitas_semana, contactos_semana, zona)
  VALUES (dk.identidad_actual(), p_visitas, p_contactos, nullif(btrim(coalesce(p_zona, '')), ''))
  ON CONFLICT (identidad) DO UPDATE SET visitas_semana = excluded.visitas_semana, contactos_semana = excluded.contactos_semana,
                                        zona = excluded.zona, actualizado_en = now();
END $$;

-- 4 ─ Orden del día y semana ─────────────────────────────────────────────────────
-- Semana de lunes a domingo (hora de Madrid). Visitas = eventos «visita»; contactos = llamada, WhatsApp, DM y correo.
CREATE OR REPLACE FUNCTION dk.agencia_dia(p_yo uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO pg_catalog AS $$
  WITH hoy AS (SELECT (now() AT TIME ZONE 'Europe/Madrid')::date AS d),
       lunes AS (SELECT (SELECT d FROM hoy) - (extract(isodow FROM (SELECT d FROM hoy))::int - 1) AS d)
  SELECT jsonb_build_object(
    'hoy', (SELECT d FROM hoy),
    'plan', coalesce((SELECT jsonb_build_object('visitas', visitas_semana, 'contactos', contactos_semana, 'zona', zona, 'propio', true)
                        FROM public.agencia_plan WHERE identidad = p_yo),
                     jsonb_build_object('visitas', 15, 'contactos', 30, 'zona', NULL, 'propio', false)),
    'semana', jsonb_build_object(
      'visitas', (SELECT count(*) FROM public.prospecto_eventos e WHERE e.identidad = p_yo AND e.tipo = 'visita'
                    AND (e.creado_en AT TIME ZONE 'Europe/Madrid')::date >= (SELECT d FROM lunes)),
      'contactos', (SELECT count(*) FROM public.prospecto_eventos e WHERE e.identidad = p_yo AND e.tipo IN ('llamada', 'whatsapp', 'dm', 'correo')
                    AND (e.creado_en AT TIME ZONE 'Europe/Madrid')::date >= (SELECT d FROM lunes)),
      'altas', (SELECT count(*) FROM public.restaurantes r WHERE r.socio_id = p_yo
                    AND (r.creado_en AT TIME ZONE 'Europe/Madrid')::date >= (SELECT d FROM lunes))),
    'tareas', coalesce((SELECT jsonb_agg(jsonb_build_object('id', t.id, 'titulo', t.titulo, 'tipo', t.tipo, 'fecha', t.fecha, 'hora', t.hora,
                          'prioridad', t.prioridad, 'negocio', p.nombre, 'prospecto', t.prospecto, 'vencida', t.fecha < (SELECT d FROM hoy))
                          ORDER BY t.fecha, t.hora NULLS LAST, t.prioridad)
                         FROM public.agencia_tareas t LEFT JOIN public.prospectos p ON p.id = t.prospecto
                        WHERE t.identidad = p_yo AND t.hecha_en IS NULL AND t.fecha <= (SELECT d FROM hoy)), '[]'::jsonb),
    'seguimientos', coalesce((SELECT jsonb_agg(jsonb_build_object('id', p.id, 'nombre', p.nombre, 'zona', p.zona, 'estado', p.estado,
                          'accion', p.siguiente_accion, 'fecha', p.siguiente_fecha, 'telefono', p.telefono, 'vencido', p.siguiente_fecha < (SELECT d FROM hoy))
                          ORDER BY p.siguiente_fecha)
                         FROM public.prospectos p
                        WHERE p.comercial_id = p_yo AND p.siguiente_fecha <= (SELECT d FROM hoy) AND NOT p.no_contactar
                          AND p.estado NOT IN ('cliente', 'descartado')), '[]'::jsonb),
    'ruta', coalesce((SELECT jsonb_agg(jsonb_build_object('id', p.id, 'nombre', p.nombre, 'direccion', p.direccion, 'estado', p.estado) ORDER BY p.ruta_orden NULLS LAST)
                         FROM public.prospectos p WHERE p.comercial_id = p_yo AND p.ruta_fecha = (SELECT d FROM hoy)), '[]'::jsonb),
    'calientes', coalesce((SELECT jsonb_agg(jsonb_build_object('id', p.id, 'nombre', p.nombre, 'vista_en', p.propuesta_vista_en, 'vistas', p.propuesta_vistas)
                          ORDER BY p.propuesta_vista_en DESC)
                         FROM public.prospectos p WHERE p.comercial_id = p_yo AND p.propuesta_vista_en > now() - interval '3 days'
                          AND p.estado NOT IN ('cliente', 'descartado')), '[]'::jsonb),
    'tickets', (SELECT count(*) FROM public.tickets_soporte t JOIN public.restaurantes r ON r.id = t.restaurante_id
                 WHERE r.socio_id = p_yo AND t.estado NOT IN ('respondido', 'cerrado')),
    'repaso', dk.repaso_dias(p_yo));
$$;

CREATE OR REPLACE FUNCTION dk.agencia_hoy()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO pg_catalog AS $$
  SELECT CASE WHEN dk.es_socio() THEN dk.agencia_dia(dk.identidad_actual()) END;
$$;

-- Planificación: 7 días desde p_lunes con tareas, seguimientos y ruta de cada día.
CREATE OR REPLACE FUNCTION dk.agencia_semana(p_lunes date)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO pg_catalog AS $$
  SELECT CASE WHEN dk.es_socio() THEN coalesce(jsonb_agg(jsonb_build_object(
      'dia', g.d,
      'tareas', coalesce((SELECT jsonb_agg(jsonb_build_object('id', t.id, 'titulo', t.titulo, 'tipo', t.tipo, 'hora', t.hora, 'hecha', t.hecha_en IS NOT NULL)
                            ORDER BY t.hora NULLS LAST) FROM public.agencia_tareas t
                          WHERE t.identidad = dk.identidad_actual() AND t.fecha = g.d), '[]'::jsonb),
      'seguimientos', coalesce((SELECT jsonb_agg(jsonb_build_object('id', p.id, 'nombre', p.nombre, 'accion', p.siguiente_accion))
                          FROM public.prospectos p WHERE p.comercial_id = dk.identidad_actual() AND p.siguiente_fecha = g.d
                            AND p.estado NOT IN ('cliente', 'descartado')), '[]'::jsonb),
      'ruta', (SELECT count(*) FROM public.prospectos p WHERE p.comercial_id = dk.identidad_actual() AND p.ruta_fecha = g.d)
    ) ORDER BY g.d), '[]'::jsonb) END
  FROM generate_series(p_lunes, p_lunes + 6, interval '1 day') AS s(x), LATERAL (SELECT s.x::date AS d) g;
$$;

-- 5 ─ Central: todas las agencias ────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION dk.admin_agencias()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO pg_catalog AS $$
BEGIN
  IF NOT coalesce(dk.es_direccion(), false) THEN RAISE EXCEPTION 'no autorizado' USING ERRCODE = '42501'; END IF;
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object(
      'id', l.id, 'nombre', i.nombre, 'email', i.email::text, 'estado', l.estado,
      'fiscal', l.fiscal_en IS NOT NULL,
      'dia', dk.agencia_dia(l.id) - 'ruta' - 'calientes' - 'seguimientos' - 'tareas',
      'tareas_abiertas', (SELECT count(*) FROM public.agencia_tareas t WHERE t.identidad = l.id AND t.hecha_en IS NULL),
      'tareas_vencidas', (SELECT count(*) FROM public.agencia_tareas t WHERE t.identidad = l.id AND t.hecha_en IS NULL AND t.fecha < current_date),
      'seguimientos_vencidos', (SELECT count(*) FROM public.prospectos p WHERE p.comercial_id = l.id AND p.siguiente_fecha < current_date
                                  AND p.estado NOT IN ('cliente', 'descartado')),
      'ultimo_acceso', (SELECT max(a.creado_en) FROM public.accesos a WHERE a.identidad = l.id AND a.resultado = 'ok'))
    ORDER BY i.nombre) FROM public.licencias l JOIN public.identidades i ON i.id = l.id), '[]'::jsonb);
END $$;

-- Permisos ───────────────────────────────────────────────────────────────────────
REVOKE ALL ON FUNCTION dk.nif_valido(text), dk.licencia_fiscal_mia(), dk.licencia_fiscal_guardar(text, text, text),
  dk.licencia_fiscal_por_cuenta(text), dk.agencia_tarea_guardar(uuid, text, text, text, date, time, smallint, uuid),
  dk.agencia_tarea_estado(uuid, text), dk.agencia_tareas_mias(date, date), dk.agencia_plan_guardar(smallint, smallint, text),
  dk.agencia_dia(uuid), dk.agencia_hoy(), dk.agencia_semana(date), dk.admin_agencias() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION dk.nif_valido(text) TO dk_auth, dk_aprovisionamiento;
GRANT EXECUTE ON FUNCTION dk.licencia_fiscal_mia(), dk.licencia_fiscal_guardar(text, text, text),
  dk.agencia_tarea_guardar(uuid, text, text, text, date, time, smallint, uuid), dk.agencia_tarea_estado(uuid, text),
  dk.agencia_tareas_mias(date, date), dk.agencia_plan_guardar(smallint, smallint, text), dk.agencia_hoy(), dk.agencia_semana(date),
  dk.admin_agencias() TO dk_auth;
GRANT EXECUTE ON FUNCTION dk.licencia_fiscal_por_cuenta(text) TO dk_aprovisionamiento;
-- agencia_dia(uuid) no se concede a nadie: solo la usan agencia_hoy y admin_agencias (SECURITY DEFINER).

COMMIT;
