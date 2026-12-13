-- 0148 (13/12/2026, Alex): envío rápido v2. La lista separa lo enviado de lo pendiente (fecha del último envío)
-- y la web marca el móvil de Alex como equipo (cookie dk_equipo al abrir /envio/<clave>) para que sus aperturas no cuenten.
BEGIN;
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
      'enviado_en', (SELECT max(e.creado_en) FROM public.prospecto_eventos e WHERE e.prospecto_id = p.id AND e.tipo IN ('whatsapp', 'correo') AND e.texto ILIKE 'Propuesta de app enviada%'),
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
COMMIT;
