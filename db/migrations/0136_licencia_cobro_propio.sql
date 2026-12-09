-- 0136 (09/12/2026 · Claude; se aplica SOLO con autorización expresa de karc0):
-- Agencia DKitchen · el licenciado cobra con SU pasarela (contrato de licencia v3, cláusulas 4.2, 5 y 6).
--   1. Su cuenta Stripe (Standard, a su nombre) en public.licencias; «cobro_listo» cuando Stripe le deja cobrar.
--   2. Los locales que capta quedan ligados a esa cuenta (restaurantes.stripe_cuenta): su panel opera allí.
--   3. Solicitudes de otra pasarela (SumUp, Revolut, KungfuPay u otra): las revisa dirección.
--   4. Liquidación mensual de la tarifa de uso (5.1-5.4): una fila por licenciado y mes, con su detalle.
-- El dinero de sus clientes nunca pasa por DKitchen (6.3): aquí solo se guardan ids de Stripe e importes.
BEGIN;

-- 1 ─ Cuenta de cobro del licenciado
ALTER TABLE public.licencias ADD COLUMN IF NOT EXISTS stripe_cuenta text UNIQUE CHECK (stripe_cuenta ~ '^acct_[A-Za-z0-9]+$');
ALTER TABLE public.licencias ADD COLUMN IF NOT EXISTS cobro_listo boolean NOT NULL DEFAULT false;
ALTER TABLE public.licencias ADD COLUMN IF NOT EXISTS cobro_revisado_en timestamptz;
ALTER TABLE public.licencias ADD COLUMN IF NOT EXISTS tarjeta_lista boolean NOT NULL DEFAULT false;
ALTER TABLE public.licencias ADD COLUMN IF NOT EXISTS prueba_cobro_en timestamptz;
ALTER TABLE public.licencias ADD COLUMN IF NOT EXISTS prueba_cobro_factura text;

-- 2 ─ Local ligado a la cuenta del licenciado que lo cobra
ALTER TABLE public.restaurantes ADD COLUMN IF NOT EXISTS stripe_cuenta text CHECK (stripe_cuenta ~ '^acct_[A-Za-z0-9]+$');

-- 3 ─ Solicitudes de otra pasarela
CREATE TABLE IF NOT EXISTS public.licencia_pasarelas (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  licencia   uuid NOT NULL REFERENCES public.licencias(id) ON DELETE CASCADE,
  pasarela   text NOT NULL CHECK (pasarela IN ('sumup', 'revolut', 'kungfupay', 'otra')),
  detalle    text NOT NULL DEFAULT '' CHECK (length(detalle) <= 600),
  estado     text NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'aprobada', 'rechazada')),
  respuesta  text,
  creado_en  timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.licencia_pasarelas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.licencia_pasarelas FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.licencia_pasarelas FROM PUBLIC, dk_anon, dk_auth, dk_app;

-- 4 ─ Liquidaciones mensuales de la tarifa de uso
CREATE TABLE IF NOT EXISTS public.licencia_liquidaciones (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  licencia        uuid NOT NULL REFERENCES public.licencias(id) ON DELETE CASCADE,
  periodo         date NOT NULL CHECK (extract(day FROM periodo) = 1),
  detalle         jsonb NOT NULL DEFAULT '{}'::jsonb,
  base_centimos   integer NOT NULL DEFAULT 0 CHECK (base_centimos >= 0),
  tarifa_centimos integer NOT NULL DEFAULT 0 CHECK (tarifa_centimos >= 0),
  factura         text,
  estado          text NOT NULL DEFAULT 'calculada' CHECK (estado IN ('calculada', 'sin_tarifa', 'facturada', 'pagada', 'impagada', 'error')),
  error           text,
  creado_en       timestamptz NOT NULL DEFAULT now(),
  actualizado_en  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (licencia, periodo)
);
ALTER TABLE public.licencia_liquidaciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.licencia_liquidaciones FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.licencia_liquidaciones FROM PUBLIC, dk_anon, dk_auth, dk_app;

-- ── Funciones del licenciado (dk_auth, socio con 2FA superado en esta sesión) ──

CREATE OR REPLACE FUNCTION dk.licencia_mia()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO pg_catalog AS $$
  SELECT CASE WHEN NOT dk.es_socio() THEN NULL ELSE (
    SELECT jsonb_build_object(
      'id', l.id, 'plan', l.plan, 'estado', l.estado, 'codigo', s.codigo, 'nombre', s.nombre,
      'stripe_cuenta', l.stripe_cuenta, 'cobro_listo', l.cobro_listo, 'tarjeta_lista', l.tarjeta_lista,
      'stripe_cliente', l.stripe_cliente, 'stripe_suscripcion', l.stripe_suscripcion,
      'garantia_hasta', l.garantia_hasta, 'pagado_en', l.pagado_en, 'prueba_cobro_en', l.prueba_cobro_en,
      'email', i.email,
      'pasarelas', coalesce((SELECT jsonb_agg(jsonb_build_object('pasarela', p.pasarela, 'detalle', p.detalle, 'estado', p.estado,
                     'respuesta', p.respuesta, 'creado_en', p.creado_en) ORDER BY p.creado_en DESC)
                     FROM public.licencia_pasarelas p WHERE p.licencia = l.id), '[]'::jsonb),
      'liquidaciones', coalesce((SELECT jsonb_agg(jsonb_build_object('periodo', q.periodo, 'base', q.base_centimos, 'tarifa', q.tarifa_centimos,
                     'estado', q.estado, 'detalle', q.detalle, 'factura', q.factura) ORDER BY q.periodo DESC)
                     FROM public.licencia_liquidaciones q WHERE q.licencia = l.id), '[]'::jsonb))
      FROM public.licencias l
      JOIN public.socios s ON s.id = l.id
      JOIN public.identidades i ON i.id = l.id
     WHERE l.id = dk.identidad_actual()) END;
$$;

-- Guarda la cuenta Standard que el servidor acaba de crear para el licenciado (solo la primera vez).
CREATE OR REPLACE FUNCTION dk.licencia_fijar_cuenta(p_cuenta text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
DECLARE v text;
BEGIN
  IF NOT dk.es_socio() THEN RAISE EXCEPTION 'Solo el licenciado' USING ERRCODE = '42501'; END IF;
  IF p_cuenta !~ '^acct_[A-Za-z0-9]+$' THEN RAISE EXCEPTION 'Cuenta no válida' USING ERRCODE = '22023'; END IF;
  UPDATE public.licencias SET stripe_cuenta = coalesce(stripe_cuenta, p_cuenta)
   WHERE id = dk.identidad_actual() AND estado = 'activa'
   RETURNING stripe_cuenta INTO v;
  IF v IS NULL THEN RAISE EXCEPTION 'Licencia no activa' USING ERRCODE = 'P0002'; END IF;
  INSERT INTO public.auditoria (identidad, accion, detalle)
  VALUES (dk.identidad_actual(), 'licencia.cuenta', jsonb_build_object('cuenta', v));
  RETURN v;
END $$;

CREATE OR REPLACE FUNCTION dk.licencia_pedir_pasarela(p_pasarela text, p_detalle text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
DECLARE v uuid;
BEGIN
  IF NOT dk.es_socio() THEN RAISE EXCEPTION 'Solo el licenciado' USING ERRCODE = '42501'; END IF;
  IF (SELECT count(*) FROM public.licencia_pasarelas WHERE licencia = dk.identidad_actual() AND estado = 'pendiente') >= 3 THEN
    RAISE EXCEPTION 'Ya tienes solicitudes pendientes' USING ERRCODE = 'P0001';
  END IF;
  INSERT INTO public.licencia_pasarelas (licencia, pasarela, detalle)
  SELECT l.id, p_pasarela, left(btrim(coalesce(p_detalle, '')), 600)
    FROM public.licencias l WHERE l.id = dk.identidad_actual() AND l.estado = 'activa'
  RETURNING id INTO v;
  IF v IS NULL THEN RAISE EXCEPTION 'Licencia no activa' USING ERRCODE = 'P0002'; END IF;
  RETURN v;
END $$;

-- ── Funciones del servidor (dk_aprovisionamiento) ──

CREATE OR REPLACE FUNCTION dk.licencia_marcar_cobro(p_cuenta text, p_listo boolean)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path TO pg_catalog AS $$
  UPDATE public.licencias SET cobro_listo = p_listo, cobro_revisado_en = now() WHERE stripe_cuenta = p_cuenta;
$$;

CREATE OR REPLACE FUNCTION dk.licencia_marcar_tarjeta(p_id uuid, p_lista boolean)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path TO pg_catalog AS $$
  UPDATE public.licencias SET tarjeta_lista = p_lista WHERE id = p_id;
$$;

-- ¿Esta cuenta es la de un licenciado? (el webhook ignora todo lo demás que llegue por Connect)
CREATE OR REPLACE FUNCTION dk.es_cuenta_licencia(p_cuenta text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO pg_catalog AS $$
  SELECT EXISTS (SELECT 1 FROM public.licencias WHERE stripe_cuenta = p_cuenta);
$$;

-- Venta nueva con el código de un vendedor: su cuenta, solo si su licencia está activa y su cobro listo.
CREATE OR REPLACE FUNCTION dk.cuenta_cobro_de_vendedor(p_codigo text)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO pg_catalog AS $$
  SELECT l.stripe_cuenta FROM public.socios s JOIN public.licencias l ON l.id = s.id
   WHERE s.codigo = upper(btrim(p_codigo)) AND s.activo AND l.estado = 'activa' AND l.cobro_listo AND l.stripe_cuenta IS NOT NULL;
$$;

CREATE OR REPLACE FUNCTION dk.cuenta_cobro_de_restaurante(p_restaurante uuid)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO pg_catalog AS $$
  SELECT stripe_cuenta FROM public.restaurantes WHERE id = p_restaurante;
$$;

-- Tras un cobro en la cuenta de un licenciado: el local (por su cliente de Stripe) queda ligado a ella.
CREATE OR REPLACE FUNCTION dk.restaurante_marcar_cuenta(p_cliente text, p_cuenta text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path TO pg_catalog AS $$
  UPDATE public.restaurantes SET stripe_cuenta = p_cuenta
   WHERE stripe_customer_id = p_cliente AND stripe_cuenta IS NULL
     AND EXISTS (SELECT 1 FROM public.licencias WHERE stripe_cuenta = p_cuenta);
$$;

-- Licenciados a liquidar: los que tienen cuenta (aunque hoy esté parada: se liquida lo ya cobrado).
CREATE OR REPLACE FUNCTION dk.licencias_para_liquidar()
RETURNS TABLE (id uuid, plan text, estado text, stripe_cuenta text, stripe_cliente text, email text, nombre text, codigo text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO pg_catalog AS $$
  SELECT l.id, l.plan, l.estado, l.stripe_cuenta, l.stripe_cliente, i.email, s.nombre, s.codigo
    FROM public.licencias l JOIN public.socios s ON s.id = l.id JOIN public.identidades i ON i.id = l.id
   WHERE l.stripe_cuenta IS NOT NULL;
$$;

CREATE OR REPLACE FUNCTION dk.liquidacion_guardar(p_licencia uuid, p_periodo date, p_detalle jsonb, p_base integer,
  p_tarifa integer, p_factura text, p_estado text, p_error text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path TO pg_catalog AS $$
  INSERT INTO public.licencia_liquidaciones (licencia, periodo, detalle, base_centimos, tarifa_centimos, factura, estado, error)
  VALUES (p_licencia, p_periodo, p_detalle, p_base, p_tarifa, p_factura, p_estado, p_error)
  ON CONFLICT (licencia, periodo) DO UPDATE SET
    detalle = EXCLUDED.detalle, base_centimos = EXCLUDED.base_centimos, tarifa_centimos = EXCLUDED.tarifa_centimos,
    factura = coalesce(EXCLUDED.factura, licencia_liquidaciones.factura), estado = EXCLUDED.estado,
    error = EXCLUDED.error, actualizado_en = now();
$$;

CREATE OR REPLACE FUNCTION dk.liquidacion_de(p_licencia uuid, p_periodo date)
RETURNS TABLE (estado text, factura text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO pg_catalog AS $$
  SELECT estado, factura FROM public.licencia_liquidaciones WHERE licencia = p_licencia AND periodo = p_periodo;
$$;

-- El webhook marca la factura de la tarifa como pagada o impagada.
CREATE OR REPLACE FUNCTION dk.liquidacion_por_factura(p_factura text, p_estado text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path TO pg_catalog AS $$
  UPDATE public.licencia_liquidaciones SET estado = p_estado, actualizado_en = now()
   WHERE factura = p_factura AND p_estado IN ('pagada', 'impagada');
$$;

REVOKE ALL ON FUNCTION dk.licencia_mia(), dk.licencia_fijar_cuenta(text), dk.licencia_pedir_pasarela(text, text),
  dk.licencia_marcar_cobro(text, boolean), dk.licencia_marcar_tarjeta(uuid, boolean), dk.es_cuenta_licencia(text),
  dk.cuenta_cobro_de_vendedor(text), dk.cuenta_cobro_de_restaurante(uuid), dk.restaurante_marcar_cuenta(text, text),
  dk.licencias_para_liquidar(), dk.liquidacion_guardar(uuid, date, jsonb, integer, integer, text, text, text),
  dk.liquidacion_de(uuid, date), dk.liquidacion_por_factura(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION dk.licencia_mia(), dk.licencia_fijar_cuenta(text), dk.licencia_pedir_pasarela(text, text) TO dk_auth;
GRANT EXECUTE ON FUNCTION dk.licencia_marcar_cobro(text, boolean), dk.licencia_marcar_tarjeta(uuid, boolean), dk.es_cuenta_licencia(text),
  dk.cuenta_cobro_de_vendedor(text), dk.cuenta_cobro_de_restaurante(uuid), dk.restaurante_marcar_cuenta(text, text),
  dk.licencias_para_liquidar(), dk.liquidacion_guardar(uuid, date, jsonb, integer, integer, text, text, text),
  dk.liquidacion_de(uuid, date), dk.liquidacion_por_factura(text, text) TO dk_aprovisionamiento;

-- 5 ─ Soporte: el licenciado responde los tickets de SUS clientes (contrato de licencia: él da el soporte a su cliente).
CREATE OR REPLACE FUNCTION dk.socio_responder_ticket(p_ticket uuid, p_respuesta text, p_cerrar boolean)
RETURNS TABLE (email text, asunto text, restaurante text) LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
#variable_conflict use_column
BEGIN
  IF NOT dk.es_socio() THEN RAISE EXCEPTION 'Solo el licenciado' USING ERRCODE = '42501'; END IF;
  IF length(btrim(coalesce(p_respuesta, ''))) NOT BETWEEN 1 AND 4000 THEN RAISE EXCEPTION 'Respuesta vacía o demasiado larga' USING ERRCODE = '22023'; END IF;
  RETURN QUERY
  UPDATE public.tickets_soporte t
     SET respuesta = btrim(p_respuesta), estado = CASE WHEN p_cerrar THEN 'cerrado' ELSE 'respondido' END, respondido_en = now()
    FROM public.restaurantes r JOIN public.identidades i ON i.id = r.propietario
   WHERE t.id = p_ticket AND r.id = t.restaurante_id AND r.socio_id = dk.identidad_actual()
     AND EXISTS (SELECT 1 FROM public.licencias l WHERE l.id = dk.identidad_actual() AND l.estado = 'activa')
  RETURNING i.email::text, t.asunto, r.nombre;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ticket no encontrado' USING ERRCODE = 'P0002'; END IF;
  INSERT INTO public.auditoria (identidad, accion, detalle) VALUES (dk.identidad_actual(), 'licencia.ticket', jsonb_build_object('ticket', p_ticket));
END $$;
REVOKE ALL ON FUNCTION dk.socio_responder_ticket(uuid, text, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION dk.socio_responder_ticket(uuid, text, boolean) TO dk_auth;

-- 6 ─ Control al momento (regla antifraude P0001): solo cuenta lo que la Plataforma creó en la cuenta del licenciado.
--     Una factura o suscripción hecha a mano en su Stripe, aunque copie nuestra metadata, nunca da un alta.
CREATE TABLE IF NOT EXISTS public.licencia_emitidos (
  id        text PRIMARY KEY CHECK (id ~ '^(in|sub)_[A-Za-z0-9]+$'),
  cuenta    text NOT NULL,
  creado_en timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.licencia_emitidos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.licencia_emitidos FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.licencia_emitidos FROM PUBLIC, dk_anon, dk_auth, dk_app;

-- Cada cobro que entra en la cuenta de un licenciado, al momento (lo ve Central sin esperar a fin de mes).
CREATE TABLE IF NOT EXISTS public.licencia_cobros (
  factura       text PRIMARY KEY,
  cuenta        text NOT NULL,
  producto      text NOT NULL,
  cliente       text,
  base_centimos integer NOT NULL CHECK (base_centimos >= 0),
  total_centimos integer NOT NULL CHECK (total_centimos >= 0),
  pagado_en     timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.licencia_cobros ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.licencia_cobros FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.licencia_cobros FROM PUBLIC, dk_anon, dk_auth, dk_app;
CREATE INDEX IF NOT EXISTS licencia_cobros_cuenta_idx ON public.licencia_cobros (cuenta, pagado_en DESC);


CREATE OR REPLACE FUNCTION dk.licencia_emitido_anotar(p_cuenta text, p_id text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path TO pg_catalog AS $$
  INSERT INTO public.licencia_emitidos (id, cuenta)
  SELECT p_id, p_cuenta WHERE EXISTS (SELECT 1 FROM public.licencias WHERE stripe_cuenta = p_cuenta)
  ON CONFLICT (id) DO NOTHING;
$$;

CREATE OR REPLACE FUNCTION dk.licencia_emitido_valido(p_cuenta text, p_ids text[])
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO pg_catalog AS $$
  SELECT EXISTS (SELECT 1 FROM public.licencia_emitidos WHERE cuenta = p_cuenta AND id = ANY (p_ids));
$$;

CREATE OR REPLACE FUNCTION dk.licencia_cobro_anotar(p_cuenta text, p_factura text, p_producto text, p_cliente text, p_base integer, p_total integer)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path TO pg_catalog AS $$
  INSERT INTO public.licencia_cobros (factura, cuenta, producto, cliente, base_centimos, total_centimos)
  VALUES (p_factura, p_cuenta, p_producto, left(p_cliente, 200), greatest(p_base, 0), greatest(p_total, 0))
  ON CONFLICT (factura) DO NOTHING;
$$;

CREATE OR REPLACE FUNCTION dk.licencia_prueba_ok(p_cuenta text, p_factura text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path TO pg_catalog AS $$
  UPDATE public.licencias SET prueba_cobro_en = coalesce(prueba_cobro_en, now()), prueba_cobro_factura = coalesce(prueba_cobro_factura, p_factura)
   WHERE stripe_cuenta = p_cuenta;
$$;

-- 7 ─ Central (dirección): licenciados, su cobro y lo que cobran al momento; respuesta a las solicitudes de pasarela.
CREATE OR REPLACE FUNCTION dk.admin_licencias()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO pg_catalog AS $$
BEGIN
  IF NOT coalesce(dk.es_direccion(), false) THEN RAISE EXCEPTION 'no autorizado' USING ERRCODE = '42501'; END IF;
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object(
      'id', l.id, 'nombre', s.nombre, 'codigo', s.codigo, 'email', i.email, 'plan', l.plan, 'estado', l.estado,
      'pagado_en', l.pagado_en, 'garantia_hasta', l.garantia_hasta, 'stripe_cuenta', l.stripe_cuenta,
      'cobro_listo', l.cobro_listo, 'tarjeta_lista', l.tarjeta_lista, 'prueba_cobro_en', l.prueba_cobro_en,
      'locales', (SELECT count(*) FROM public.restaurantes r WHERE r.socio_id = l.id),
      'mes_base', coalesce((SELECT sum(c.base_centimos) FROM public.licencia_cobros c WHERE c.cuenta = l.stripe_cuenta
                             AND c.pagado_en >= date_trunc('month', now() AT TIME ZONE 'Europe/Madrid') AT TIME ZONE 'Europe/Madrid'
                             AND c.producto <> 'prueba-cobro'), 0),
      'cobros', coalesce((SELECT jsonb_agg(x ORDER BY x.pagado_en DESC) FROM (
                   SELECT c.factura, c.producto, c.cliente, c.base_centimos, c.total_centimos, c.pagado_en
                     FROM public.licencia_cobros c WHERE c.cuenta = l.stripe_cuenta ORDER BY c.pagado_en DESC LIMIT 15) x), '[]'::jsonb),
      'pasarelas', coalesce((SELECT jsonb_agg(jsonb_build_object('id', p.id, 'pasarela', p.pasarela, 'detalle', p.detalle, 'estado', p.estado,
                   'respuesta', p.respuesta, 'creado_en', p.creado_en) ORDER BY p.creado_en DESC) FROM public.licencia_pasarelas p WHERE p.licencia = l.id), '[]'::jsonb),
      'liquidaciones', coalesce((SELECT jsonb_agg(jsonb_build_object('periodo', q.periodo, 'base', q.base_centimos, 'tarifa', q.tarifa_centimos,
                   'estado', q.estado, 'factura', q.factura, 'error', q.error) ORDER BY q.periodo DESC) FROM public.licencia_liquidaciones q WHERE q.licencia = l.id), '[]'::jsonb)
    ) ORDER BY l.pagado_en DESC)
    FROM public.licencias l JOIN public.socios s ON s.id = l.id JOIN public.identidades i ON i.id = l.id), '[]'::jsonb);
END $$;

CREATE OR REPLACE FUNCTION dk.admin_pasarela_responder(p_id uuid, p_estado text, p_respuesta text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
DECLARE v jsonb;
BEGIN
  IF NOT coalesce(dk.es_direccion(), false) THEN RAISE EXCEPTION 'no autorizado' USING ERRCODE = '42501'; END IF;
  IF p_estado NOT IN ('aprobada', 'rechazada') THEN RAISE EXCEPTION 'Estado no válido' USING ERRCODE = '22023'; END IF;
  UPDATE public.licencia_pasarelas p SET estado = p_estado, respuesta = left(btrim(coalesce(p_respuesta, '')), 600)
   WHERE p.id = p_id
  RETURNING jsonb_build_object('pasarela', p.pasarela, 'email', (SELECT i.email FROM public.identidades i WHERE i.id = p.licencia),
                               'nombre', (SELECT s.nombre FROM public.socios s WHERE s.id = p.licencia)) INTO v;
  IF v IS NULL THEN RAISE EXCEPTION 'Solicitud no encontrada' USING ERRCODE = 'P0002'; END IF;
  INSERT INTO public.auditoria (identidad, accion, detalle) VALUES (dk.identidad_actual(), 'licencia.pasarela', jsonb_build_object('id', p_id, 'estado', p_estado));
  RETURN v;
END $$;

REVOKE ALL ON FUNCTION dk.licencia_emitido_anotar(text, text), dk.licencia_emitido_valido(text, text[]),
  dk.licencia_cobro_anotar(text, text, text, text, integer, integer), dk.licencia_prueba_ok(text, text),
  dk.admin_licencias(), dk.admin_pasarela_responder(uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION dk.licencia_emitido_anotar(text, text), dk.licencia_emitido_valido(text, text[]),
  dk.licencia_cobro_anotar(text, text, text, text, integer, integer), dk.licencia_prueba_ok(text, text) TO dk_aprovisionamiento;
GRANT EXECUTE ON FUNCTION dk.admin_licencias(), dk.admin_pasarela_responder(uuid, text, text) TO dk_auth;

COMMIT;
