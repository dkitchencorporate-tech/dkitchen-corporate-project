-- 0142 · Vigilancia de licenciados y Código de conducta (10/12/2026 · Alex, revisado con su abogado)
--
-- 1. Estado «suspendida» de la licencia (desconexión de Stripe, incumplimiento grave): no vende, conserva el acceso
--    de lectura. Los restaurantes NUNCA se cortan por esto: DKitchen sigue dándoles servicio (contrato, 12.3 y 6.6).
-- 2. Registro de lo que pasa con los cobros de los clientes de cada licenciado (pagado, fallido, devuelto, disputa,
--    cancelada) y del estado de su cuenta de Stripe. Solo cobros creados por la Plataforma: el resto de su negocio
--    no se lee ni se guarda.
-- 3. Incidencias por licenciado, con gravedad, para que Dirección actúe (una abierta por tipo; se acumulan las veces).
-- 4. Código de conducta del licenciado: se acepta al final de la puesta en marcha (después de cobro, datos fiscales y
--    certificado) y sin él no se habilitan las altas. Queda la versión, la fecha y la IP.
BEGIN;

-- 1 ─ Licencia: suspensión y conducta ──────────────────────────────────────────────
ALTER TABLE public.licencias DROP CONSTRAINT IF EXISTS licencias_estado_check;
ALTER TABLE public.licencias ADD CONSTRAINT licencias_estado_check
  CHECK (estado IN ('activa', 'cancelada', 'reembolsada', 'impagada', 'suspendida'));
ALTER TABLE public.licencias
  ADD COLUMN IF NOT EXISTS suspendida_en        timestamptz,
  ADD COLUMN IF NOT EXISTS suspension_motivo    text,
  ADD COLUMN IF NOT EXISTS conducta_version     text,
  ADD COLUMN IF NOT EXISTS conducta_aceptada_en timestamptz,
  ADD COLUMN IF NOT EXISTS conducta_ip          text;

-- 2 ─ Eventos de cobro de sus clientes ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.licencia_eventos (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  licencia         uuid NOT NULL REFERENCES public.licencias(id) ON DELETE CASCADE,
  cuenta           text NOT NULL,
  tipo             text NOT NULL CHECK (tipo IN ('pagado', 'fallido', 'devuelto', 'disputa', 'cancelada',
                                                 'cuenta_parada', 'cuenta_activa', 'desconectada')),
  ref              text NOT NULL,
  cliente          text,
  importe_centimos integer,
  creado_en        timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tipo, ref)
);
CREATE INDEX IF NOT EXISTS licencia_eventos_idx ON public.licencia_eventos (licencia, creado_en DESC);
ALTER TABLE public.licencia_eventos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.licencia_eventos FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.licencia_eventos FROM PUBLIC, dk_anon, dk_auth, dk_app;

-- 3 ─ Incidencias ──────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.licencia_incidencias (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  licencia    uuid NOT NULL REFERENCES public.licencias(id) ON DELETE CASCADE,
  tipo        text NOT NULL CHECK (tipo IN ('desconexion', 'cuenta_parada', 'cobro_no_emitido', 'disputa', 'devolucion',
                                            'cancelacion', 'impago_cliente', 'conducta')),
  gravedad    text NOT NULL CHECK (gravedad IN ('aviso', 'grave')),
  titulo      text NOT NULL,
  detalle     jsonb NOT NULL DEFAULT '{}'::jsonb,
  estado      text NOT NULL DEFAULT 'abierta' CHECK (estado IN ('abierta', 'resuelta')),
  nota        text,
  creado_en   timestamptz NOT NULL DEFAULT now(),
  resuelta_en timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS licencia_incidencias_abierta ON public.licencia_incidencias (licencia, tipo) WHERE estado = 'abierta';
ALTER TABLE public.licencia_incidencias ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.licencia_incidencias FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.licencia_incidencias FROM PUBLIC, dk_anon, dk_auth, dk_app;

-- Abre (o suma una vez más a) la incidencia abierta de ese tipo.
CREATE OR REPLACE FUNCTION dk.licencia_incidencia_abrir(p_licencia uuid, p_tipo text, p_gravedad text, p_titulo text, p_detalle jsonb)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
DECLARE v_nueva boolean;
BEGIN
  INSERT INTO public.licencia_incidencias (licencia, tipo, gravedad, titulo, detalle)
  VALUES (p_licencia, p_tipo, p_gravedad, left(p_titulo, 200), coalesce(p_detalle, '{}'::jsonb) || jsonb_build_object('veces', 1))
  ON CONFLICT (licencia, tipo) WHERE estado = 'abierta' DO UPDATE
    SET detalle = public.licencia_incidencias.detalle || coalesce(p_detalle, '{}'::jsonb)
                  || jsonb_build_object('veces', coalesce((public.licencia_incidencias.detalle->>'veces')::int, 1) + 1, 'ultima', now()),
        gravedad = CASE WHEN p_gravedad = 'grave' THEN 'grave' ELSE public.licencia_incidencias.gravedad END
  RETURNING (xmax = 0) INTO v_nueva;
  RETURN v_nueva;
END;
$$;

-- Webhook / vigilancia: anota un evento. Devuelve si es nuevo y a quién avisar.
CREATE OR REPLACE FUNCTION dk.licencia_evento(p_cuenta text, p_tipo text, p_ref text, p_cliente text, p_importe integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
DECLARE v_l record; v_nuevo boolean := false;
BEGIN
  SELECT l.id, i.email::text AS email, s.nombre, s.codigo INTO v_l
    FROM public.licencias l JOIN public.identidades i ON i.id = l.id LEFT JOIN public.socios s ON s.id = l.id
   WHERE l.stripe_cuenta = p_cuenta;
  IF v_l.id IS NULL THEN RETURN jsonb_build_object('nuevo', false); END IF;
  INSERT INTO public.licencia_eventos (licencia, cuenta, tipo, ref, cliente, importe_centimos)
  VALUES (v_l.id, p_cuenta, p_tipo, left(coalesce(p_ref, ''), 120), left(p_cliente, 200), p_importe)
  ON CONFLICT (tipo, ref) DO NOTHING;
  v_nuevo := FOUND;
  IF v_nuevo THEN
    IF p_tipo = 'disputa' THEN
      PERFORM dk.licencia_incidencia_abrir(v_l.id, 'disputa', 'grave', 'Un cliente ha abierto una disputa con su banco',
        jsonb_build_object('ref', p_ref, 'cliente', p_cliente, 'importe', p_importe));
    ELSIF p_tipo = 'devuelto' THEN
      PERFORM dk.licencia_incidencia_abrir(v_l.id, 'devolucion', 'aviso', 'Devolución a un cliente',
        jsonb_build_object('ref', p_ref, 'cliente', p_cliente, 'importe', p_importe));
    ELSIF p_tipo = 'cancelada' THEN
      PERFORM dk.licencia_incidencia_abrir(v_l.id, 'cancelacion', 'aviso', 'Suscripción de un cliente cancelada',
        jsonb_build_object('ref', p_ref, 'cliente', p_cliente));
    ELSIF p_tipo = 'fallido' THEN
      PERFORM dk.licencia_incidencia_abrir(v_l.id, 'impago_cliente', 'aviso', 'Cobro fallido a un cliente',
        jsonb_build_object('ref', p_ref, 'cliente', p_cliente, 'importe', p_importe));
    ELSIF p_tipo = 'cuenta_parada' THEN
      PERFORM dk.licencia_incidencia_abrir(v_l.id, 'cuenta_parada', 'grave', 'Stripe ha parado los cobros de su cuenta', '{}'::jsonb);
    END IF;
  END IF;
  RETURN jsonb_build_object('nuevo', v_nuevo, 'licencia', v_l.id, 'email', v_l.email, 'nombre', v_l.nombre, 'codigo', v_l.codigo);
END;
$$;

-- Un cobro con metadata de producto que no creó la Plataforma (el webhook ya lo detecta y avisa).
CREATE OR REPLACE FUNCTION dk.licencia_cobro_no_emitido(p_cuenta text, p_factura text, p_cliente text, p_importe integer)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path TO pg_catalog AS $$
  SELECT dk.licencia_incidencia_abrir(l.id, 'cobro_no_emitido', 'grave', 'Cobro de un producto DKitchen hecho fuera de la Plataforma',
           jsonb_build_object('factura', p_factura, 'cliente', p_cliente, 'importe', p_importe))
    FROM public.licencias l WHERE l.stripe_cuenta = p_cuenta;
$$;

-- Desconexión de su Stripe (aviso de Stripe o vigilancia diaria): suspende la licencia y abre la incidencia grave
-- con la lista de sus clientes. Idempotente: «nuevo» solo la primera vez.
CREATE OR REPLACE FUNCTION dk.licencia_desconectada(p_cuenta text, p_origen text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
DECLARE v_l record; v_rest jsonb; v_nueva boolean;
BEGIN
  SELECT l.id, l.estado, i.email::text AS email, s.nombre, s.codigo INTO v_l
    FROM public.licencias l JOIN public.identidades i ON i.id = l.id LEFT JOIN public.socios s ON s.id = l.id
   WHERE l.stripe_cuenta = p_cuenta;
  IF v_l.id IS NULL THEN RETURN jsonb_build_object('nuevo', false); END IF;
  SELECT coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'nombre', r.nombre, 'acceso', r.estado_acceso,
                                                'impago_desde', r.pago_fallido_desde) ORDER BY r.nombre), '[]'::jsonb)
    INTO v_rest FROM public.restaurantes r WHERE r.stripe_cuenta = p_cuenta;
  UPDATE public.licencias
     SET estado = CASE WHEN estado IN ('activa', 'impagada') THEN 'suspendida' ELSE estado END,
         suspendida_en = coalesce(suspendida_en, now()),
         suspension_motivo = coalesce(suspension_motivo, 'Ha desconectado su cuenta de Stripe de la Plataforma'),
         cobro_listo = false
   WHERE id = v_l.id;
  INSERT INTO public.licencia_eventos (licencia, cuenta, tipo, ref) VALUES (v_l.id, p_cuenta, 'desconectada', p_cuenta || ':' || to_char(now(), 'YYYY-MM-DD'))
  ON CONFLICT (tipo, ref) DO NOTHING;
  v_nueva := dk.licencia_incidencia_abrir(v_l.id, 'desconexion', 'grave', 'Ha desconectado su cuenta de Stripe',
               jsonb_build_object('origen', p_origen, 'clientes', v_rest, 'detectada', now()));
  INSERT INTO public.auditoria (identidad, accion, detalle)
  VALUES (NULL, 'licencia.desconectada', jsonb_build_object('licencia', v_l.id, 'origen', p_origen, 'clientes', jsonb_array_length(v_rest)));
  RETURN jsonb_build_object('nuevo', v_nueva, 'licencia', v_l.id, 'email', v_l.email, 'nombre', v_l.nombre, 'codigo', v_l.codigo, 'clientes', v_rest);
END;
$$;

-- Vigilancia diaria: cuentas a comprobar contra Stripe.
CREATE OR REPLACE FUNCTION dk.licencias_a_vigilar()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO pg_catalog AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object('licencia', l.id, 'cuenta', l.stripe_cuenta, 'cobro_listo', l.cobro_listo)), '[]'::jsonb)
    FROM public.licencias l WHERE l.stripe_cuenta IS NOT NULL AND l.estado IN ('activa', 'impagada');
$$;

-- Resumen diario para Dirección: incidencias abiertas y clientes en impago por licenciado.
CREATE OR REPLACE FUNCTION dk.vigilancia_resumen()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO pg_catalog AS $$
  SELECT jsonb_build_object(
    'incidencias', (SELECT coalesce(jsonb_agg(jsonb_build_object('licenciado', s.nombre, 'tipo', x.tipo, 'gravedad', x.gravedad,
                                     'titulo', x.titulo, 'veces', coalesce((x.detalle->>'veces')::int, 1), 'desde', x.creado_en) ORDER BY x.gravedad DESC, x.creado_en), '[]'::jsonb)
                      FROM public.licencia_incidencias x LEFT JOIN public.socios s ON s.id = x.licencia WHERE x.estado = 'abierta'),
    'impagos', (SELECT coalesce(jsonb_agg(jsonb_build_object('licenciado', s.nombre, 'cliente', r.nombre, 'desde', r.pago_fallido_desde, 'acceso', r.estado_acceso)), '[]'::jsonb)
                  FROM public.restaurantes r JOIN public.licencias l ON l.stripe_cuenta = r.stripe_cuenta LEFT JOIN public.socios s ON s.id = l.id
                 WHERE r.pago_fallido_desde IS NOT NULL));
$$;

-- 4 ─ Código de conducta ───────────────────────────────────────────────────────────
-- Se acepta al final de la puesta en marcha (decisión de Alex: después, no antes).
CREATE OR REPLACE FUNCTION dk.licencia_conducta_aceptar(p_version text, p_ip text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
DECLARE v_id uuid := dk.identidad_actual(); v_l record;
BEGIN
  IF NOT coalesce(dk.es_socio(), false) THEN RAISE EXCEPTION 'Solo el licenciado' USING ERRCODE = '42501'; END IF;
  IF p_version IS NULL OR p_version !~ '^CC-[0-9]+\.[0-9]+$' THEN RAISE EXCEPTION 'Versión no válida' USING ERRCODE = '22023'; END IF;
  SELECT * INTO v_l FROM public.licencias WHERE id = v_id;
  IF v_l.id IS NULL THEN RAISE EXCEPTION 'No tienes licencia' USING ERRCODE = '42501'; END IF;
  IF NOT (v_l.cobro_listo AND v_l.stripe_cuenta IS NOT NULL AND v_l.prueba_cobro_en IS NOT NULL
          AND v_l.fiscal_en IS NOT NULL AND v_l.certificada_en IS NOT NULL) THEN
    RAISE EXCEPTION 'Este es el último paso: primero completa tu cobro, tus datos fiscales y tu certificado.' USING ERRCODE = '22023';
  END IF;
  UPDATE public.licencias SET conducta_version = p_version, conducta_aceptada_en = now(), conducta_ip = left(p_ip, 64) WHERE id = v_id;
  INSERT INTO public.auditoria (identidad, accion, detalle) VALUES (v_id, 'licencia.conducta', jsonb_build_object('version', p_version));
  RETURN jsonb_build_object('ok', true, 'version', p_version);
END;
$$;

CREATE OR REPLACE FUNCTION dk.licencia_conducta_mia()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO pg_catalog AS $$
  SELECT jsonb_build_object('version', l.conducta_version, 'en', l.conducta_aceptada_en)
    FROM public.licencias l WHERE l.id = dk.identidad_actual();
$$;

-- 5 ─ Dirección: vigilancia, resolver incidencias y reactivar ──────────────────────
CREATE OR REPLACE FUNCTION dk.admin_vigilancia(p_limite int DEFAULT 60)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO pg_catalog AS $$
BEGIN
  IF NOT dk.es_direccion() THEN RAISE EXCEPTION 'no autorizado' USING ERRCODE = '42501'; END IF;
  RETURN jsonb_build_object(
    'licenciados', (SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', l.id, 'nombre', s.nombre, 'codigo', s.codigo, 'estado', l.estado, 'suspension_motivo', l.suspension_motivo,
        'cuenta', l.stripe_cuenta IS NOT NULL, 'cobro_listo', l.cobro_listo, 'conducta', l.conducta_version,
        'clientes', (SELECT count(*) FROM public.restaurantes r WHERE r.stripe_cuenta = l.stripe_cuenta),
        'clientes_impago', (SELECT count(*) FROM public.restaurantes r WHERE r.stripe_cuenta = l.stripe_cuenta AND r.pago_fallido_desde IS NOT NULL),
        'pagado_30d', (SELECT coalesce(sum(importe_centimos), 0) FROM public.licencia_eventos e WHERE e.licencia = l.id AND e.tipo = 'pagado' AND e.creado_en > now() - interval '30 days'),
        'fallidos_30d', (SELECT count(*) FROM public.licencia_eventos e WHERE e.licencia = l.id AND e.tipo = 'fallido' AND e.creado_en > now() - interval '30 days'),
        'devueltos_30d', (SELECT count(*) FROM public.licencia_eventos e WHERE e.licencia = l.id AND e.tipo = 'devuelto' AND e.creado_en > now() - interval '30 days'),
        'disputas_30d', (SELECT count(*) FROM public.licencia_eventos e WHERE e.licencia = l.id AND e.tipo = 'disputa' AND e.creado_en > now() - interval '30 days'),
        'cancelados_30d', (SELECT count(*) FROM public.licencia_eventos e WHERE e.licencia = l.id AND e.tipo = 'cancelada' AND e.creado_en > now() - interval '30 days')
      ) ORDER BY s.nombre), '[]'::jsonb) FROM public.licencias l LEFT JOIN public.socios s ON s.id = l.id),
    'incidencias', (SELECT coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'licenciado', s.nombre, 'tipo', x.tipo, 'gravedad', x.gravedad,
        'titulo', x.titulo, 'detalle', x.detalle, 'estado', x.estado, 'nota', x.nota, 'creado_en', x.creado_en, 'resuelta_en', x.resuelta_en)
        ORDER BY (x.estado = 'abierta') DESC, (x.gravedad = 'grave') DESC, x.creado_en DESC), '[]'::jsonb)
      FROM (SELECT * FROM public.licencia_incidencias ORDER BY creado_en DESC LIMIT 200) x LEFT JOIN public.socios s ON s.id = x.licencia),
    'eventos', (SELECT coalesce(jsonb_agg(jsonb_build_object('licenciado', s.nombre, 'tipo', e.tipo, 'cliente', e.cliente,
        'importe', e.importe_centimos, 'en', e.creado_en) ORDER BY e.creado_en DESC), '[]'::jsonb)
      FROM (SELECT * FROM public.licencia_eventos ORDER BY creado_en DESC LIMIT least(greatest(p_limite, 1), 200)) e LEFT JOIN public.socios s ON s.id = e.licencia),
    'impagos', (dk.vigilancia_resumen())->'impagos');
END;
$$;

CREATE OR REPLACE FUNCTION dk.admin_incidencia_resolver(p_id uuid, p_nota text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
BEGIN
  IF NOT dk.es_direccion() THEN RAISE EXCEPTION 'no autorizado' USING ERRCODE = '42501'; END IF;
  IF char_length(btrim(coalesce(p_nota, ''))) < 3 THEN RAISE EXCEPTION 'Escribe cómo se ha resuelto' USING ERRCODE = '22023'; END IF;
  UPDATE public.licencia_incidencias SET estado = 'resuelta', resuelta_en = now(), nota = left(btrim(p_nota), 1000)
   WHERE id = p_id AND estado = 'abierta';
  INSERT INTO public.auditoria (identidad, accion, detalle) VALUES (dk.identidad_actual(), 'licencia.incidencia_resuelta', jsonb_build_object('id', p_id));
END;
$$;

-- Suspender a mano (incumplimiento del Código de conducta) o reactivar tras resolverlo.
CREATE OR REPLACE FUNCTION dk.admin_licencia_suspension(p_licencia uuid, p_suspender boolean, p_motivo text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
BEGIN
  IF NOT dk.es_direccion() THEN RAISE EXCEPTION 'no autorizado' USING ERRCODE = '42501'; END IF;
  IF char_length(btrim(coalesce(p_motivo, ''))) < 3 THEN RAISE EXCEPTION 'Escribe el motivo' USING ERRCODE = '22023'; END IF;
  IF p_suspender THEN
    UPDATE public.licencias SET estado = 'suspendida', suspendida_en = now(), suspension_motivo = left(btrim(p_motivo), 300)
     WHERE id = p_licencia AND estado IN ('activa', 'impagada');
    PERFORM dk.licencia_incidencia_abrir(p_licencia, 'conducta', 'grave', left(btrim(p_motivo), 200), jsonb_build_object('suspendida', now()));
  ELSE
    UPDATE public.licencias SET estado = 'activa', suspendida_en = NULL, suspension_motivo = NULL WHERE id = p_licencia AND estado = 'suspendida';
  END IF;
  INSERT INTO public.auditoria (identidad, accion, detalle)
  VALUES (dk.identidad_actual(), CASE WHEN p_suspender THEN 'licencia.suspendida' ELSE 'licencia.reactivada' END,
          jsonb_build_object('licencia', p_licencia, 'motivo', left(btrim(p_motivo), 300)));
END;
$$;


-- 6 ─ La habilitación exige también el Código de conducta (licencia_ruta → cobro_de_vendedor la usa).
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
    'conducta', l.conducta_aceptada_en IS NOT NULL, 'conducta_version', l.conducta_version,
    'activa', l.estado = 'activa', 'suspendida', l.estado = 'suspendida', 'suspension_motivo', l.suspension_motivo,
    'habilitada', l.estado = 'activa' AND l.cobro_listo AND l.stripe_cuenta IS NOT NULL AND l.prueba_cobro_en IS NOT NULL
                  AND l.fiscal_en IS NOT NULL AND l.certificada_en IS NOT NULL
                  AND l.conducta_aceptada_en IS NOT NULL)
  FROM public.licencias l WHERE l.id = p_id;
$$;

-- 7 ─ Texto del candado de lecciones: «Mi Agencia → Cobro» (decía «Central», nombre antiguo).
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
      RETURN 'Para seguir, activa tu cobro en Mi Agencia → Cobro: Stripe y la prueba de 1 €.';
    END IF;
  END IF;
  RETURN NULL;
END;
$$;

-- 8 ─ Permisos ─────────────────────────────────────────────────────────────────────
REVOKE ALL ON FUNCTION dk.licencia_incidencia_abrir(uuid, text, text, text, jsonb), dk.licencia_evento(text, text, text, text, integer),
  dk.licencia_cobro_no_emitido(text, text, text, integer), dk.licencia_desconectada(text, text), dk.licencias_a_vigilar(),
  dk.vigilancia_resumen(), dk.licencia_conducta_aceptar(text, text), dk.licencia_conducta_mia(), dk.admin_vigilancia(int),
  dk.admin_incidencia_resolver(uuid, text), dk.admin_licencia_suspension(uuid, boolean, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION dk.licencia_evento(text, text, text, text, integer), dk.licencia_cobro_no_emitido(text, text, text, integer),
  dk.licencia_desconectada(text, text), dk.licencias_a_vigilar(), dk.vigilancia_resumen() TO dk_aprovisionamiento;
GRANT EXECUTE ON FUNCTION dk.licencia_conducta_aceptar(text, text), dk.licencia_conducta_mia(), dk.admin_vigilancia(int),
  dk.admin_incidencia_resolver(uuid, text), dk.admin_licencia_suspension(uuid, boolean, text) TO dk_auth;

COMMIT;
