-- 0134 · Central → Mis tareas: estado «archivada» (07/12/2026, encargo de Alex).
-- «Archivada» = tarea guardada para retomarla en el futuro. No cuenta en Hoy, Lo mío, De Agente DK,
-- la Ruta, Planificación, Reportes ni el porcentaje; vive en la zona «Archivadas» y «Reabrir» la devuelve.
-- Al archivar se quita de la cola «Implementar ya». Compatible con la interfaz anterior (no envía este valor).

ALTER TABLE public.tareas_karc0 DROP CONSTRAINT IF EXISTS tareas_karc0_estado_check;
ALTER TABLE public.tareas_karc0 ADD CONSTRAINT tareas_karc0_estado_check
  CHECK (estado IN ('pendiente', 'hecha', 'bloqueada', 'archivada'));

CREATE OR REPLACE FUNCTION dk.admin_tarea_guardar(p_id uuid, p_estado text, p_nota text, p_modo text DEFAULT 'abierta'::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
DECLARE v_nota text := nullif(btrim(coalesce(p_nota, '')), '');
        v_estado text := CASE p_modo WHEN 'cerrar' THEN 'hecha' WHEN 'traspasar' THEN 'pendiente' ELSE p_estado END;
BEGIN
  IF NOT coalesce(dk.es_admin(), false) THEN RAISE EXCEPTION 'no autorizado' USING ERRCODE = '42501'; END IF;
  IF p_estado NOT IN ('pendiente', 'hecha', 'bloqueada', 'archivada') THEN RAISE EXCEPTION 'estado no válido' USING ERRCODE = '22023'; END IF;
  IF p_modo NOT IN ('abierta', 'cerrar', 'traspasar', 'estado') THEN RAISE EXCEPTION 'modo no válido' USING ERRCODE = '22023'; END IF;
  IF char_length(coalesce(p_nota, '')) > 12000 THEN RAISE EXCEPTION 'nota demasiado larga' USING ERRCODE = '22023'; END IF;
  UPDATE public.tareas_karc0 t
     SET estado = v_estado,
         responsable = CASE WHEN p_modo = 'traspasar' THEN 'claude' ELSE t.responsable END,
         traspasada_en = CASE WHEN p_modo = 'traspasar' THEN now() ELSE t.traspasada_en END,
         nota_karc0 = coalesce(v_nota, t.nota_karc0),
         nota_enviada_en = CASE WHEN v_nota IS NOT NULL AND v_nota IS DISTINCT FROM t.nota_karc0 THEN now() ELSE t.nota_enviada_en END,
         com_estado = CASE WHEN v_nota IS NOT NULL AND v_nota IS DISTINCT FROM t.nota_karc0
                           THEN CASE WHEN t.com_estado IN ('resuelta', 'reabierta') THEN 'reabierta' ELSE 'abierta' END
                           ELSE t.com_estado END,
         com_resultado = CASE WHEN v_nota IS NOT NULL AND v_nota IS DISTINCT FROM t.nota_karc0 THEN NULL ELSE t.com_resultado END,
         resuelta_en = CASE WHEN v_nota IS NOT NULL AND v_nota IS DISTINCT FROM t.nota_karc0 THEN NULL ELSE t.resuelta_en END,
         hecha_en = CASE WHEN v_estado = 'hecha' THEN coalesce(t.hecha_en, now()) ELSE NULL END,
         implementar_ya_en = CASE WHEN v_estado = 'archivada' THEN NULL ELSE t.implementar_ya_en END,
         cambiado_en = now()
   WHERE t.id = p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'tarea no encontrada' USING ERRCODE = 'P0002'; END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION dk.admin_implementar_ya(p_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
BEGIN
  IF NOT coalesce(dk.es_admin(), false) THEN RAISE EXCEPTION 'no autorizado' USING ERRCODE = '42501'; END IF;
  UPDATE public.tareas_karc0
     SET implementar_ya_en = coalesce(implementar_ya_en, now()), urgencia = 'urgente',
         para_cuando = LEAST(coalesce(para_cuando, (now() AT TIME ZONE 'Europe/Madrid')::date), (now() AT TIME ZONE 'Europe/Madrid')::date),
         cambiado_en = now()
   WHERE id = p_id AND estado NOT IN ('hecha', 'archivada');
  IF NOT FOUND THEN RAISE EXCEPTION 'tarea no encontrada, hecha o archivada' USING ERRCODE = 'P0002'; END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION dk.admin_tareas()
 RETURNS TABLE(id uuid, orden integer, bloque text, titulo text, detalle text, enlace text, para_cuando date, estado text, nota_karc0 text, nota_claude text, cambiado_en timestamp with time zone, leido_claude boolean, responsable text, estimado text, urgencia text, doc_escritorio text, doc_central text, nota_enviada_en timestamp with time zone, traspasada_en timestamp with time zone, hecha_en timestamp with time zone, com_estado text, com_resultado text, respuesta_en timestamp with time zone, resuelta_en timestamp with time zone, hito text, creado_en timestamp with time zone, implementar_ya_en timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
BEGIN
  IF NOT coalesce(dk.es_admin(), false) THEN RAISE EXCEPTION 'no autorizado' USING ERRCODE = '42501'; END IF;
  IF dk.rol_admin_actual() <> 'direccion' THEN RAISE EXCEPTION 'no autorizado: requiere direccion' USING ERRCODE = '42501'; END IF;
  RETURN QUERY
  SELECT t.id, t.orden, t.bloque, t.titulo, t.detalle, t.enlace, t.para_cuando, t.estado, t.nota_karc0, t.nota_claude, t.cambiado_en,
         coalesce(t.cambiado_en IS NULL OR t.leido_claude_en >= t.cambiado_en, false), t.responsable, t.estimado,
         t.urgencia, t.doc_escritorio, t.doc_central, t.nota_enviada_en, t.traspasada_en, t.hecha_en,
         t.com_estado, t.com_resultado, t.respuesta_en, t.resuelta_en, h.codigo || ' · ' || h.titulo, t.creado_en, t.implementar_ya_en
    FROM public.tareas_karc0 t LEFT JOIN public.ruta_hitos h ON h.id = t.hito_id
   ORDER BY (t.estado IN ('hecha', 'archivada')), (t.estado = 'archivada'), (t.implementar_ya_en IS NULL), t.implementar_ya_en,
            CASE t.urgencia WHEN 'urgente' THEN 0 WHEN 'alta' THEN 1 WHEN 'media' THEN 2 ELSE 3 END, t.orden, t.creado_en;
END;
$function$;

CREATE OR REPLACE FUNCTION dk.admin_ruta()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
DECLARE k jsonb;
BEGIN
  IF NOT coalesce(dk.es_admin(), false) THEN RAISE EXCEPTION 'no autorizado' USING ERRCODE = '42501'; END IF;
  k := dk.ruta_kpis();
  RETURN jsonb_build_object(
    'hoy', (now() AT TIME ZONE 'Europe/Madrid')::date,
    'kpis', k,
    'hitos', coalesce((SELECT jsonb_agg(jsonb_build_object(
        'id', h.id, 'orden', h.orden, 'codigo', h.codigo, 'fase', h.fase, 'titulo', h.titulo, 'detalle', h.detalle,
        'fecha', h.fecha_objetivo, 'meta', h.meta, 'unidad', h.unidad, 'metrica', h.metrica, 'responsable', h.responsable,
        'valor', CASE WHEN h.metrica IS NULL THEN h.valor_manual
                      WHEN h.metrica = 'tareas' THEN (SELECT count(*) FROM public.tareas_karc0 t WHERE t.hito_id = h.id AND t.estado = 'hecha')
                      ELSE coalesce((k ->> h.metrica)::numeric, 0) END,
        'tareas', coalesce((SELECT jsonb_agg(jsonb_build_object('id', t.id, 'titulo', t.titulo, 'estado', t.estado, 'responsable', t.responsable)
                              ORDER BY (t.estado = 'hecha'), t.orden) FROM public.tareas_karc0 t WHERE t.hito_id = h.id AND t.estado <> 'archivada'), '[]'::jsonb))
        ORDER BY h.fecha_objetivo, h.orden) FROM public.ruta_hitos h), '[]'::jsonb),
    'productos', coalesce((SELECT jsonb_agg((to_jsonb(p) - 'id') || jsonb_build_object(
        'tareas', coalesce((SELECT jsonb_agg(jsonb_build_object('id', t.id, 'titulo', t.titulo, 'estado', t.estado, 'pasa_a', t.capacidad_estado) ORDER BY t.orden)
                              FROM public.tareas_karc0 t WHERE t.capacidad_id = p.id AND t.estado NOT IN ('hecha', 'archivada')), '[]'::jsonb))
        ORDER BY p.orden, p.producto, p.capacidad) FROM public.ruta_productos p), '[]'::jsonb)
  );
END;
$function$;
