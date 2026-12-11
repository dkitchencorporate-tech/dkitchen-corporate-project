-- 0144 (11/12/2026 · Claude, con autorización de Alex): completa la 0143. Si el proyecto que se paga es el mismo de la muestra,
--   su app también pasa a ser la del cliente (antes respondía «la marca ya está lista»).
BEGIN;

-- Proyecto de cliente: después del pago. Si ya existía su muestra, pasa a ser su app en vez de crearse otra.
CREATE OR REPLACE FUNCTION dk.admin_marca_pedir(p_proyecto uuid, p_slug text, p_nombre text, p_color text, p_preajuste text, p_ciudad text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
DECLARE r public.proyectos%ROWTYPE; v_slug text := lower(trim(coalesce(p_slug, ''))); m public.marcas_signature%ROWTYPE; o public.marcas_signature%ROWTYPE;
BEGIN
  PERFORM dk.exigir_direccion();
  SELECT * INTO r FROM public.proyectos WHERE id = p_proyecto;
  IF NOT FOUND OR r.producto <> 'signature' THEN RAISE EXCEPTION 'proyecto Signature no encontrado' USING ERRCODE = 'P0002'; END IF;
  IF r.fase IN ('solicitud', 'descartado') THEN RAISE EXCEPTION 'la marca se prepara después del pago' USING ERRCODE = '22023'; END IF;
  SELECT * INTO m FROM public.marcas_signature WHERE proyecto_id = p_proyecto;
  IF NOT FOUND OR (m.prueba AND m.prospecto_id IS NOT NULL AND m.estado = 'lista') THEN
    SELECT * INTO o FROM public.marcas_signature WHERE slug = v_slug AND prueba AND prospecto_id IS NOT NULL FOR UPDATE;
    IF FOUND THEN
      IF o.estado <> 'lista' THEN RAISE EXCEPTION 'la marca ya está %', o.estado USING ERRCODE = '22023'; END IF;
      -- «oficial» le dice al motor que quite el aviso de muestra, vacíe los pedidos de prueba y vuelva a publicar.
      UPDATE public.marcas_signature SET proyecto_id = p_proyecto, prueba = false, estado = 'pedida', error = NULL,
             pasos = (pasos - 'vercel' - 'dominio') || '{"oficial":{"estado":"en_curso"}}'::jsonb,
             pedida_por = dk.identidad_actual(), actualizado_en = now() WHERE proyecto_id = o.proyecto_id;
      UPDATE public.proyectos SET fase = 'descartado', siguiente_paso = NULL, siguiente_fecha = NULL, actualizado_en = now() WHERE id = o.proyecto_id AND id <> p_proyecto;
      INSERT INTO public.proyecto_eventos (proyecto_id, tipo, texto, autor)
      VALUES (p_proyecto, 'nota', 'La muestra ' || v_slug || ' pasa a ser la app del cliente', dk.identidad_actual());
      RETURN v_slug;
    END IF;
  ELSE
    IF m.estado IN ('pedida', 'en_curso', 'lista') THEN RAISE EXCEPTION 'la marca ya está %', m.estado USING ERRCODE = '22023'; END IF;
    IF m.slug <> v_slug THEN RAISE EXCEPTION 'el nombre corto no se puede cambiar' USING ERRCODE = '22023'; END IF;
  END IF;
  INSERT INTO public.marcas_signature AS x (proyecto_id, slug, nombre, color, preajuste, ciudad, prueba, pedida_por)
  VALUES (p_proyecto, v_slug, trim(p_nombre), upper(coalesce(nullif(trim(p_color), ''), '#6E0C2B')),
          coalesce(nullif(p_preajuste, ''), 'restaurante'), nullif(trim(coalesce(p_ciudad, '')), ''),
          coalesce(r.negocio, '') ~* '^PRUEBA', dk.identidad_actual())
  ON CONFLICT (proyecto_id) DO UPDATE SET nombre = EXCLUDED.nombre, color = EXCLUDED.color, preajuste = EXCLUDED.preajuste,
    ciudad = EXCLUDED.ciudad, estado = 'pedida', error = NULL, pedida_por = EXCLUDED.pedida_por, actualizado_en = now();
  INSERT INTO public.proyecto_eventos (proyecto_id, tipo, texto, autor)
  VALUES (p_proyecto, 'nota', 'Marca pedida al motor: ' || v_slug, dk.identidad_actual());
  RETURN v_slug;
END;
$$;

COMMIT;
