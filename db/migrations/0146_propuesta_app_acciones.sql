-- 0146 (13/12/2026, Alex): decisiones dentro de la propuesta de app y seguimiento en Central.
-- Cada clic real del negocio queda en el historial de su ficha del CRM: abrió la app, pulsó pagar,
-- escribió por WhatsApp, pidió reunión (con sus datos) o pasó de la app a la propuesta.
-- Las sesiones del equipo, ?preview=1, los robots y la red del equipo no cuentan (como en 0127).
BEGIN;
ALTER TABLE public.prospecto_eventos DROP CONSTRAINT IF EXISTS prospecto_eventos_tipo_check;
ALTER TABLE public.prospecto_eventos ADD CONSTRAINT prospecto_eventos_tipo_check CHECK (tipo IN (
  'alta', 'visita', 'llamada', 'dm', 'whatsapp', 'correo', 'nota', 'estado', 'propuesta_vista', 'reasignado',
  'propuesta_app', 'propuesta_pago', 'propuesta_whatsapp', 'propuesta_reunion', 'propuesta_desde_app'));

CREATE OR REPLACE FUNCTION dk.propuesta_app_accion(p_token text, p_accion text, p_contar boolean, p_huella text, p_texto text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
DECLARE
  p public.prospectos%ROWTYPE;
  v_slug text;
  v_tipo text;
  v_contar boolean := coalesce(p_contar, false);
BEGIN
  IF p_token IS NULL OR p_token !~ '^[0-9a-f]{32}$' THEN RETURN NULL; END IF;
  IF p_accion NOT IN ('app', 'pagar', 'whatsapp', 'reunion', 'desde_app') THEN RETURN NULL; END IF;
  SELECT * INTO p FROM public.prospectos
   WHERE propuesta_token = p_token AND propuesta_app_html IS NOT NULL AND NOT coalesce(no_contactar, false);
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT r.slug INTO v_slug FROM public.restaurantes r WHERE r.id = p.restaurante_id AND r.archivado_en IS NULL;

  IF v_contar AND p_huella IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.ips_equipo WHERE huella = p_huella AND visto_en > now() - interval '30 days') THEN
    v_contar := false;
  END IF;
  v_tipo := CASE p_accion WHEN 'app' THEN 'propuesta_app' WHEN 'pagar' THEN 'propuesta_pago'
            WHEN 'whatsapp' THEN 'propuesta_whatsapp' WHEN 'reunion' THEN 'propuesta_reunion' ELSE 'propuesta_desde_app' END;

  IF v_contar THEN
    IF v_tipo = 'propuesta_reunion' THEN
      IF (SELECT count(*) FROM public.prospecto_eventos WHERE prospecto_id = p.id AND tipo = v_tipo
           AND creado_en > now() - interval '1 day') < 5 THEN
        INSERT INTO public.prospecto_eventos (prospecto_id, tipo, texto) VALUES (p.id, v_tipo, left(p_texto, 1000));
      END IF;
    ELSIF NOT EXISTS (SELECT 1 FROM public.prospecto_eventos WHERE prospecto_id = p.id AND tipo = v_tipo
                       AND creado_en > now() - interval '10 minutes') THEN
      INSERT INTO public.prospecto_eventos (prospecto_id, tipo) VALUES (p.id, v_tipo);
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'slug', v_slug,
    'nombre', p.nombre,
    'telefono', (SELECT c.telefono FROM public.comerciales_contacto c WHERE c.telefono IS NOT NULL
                  ORDER BY (c.identidad = p.comercial_id) DESC LIMIT 1));
END;
$$;

-- Desde la app de muestra (botón «Quiero esta app»): /quiero/<slug> → la propuesta de ese negocio.
CREATE OR REPLACE FUNCTION dk.propuesta_app_de_marca(p_slug text)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO pg_catalog AS $$
  SELECT p.propuesta_token FROM public.prospectos p JOIN public.restaurantes r ON r.id = p.restaurante_id
   WHERE p_slug ~ '^[a-z0-9-]{2,60}$' AND r.slug = p_slug AND r.archivado_en IS NULL
     AND p.propuesta_app_html IS NOT NULL AND p.propuesta_token IS NOT NULL AND NOT coalesce(p.no_contactar, false)
   LIMIT 1
$$;

REVOKE ALL ON FUNCTION dk.propuesta_app_accion(text, text, boolean, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION dk.propuesta_app_de_marca(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION dk.propuesta_app_accion(text, text, boolean, text, text) TO dk_anon, dk_auth;
GRANT EXECUTE ON FUNCTION dk.propuesta_app_de_marca(text) TO dk_anon, dk_auth;
COMMIT;
