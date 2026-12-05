-- 0133 · Central → Privado (05/12/2026, encargo de Alex).
-- Zona privada de Dirección: brújula vigente, decisiones y correcciones, tareas privadas, bitácora por
-- avance y biblioteca privada. Es la memoria de trabajo de Alex con el Agente DK entre sesiones.
-- NO SE TRANSFIERE: al vender DKitchen (licencia, pack o completo) esta tabla se vacía o se elimina.
-- Solo la ve el rol Dirección (dk.es_direccion); nunca un comercial, un socio ni un comprador.
-- El repo es público: aquí SOLO va la estructura. El contenido se escribe directamente en la base.
BEGIN;

CREATE TABLE IF NOT EXISTS public.privado_entradas (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seccion      text NOT NULL CHECK (seccion IN ('brujula', 'decision', 'correccion', 'tarea', 'bitacora', 'documento')),
  titulo       text NOT NULL CHECK (char_length(btrim(titulo)) BETWEEN 2 AND 300),
  contenido    text CHECK (contenido IS NULL OR char_length(contenido) <= 400000),
  estado       text NOT NULL DEFAULT 'vigente'
               CHECK (estado IN ('vigente', 'sustituida', 'abierta', 'en_curso', 'hecha', 'bloqueada')),
  quien        text NOT NULL DEFAULT 'agente' CHECK (quien IN ('alex', 'agente', 'ambos')),
  fecha        date NOT NULL DEFAULT (now() AT TIME ZONE 'Europe/Madrid')::date,
  ref          text CHECK (ref IS NULL OR char_length(ref) <= 500),
  orden        int NOT NULL DEFAULT 0,
  creado_en    timestamptz NOT NULL DEFAULT now(),
  cambiado_en  timestamptz
);
CREATE INDEX IF NOT EXISTS privado_entradas_seccion_idx ON public.privado_entradas (seccion, estado, fecha DESC);
CREATE UNIQUE INDEX IF NOT EXISTS privado_entradas_doc_ref_idx ON public.privado_entradas (ref) WHERE seccion = 'documento';

ALTER TABLE public.privado_entradas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.privado_entradas FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.privado_entradas FROM PUBLIC, dk_app, dk_auth, dk_anon;

-- Central: todo menos el texto de los documentos de la biblioteca (se abre uno a uno).
CREATE OR REPLACE FUNCTION dk.privado_ver()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO pg_catalog AS $$
BEGIN
  IF NOT coalesce(dk.es_direccion(), false) THEN RAISE EXCEPTION 'no autorizado' USING ERRCODE = '42501'; END IF;
  RETURN coalesce((
    SELECT jsonb_agg(CASE WHEN e.seccion = 'documento'
                          THEN (to_jsonb(e) - 'contenido') || jsonb_build_object('largo', char_length(coalesce(e.contenido, '')))
                          ELSE to_jsonb(e) END
                     ORDER BY e.orden, e.fecha DESC, e.creado_en DESC)
      FROM public.privado_entradas e), '[]'::jsonb);
END;
$$;

CREATE OR REPLACE FUNCTION dk.privado_documento(p_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO pg_catalog AS $$
BEGIN
  IF NOT coalesce(dk.es_direccion(), false) THEN RAISE EXCEPTION 'no autorizado' USING ERRCODE = '42501'; END IF;
  RETURN (SELECT to_jsonb(e) FROM public.privado_entradas e WHERE e.id = p_id);
END;
$$;

-- Alex desde Central: añadir una decisión, una corrección o una tarea, y cambiar el estado de una tarea.
CREATE OR REPLACE FUNCTION dk.privado_nueva(p_seccion text, p_titulo text, p_contenido text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
DECLARE v uuid;
BEGIN
  IF NOT coalesce(dk.es_direccion(), false) THEN RAISE EXCEPTION 'no autorizado' USING ERRCODE = '42501'; END IF;
  IF p_seccion NOT IN ('decision', 'correccion', 'tarea') THEN RAISE EXCEPTION 'sección no válida'; END IF;
  INSERT INTO public.privado_entradas (seccion, titulo, contenido, estado, quien)
  VALUES (p_seccion, btrim(p_titulo), nullif(btrim(coalesce(p_contenido, '')), ''),
          CASE WHEN p_seccion = 'tarea' THEN 'abierta' ELSE 'vigente' END, 'alex')
  RETURNING id INTO v;
  RETURN v;
END;
$$;

CREATE OR REPLACE FUNCTION dk.privado_estado(p_id uuid, p_estado text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
BEGIN
  IF NOT coalesce(dk.es_direccion(), false) THEN RAISE EXCEPTION 'no autorizado' USING ERRCODE = '42501'; END IF;
  UPDATE public.privado_entradas SET estado = p_estado, cambiado_en = now() WHERE id = p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'no existe'; END IF;
END;
$$;

DO $$ DECLARE f text; BEGIN
  FOREACH f IN ARRAY ARRAY['dk.privado_ver()', 'dk.privado_documento(uuid)', 'dk.privado_nueva(text, text, text)',
                           'dk.privado_estado(uuid, text)'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO dk_auth', f);
  END LOOP;
END $$;

COMMIT;
