-- 0147 (13/12/2026, Alex): página de envío rápido para la calle (/envio/<clave>), sin abrir Central.
-- Lista los negocios con propuesta de app, abre propuesta y app, envía por WhatsApp o correo y anota
-- cada envío o resultado de visita en la ficha del CRM. La clave solo se guarda como hash.
BEGIN;
CREATE TABLE IF NOT EXISTS public.envio_rapido_claves (
  clave_hash text PRIMARY KEY CHECK (clave_hash ~ '^[0-9a-f]{64}$'),
  identidad  uuid REFERENCES public.identidades(id) ON DELETE CASCADE,
  activa     boolean NOT NULL DEFAULT true,
  creado_en  timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.envio_rapido_claves ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.envio_rapido_claves FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.envio_rapido_claves FROM PUBLIC;

CREATE OR REPLACE FUNCTION dk.envio_rapido_quien(p_clave text)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO pg_catalog AS $$
  SELECT k.identidad FROM public.envio_rapido_claves k
   WHERE p_clave ~ '^[A-Za-z0-9]{32,80}$' AND k.activa
     AND k.clave_hash = encode(sha256(convert_to(p_clave, 'UTF8')), 'hex')
$$;

CREATE OR REPLACE FUNCTION dk.envio_rapido_lista(p_clave text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO pg_catalog AS $$
BEGIN
  IF dk.envio_rapido_quien(p_clave) IS NULL THEN RETURN NULL; END IF;
  RETURN coalesce((SELECT jsonb_agg(x ORDER BY x->>'orden', x->>'nombre') FROM (
    SELECT jsonb_build_object(
      'id', p.id, 'nombre', p.nombre, 'estado', p.estado, 'corto', p.propuesta_corto, 'token', p.propuesta_token,
      'slug', r.slug, 'telefono', p.telefono, 'vistas', p.propuesta_vistas, 'vista_en', p.propuesta_vista_en,
      'siguiente', p.siguiente_accion, 'siguiente_fecha', p.siguiente_fecha,
      'orden', CASE p.estado WHEN 'interesado' THEN '1' WHEN 'negociacion' THEN '1' WHEN 'enviada' THEN '2' ELSE '3' END,
      'envios', (SELECT count(*) FROM public.prospecto_eventos e WHERE e.prospecto_id = p.id AND e.tipo IN ('whatsapp', 'correo') AND e.texto ILIKE 'Propuesta de app enviada%'),
      'app', (SELECT count(*) FROM public.prospecto_eventos e WHERE e.prospecto_id = p.id AND e.tipo = 'propuesta_app'),
      'pago', (SELECT count(*) FROM public.prospecto_eventos e WHERE e.prospecto_id = p.id AND e.tipo = 'propuesta_pago'),
      'wa', (SELECT count(*) FROM public.prospecto_eventos e WHERE e.prospecto_id = p.id AND e.tipo = 'propuesta_whatsapp'),
      'reunion', (SELECT e.texto FROM public.prospecto_eventos e WHERE e.prospecto_id = p.id AND e.tipo = 'propuesta_reunion' ORDER BY e.creado_en DESC LIMIT 1),
      'ultimo', (SELECT jsonb_build_object('tipo', e.tipo, 'texto', left(e.texto, 220), 'en', e.creado_en) FROM public.prospecto_eventos e
                  WHERE e.prospecto_id = p.id ORDER BY e.creado_en DESC LIMIT 1)) x
      FROM public.prospectos p LEFT JOIN public.restaurantes r ON r.id = p.restaurante_id
     WHERE p.propuesta_app_html IS NOT NULL AND p.propuesta_token IS NOT NULL AND NOT coalesce(p.no_contactar, false)) q), '[]'::jsonb);
END;
$$;

CREATE OR REPLACE FUNCTION dk.envio_rapido_anotar(p_clave text, p_prospecto uuid, p_tipo text, p_texto text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
DECLARE v_quien uuid := dk.envio_rapido_quien(p_clave);
BEGIN
  IF v_quien IS NULL OR p_tipo NOT IN ('whatsapp', 'correo', 'visita', 'llamada', 'nota') THEN RETURN false; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.prospectos WHERE id = p_prospecto AND propuesta_app_html IS NOT NULL) THEN RETURN false; END IF;
  IF (SELECT count(*) FROM public.prospecto_eventos WHERE identidad = v_quien AND creado_en > now() - interval '1 hour') > 120 THEN RETURN false; END IF;
  INSERT INTO public.prospecto_eventos (prospecto_id, tipo, texto, identidad) VALUES (p_prospecto, p_tipo, left(nullif(btrim(p_texto), ''), 1000), v_quien);
  UPDATE public.prospectos SET actualizado_en = now(),
         estado = CASE WHEN p_tipo IN ('whatsapp', 'correo') AND estado IN ('por_revisar', 'por_visitar', 'muestra', 'visitado', 'demo') THEN 'enviada' ELSE estado END
   WHERE id = p_prospecto;
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION dk.envio_rapido_quien(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION dk.envio_rapido_lista(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION dk.envio_rapido_anotar(text, uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION dk.envio_rapido_lista(text) TO dk_anon, dk_auth;
GRANT EXECUTE ON FUNCTION dk.envio_rapido_anotar(text, uuid, text, text) TO dk_anon, dk_auth;
COMMIT;
