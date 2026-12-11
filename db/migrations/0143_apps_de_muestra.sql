-- 0143 (11/12/2026 · Claude, con autorización de Alex): apps de muestra con el motor propio.
--   Cliente: su app se prepara después del pago, como hasta ahora.
--   Dirección: vía libre. Puede montar la app de un prospecto antes de hablar con él (muestra), desde Central
--   o con herramientas-claude/app.cjs. Si el negocio paga, la muestra pasa a ser su app; si dice que no, se borra.
BEGIN;

ALTER TABLE public.marcas_signature
  ADD COLUMN IF NOT EXISTS prospecto_id uuid REFERENCES public.prospectos(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS restaurante_id uuid REFERENCES public.restaurantes(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX IF NOT EXISTS marcas_signature_prospecto_uq ON public.marcas_signature (prospecto_id) WHERE prospecto_id IS NOT NULL;
ALTER TABLE public.marcas_signature DROP CONSTRAINT IF EXISTS marcas_signature_estado_check;
ALTER TABLE public.marcas_signature ADD CONSTRAINT marcas_signature_estado_check
  CHECK (estado IN ('pedida', 'en_curso', 'lista', 'error', 'borrar'));

-- Núcleo interno: sin permisos para la API. Lo usan la función de Dirección y la herramienta del equipo.
CREATE OR REPLACE FUNCTION dk.marca_muestra_crear(p_prospecto uuid, p_slug text, p_nombre text, p_color text, p_preajuste text, p_ciudad text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
DECLARE p public.prospectos%ROWTYPE; m public.marcas_signature%ROWTYPE; v_id uuid; v_color text;
        v_slug text := lower(trim(coalesce(p_slug, ''))); v_nombre text := trim(coalesce(p_nombre, ''));
BEGIN
  SELECT * INTO p FROM public.prospectos WHERE id = p_prospecto FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'prospecto no encontrado' USING ERRCODE = 'P0002'; END IF;
  IF p.no_contactar THEN RAISE EXCEPTION 'este local pidió que no le contactemos' USING ERRCODE = '22023'; END IF;
  SELECT * INTO m FROM public.marcas_signature WHERE prospecto_id = p_prospecto;
  IF FOUND THEN
    IF m.estado <> 'error' THEN RAISE EXCEPTION 'la marca ya está %', m.estado USING ERRCODE = '22023'; END IF;
    UPDATE public.marcas_signature SET estado = 'pedida', error = NULL, actualizado_en = now() WHERE proyecto_id = m.proyecto_id;
    RETURN m.slug;
  END IF;
  SELECT r.color_marca INTO v_color FROM public.restaurantes r WHERE r.id = p.restaurante_id;
  v_nombre := coalesce(nullif(v_nombre, ''), p.nombre);
  INSERT INTO public.proyectos (producto, fase, origen, email, negocio, datos, siguiente_paso)
  VALUES ('signature', 'solicitud', 'central', 'muestra-' || v_slug || '@dkitchencorporate.es', left(v_nombre, 120),
          jsonb_build_object('muestra', true, 'prospecto_id', p_prospecto), 'Muestra: enseñar la app al negocio')
  RETURNING id INTO v_id;
  INSERT INTO public.marcas_signature (proyecto_id, slug, nombre, color, preajuste, ciudad, prueba, pedida_por, prospecto_id, restaurante_id)
  VALUES (v_id, v_slug, v_nombre, upper(coalesce(nullif(trim(p_color), ''), v_color, '#6E0C2B')), coalesce(nullif(p_preajuste, ''), 'restaurante'),
          nullif(trim(coalesce(p_ciudad, '')), ''), true, dk.identidad_actual(), p_prospecto, p.restaurante_id);
  INSERT INTO public.proyecto_eventos (proyecto_id, tipo, fase, texto, autor)
  VALUES (v_id, 'alta', 'solicitud', 'Muestra pedida al motor: ' || v_slug, dk.identidad_actual());
  RETURN v_slug;
END;
$$;
REVOKE ALL ON FUNCTION dk.marca_muestra_crear(uuid, text, text, text, text, text) FROM PUBLIC;

CREATE OR REPLACE FUNCTION dk.marca_muestra_borrar(p_prospecto uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
DECLARE v_slug text;
BEGIN
  UPDATE public.marcas_signature SET estado = 'borrar', actualizado_en = now()
   WHERE prospecto_id = p_prospecto AND prueba AND estado IN ('lista', 'error') RETURNING slug INTO v_slug;
  IF v_slug IS NULL THEN RAISE EXCEPTION 'no hay una muestra que se pueda borrar' USING ERRCODE = '22023'; END IF;
  RETURN v_slug;
END;
$$;
REVOKE ALL ON FUNCTION dk.marca_muestra_borrar(uuid) FROM PUBLIC;

-- Central: solo Dirección crea y borra.
CREATE OR REPLACE FUNCTION dk.admin_muestra_pedir(p_prospecto uuid, p_slug text, p_nombre text, p_color text, p_preajuste text, p_ciudad text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
BEGIN
  PERFORM dk.exigir_direccion();
  RETURN dk.marca_muestra_crear(p_prospecto, p_slug, p_nombre, p_color, p_preajuste, p_ciudad);
END;
$$;
CREATE OR REPLACE FUNCTION dk.admin_muestra_borrar(p_prospecto uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
BEGIN
  PERFORM dk.exigir_direccion();
  RETURN dk.marca_muestra_borrar(p_prospecto);
END;
$$;
CREATE OR REPLACE FUNCTION dk.admin_muestra(p_prospecto uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO pg_catalog AS $$
BEGIN
  PERFORM dk.exigir_direccion();
  RETURN (SELECT jsonb_build_object(
      'color', r.color_marca,
      'platos', (SELECT count(*) FROM public.menu_items i WHERE i.restaurante_id = p.restaurante_id),
      'marca', (SELECT to_jsonb(m) - 'pedida_por' FROM public.marcas_signature m WHERE m.prospecto_id = p.id))
    FROM public.prospectos p LEFT JOIN public.restaurantes r ON r.id = p.restaurante_id WHERE p.id = p_prospecto);
END;
$$;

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
  IF NOT FOUND THEN
    SELECT * INTO o FROM public.marcas_signature WHERE slug = v_slug AND prueba AND prospecto_id IS NOT NULL FOR UPDATE;
    IF FOUND THEN
      IF o.estado <> 'lista' THEN RAISE EXCEPTION 'la marca ya está %', o.estado USING ERRCODE = '22023'; END IF;
      -- «oficial» le dice al motor que quite el aviso de muestra, vacíe los pedidos de prueba y vuelva a publicar.
      UPDATE public.marcas_signature SET proyecto_id = p_proyecto, prueba = false, estado = 'pedida', error = NULL,
             pasos = (pasos - 'vercel' - 'dominio') || '{"oficial":{"estado":"en_curso"}}'::jsonb,
             pedida_por = dk.identidad_actual(), actualizado_en = now() WHERE proyecto_id = o.proyecto_id;
      UPDATE public.proyectos SET fase = 'descartado', siguiente_paso = NULL, siguiente_fecha = NULL, actualizado_en = now() WHERE id = o.proyecto_id;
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

REVOKE ALL ON FUNCTION dk.admin_muestra_pedir(uuid, text, text, text, text, text), dk.admin_muestra_borrar(uuid), dk.admin_muestra(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION dk.admin_muestra_pedir(uuid, text, text, text, text, text), dk.admin_muestra_borrar(uuid), dk.admin_muestra(uuid) TO dk_auth;

COMMIT;
