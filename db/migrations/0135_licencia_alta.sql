-- 0135 (09/12/2026 · Claude, pendiente de autorización expresa de karc0 para aplicarla):
-- Agencia DKitchen · alta AUTOMÁTICA del licenciado al pagar la licencia (vitalicia o mensual Pro).
--   1. public.licencias: plan, cobro de Stripe, garantía de 15 días y estado de cada licencia.
--   2. dk.licencia_alta(): la llama SOLO el webhook de Stripe (rol dk_aprovisionamiento). Convierte la
--      cuenta (ya creada en Neon Auth) en socio activo con un código propio y deja la licencia anotada.
--      Idempotente: un reintento de Stripe no duplica nada.
--   3. dk.licencia_baja(): baja por reembolso (garantía) o fin de la Pro; desactiva el acceso.
--   4. Academia para licenciados: dk.es_academia() = equipo con 2FA O socio con 2FA. NO se toca
--      dk.es_admin_academia(), porque dk.es_admin() se apoya en ella (un socio nunca es admin de Central).
--      El licenciado no firma el contrato de agente: su contrato es el de licencia, aceptado al pagar.
BEGIN;

-- 1 ─ Licencias
CREATE TABLE IF NOT EXISTS public.licencias (
  id               uuid PRIMARY KEY REFERENCES public.identidades(id) ON DELETE CASCADE,
  plan             text NOT NULL CHECK (plan IN ('vitalicia', 'pro')),
  estado           text NOT NULL DEFAULT 'activa' CHECK (estado IN ('activa', 'cancelada', 'reembolsada', 'impagada')),
  stripe_cliente   text,
  stripe_suscripcion text,
  stripe_factura   text,
  primeros_pro     boolean NOT NULL DEFAULT false,
  importe_centimos integer,
  pagado_en        timestamptz NOT NULL DEFAULT now(),
  garantia_hasta   timestamptz NOT NULL DEFAULT now() + interval '15 days',
  baja_en          timestamptz,
  baja_motivo      text,
  creado_en        timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.licencias ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.licencias FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.licencias FROM PUBLIC, dk_anon, dk_auth, dk_app;
CREATE INDEX IF NOT EXISTS licencias_suscripcion_idx ON public.licencias (stripe_suscripcion) WHERE stripe_suscripcion IS NOT NULL;

-- 2 ─ Alta desde el webhook
CREATE OR REPLACE FUNCTION dk.licencia_alta(p_email text, p_nombre text, p_plan text, p_cliente text, p_suscripcion text,
                                            p_factura text, p_primeros boolean, p_importe integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
DECLARE
  v_id uuid; v_codigo text; v_nombre text := left(btrim(coalesce(nullif(p_nombre, ''), split_part(p_email, '@', 1))), 80);
  v_base text; v_nueva boolean := false; i int := 0;
BEGIN
  IF p_plan NOT IN ('vitalicia', 'pro') THEN RAISE EXCEPTION 'plan no válido' USING ERRCODE = '22023'; END IF;
  IF char_length(v_nombre) < 2 THEN v_nombre := 'Licenciado'; END IF;
  SELECT u.id INTO v_id FROM neon_auth."user" u WHERE lower(u.email) = lower(btrim(p_email));
  IF v_id IS NULL THEN RAISE EXCEPTION 'la cuenta % no existe en Neon Auth', p_email USING ERRCODE = 'P0002'; END IF;
  IF EXISTS (SELECT 1 FROM public.identidades WHERE id = v_id AND rol = 'admin') THEN
    RAISE EXCEPTION 'una cuenta del equipo no puede ser licenciada' USING ERRCODE = '42501';
  END IF;
  IF EXISTS (SELECT 1 FROM public.restaurantes WHERE propietario = v_id) THEN
    RAISE EXCEPTION 'esa cuenta es dueña de un local: la licencia necesita una cuenta propia' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.identidades (id, email, nombre, rol, activo)
  VALUES (v_id, lower(btrim(p_email)), v_nombre, 'socio', true)
  ON CONFLICT (id) DO UPDATE SET rol = 'socio', activo = true;

  SELECT codigo INTO v_codigo FROM public.socios WHERE id = v_id;
  IF v_codigo IS NULL THEN
    -- Código: hasta 6 letras del nombre + 3 cifras (p. ej. MARIA482). Único por la restricción de la tabla.
    v_base := left(regexp_replace(upper(translate(v_nombre, 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunAEIOUUN')), '[^A-Z]', '', 'g'), 6);
    IF char_length(v_base) < 2 THEN v_base := 'DK'; END IF;
    LOOP
      i := i + 1;
      v_codigo := v_base || lpad((floor(random() * 1000))::int::text, 3, '0');
      EXIT WHEN NOT EXISTS (SELECT 1 FROM public.socios WHERE codigo = v_codigo);
      IF i > 50 THEN v_codigo := 'DK' || lpad((floor(random() * 1000000))::int::text, 6, '0'); EXIT; END IF;
    END LOOP;
    INSERT INTO public.socios (id, codigo, nombre) VALUES (v_id, v_codigo, v_nombre);
    v_nueva := true;
  ELSE
    UPDATE public.socios SET activo = true WHERE id = v_id;
  END IF;

  INSERT INTO public.licencias (id, plan, stripe_cliente, stripe_suscripcion, stripe_factura, primeros_pro, importe_centimos)
  VALUES (v_id, p_plan, nullif(p_cliente, ''), nullif(p_suscripcion, ''), nullif(p_factura, ''), coalesce(p_primeros, false), p_importe)
  ON CONFLICT (id) DO UPDATE SET plan = excluded.plan, estado = 'activa', baja_en = NULL, baja_motivo = NULL,
    stripe_cliente = coalesce(excluded.stripe_cliente, licencias.stripe_cliente),
    stripe_suscripcion = coalesce(excluded.stripe_suscripcion, licencias.stripe_suscripcion),
    stripe_factura = coalesce(excluded.stripe_factura, licencias.stripe_factura),
    primeros_pro = licencias.primeros_pro OR excluded.primeros_pro,
    importe_centimos = coalesce(excluded.importe_centimos, licencias.importe_centimos),
    -- un reintento del mismo cobro no reinicia la garantía; una compra nueva sí
    pagado_en = CASE WHEN excluded.stripe_factura IS DISTINCT FROM licencias.stripe_factura THEN now() ELSE licencias.pagado_en END,
    garantia_hasta = CASE WHEN excluded.stripe_factura IS DISTINCT FROM licencias.stripe_factura THEN now() + interval '15 days' ELSE licencias.garantia_hasta END;

  INSERT INTO public.auditoria (identidad, accion, detalle)
  VALUES (v_id, 'licencia.alta', jsonb_build_object('plan', p_plan, 'codigo', v_codigo, 'factura', p_factura, 'nueva', v_nueva));
  RETURN jsonb_build_object('id', v_id, 'codigo', v_codigo, 'nueva', v_nueva);
END;
$$;

-- 3 ─ Baja (reembolso de la garantía o fin de la Pro). Los clientes del licenciado NO pierden el servicio.
CREATE OR REPLACE FUNCTION dk.licencia_baja(p_cliente text, p_suscripcion text, p_motivo text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
DECLARE v_id uuid;
BEGIN
  IF p_motivo NOT IN ('reembolsada', 'cancelada', 'impagada') THEN RAISE EXCEPTION 'motivo no válido' USING ERRCODE = '22023'; END IF;
  SELECT id INTO v_id FROM public.licencias
   WHERE (nullif(p_suscripcion, '') IS NOT NULL AND stripe_suscripcion = p_suscripcion)
      OR (nullif(p_suscripcion, '') IS NULL AND stripe_cliente = p_cliente)
   ORDER BY pagado_en DESC LIMIT 1;
  IF v_id IS NULL THEN RETURN NULL; END IF;
  UPDATE public.licencias SET estado = p_motivo, baja_en = now(), baja_motivo = p_motivo WHERE id = v_id;
  UPDATE public.socios SET activo = false WHERE id = v_id;
  DELETE FROM public.admin_2fa_sesiones WHERE identidad = v_id;
  INSERT INTO public.auditoria (identidad, accion, detalle) VALUES (v_id, 'licencia.baja', jsonb_build_object('motivo', p_motivo));
  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION dk.licencia_alta(text, text, text, text, text, text, boolean, integer), dk.licencia_baja(text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION dk.licencia_alta(text, text, text, text, text, text, boolean, integer), dk.licencia_baja(text, text, text) TO dk_aprovisionamiento;

-- 4 ─ Academia para licenciados
CREATE OR REPLACE FUNCTION dk.es_academia()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO pg_catalog AS $$
  SELECT coalesce(dk.es_admin_academia(), false) OR coalesce(dk.es_socio(), false);
$$;

CREATE OR REPLACE FUNCTION dk.academia_registrar(p_bloque text, p_version text, p_nota integer, p_aprobado boolean, p_notas jsonb, p_detalle jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
DECLARE v_id uuid := dk.identidad_actual(); v_nuevo uuid; v_ult boolean[]; v_socio boolean := coalesce(dk.es_socio(), false);
BEGIN
  IF NOT dk.es_academia() THEN RAISE EXCEPTION 'no autorizado' USING ERRCODE = '42501'; END IF;
  IF (p_bloque = 'N4' OR p_version = 'alex') AND NOT dk.es_alex() THEN RAISE EXCEPTION 'no autorizado' USING ERRCODE = '42501'; END IF;
  -- El licenciado ya aceptó su contrato de licencia al pagar; el contrato de agente es solo del equipo comercial.
  IF NOT v_socio AND dk.rol_admin_actual() <> 'direccion' AND NOT EXISTS (SELECT 1 FROM public.contratos_comerciales WHERE identidad = v_id) THEN
    RAISE EXCEPTION 'firma primero tu contrato de agente' USING ERRCODE = '42501';
  END IF;
  IF NOT dk.es_alex() THEN
    SELECT array_agg(aprobado) INTO v_ult FROM (
      SELECT aprobado FROM public.academia_intentos WHERE identidad = v_id AND bloque = p_bloque AND version = p_version
       AND creado_en > now() - interval '24 hours' ORDER BY creado_en DESC LIMIT 2) x;
    IF coalesce(array_length(v_ult, 1), 0) = 2 AND NOT v_ult[1] AND NOT v_ult[2] THEN
      RAISE EXCEPTION 'espera 24 h tras dos suspensos seguidos' USING ERRCODE = 'P0001';
    END IF;
  END IF;
  INSERT INTO public.academia_intentos (identidad, bloque, version, nota, aprobado, notas, detalle)
  VALUES (v_id, p_bloque, p_version, greatest(0, least(100, p_nota)), p_aprobado, coalesce(p_notas, '{}'::jsonb), left(coalesce(p_detalle, '{}'::jsonb)::text, 20000)::jsonb)
  RETURNING id INTO v_nuevo;
  RETURN v_nuevo;
END;
$$;

CREATE OR REPLACE FUNCTION dk.academia_mi_estado()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO pg_catalog AS $$
BEGIN
  IF NOT dk.es_academia() THEN RAISE EXCEPTION 'no autorizado' USING ERRCODE = '42501'; END IF;
  RETURN dk.academia_resumen(dk.identidad_actual()) || jsonb_build_object('alex', dk.es_alex(), 'licenciado', coalesce(dk.es_socio(), false));
END;
$$;

CREATE OR REPLACE FUNCTION dk.academia_mis_intentos(p_limite int DEFAULT 20)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO pg_catalog AS $$
BEGIN
  IF NOT dk.es_academia() THEN RAISE EXCEPTION 'no autorizado' USING ERRCODE = '42501'; END IF;
  RETURN coalesce((SELECT jsonb_agg(to_jsonb(i) - 'identidad' ORDER BY i.creado_en DESC) FROM (
    SELECT * FROM public.academia_intentos WHERE identidad = dk.identidad_actual() ORDER BY creado_en DESC LIMIT least(greatest(p_limite, 1), 100)) i), '[]'::jsonb);
END;
$$;

REVOKE ALL ON FUNCTION dk.es_academia() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION dk.es_academia() TO dk_auth;

COMMIT;
