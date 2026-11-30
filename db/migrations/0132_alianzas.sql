-- 0132 · Central → Alianzas (30/11/2026, encargo de Alex).
-- Perfiles que no son clientes ni prospectos: inversores o socios de proyecto (p. ej. una dark kitchen
-- piloto con capital de la otra parte y todo lo demás de DKitchen). Cada alianza tiene su ficha, sus
-- locales candidatos (hito: 3 opciones antes de la reunión presencial), un registro de reuniones y su
-- propuesta en una página secreta /alianza/<clave>, sin indexar.
-- El repo es público: aquí SOLO va la estructura. Los datos de cada alianza, la clave y el HTML de la
-- propuesta se cargan directamente en la base y nunca se suben al repositorio.
BEGIN;

CREATE TABLE IF NOT EXISTS public.alianzas (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre           text NOT NULL CHECK (char_length(btrim(nombre)) BETWEEN 2 AND 120),
  contacto         text CHECK (contacto IS NULL OR char_length(contacto) <= 120),
  perfil           text CHECK (perfil IS NULL OR char_length(perfil) <= 600),
  zona             text CHECK (zona IS NULL OR char_length(zona) <= 200),
  estado           text NOT NULL DEFAULT 'conversacion'
                   CHECK (estado IN ('conversacion', 'buscando_local', 'negociacion', 'acuerdo', 'piloto', 'en_pausa', 'descartada')),
  clave            text UNIQUE CHECK (clave IS NULL OR clave ~ '^[a-z0-9-]{16,80}$'),
  propuesta_html   text CHECK (propuesta_html IS NULL OR char_length(propuesta_html) <= 400000),
  propuesta_activa boolean NOT NULL DEFAULT false,
  locales_objetivo int NOT NULL DEFAULT 3 CHECK (locales_objetivo BETWEEN 1 AND 20),
  siguiente_paso   text CHECK (siguiente_paso IS NULL OR char_length(siguiente_paso) <= 600),
  creado_en        timestamptz NOT NULL DEFAULT now(),
  cambiado_en      timestamptz
);
CREATE TABLE IF NOT EXISTS public.alianza_locales (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  alianza_id  uuid NOT NULL REFERENCES public.alianzas(id) ON DELETE CASCADE,
  direccion   text NOT NULL CHECK (char_length(btrim(direccion)) BETWEEN 3 AND 300),
  zona        text CHECK (zona IS NULL OR char_length(zona) <= 120),
  alquiler    int CHECK (alquiler IS NULL OR alquiler BETWEEN 0 AND 100000),
  enlace      text CHECK (enlace IS NULL OR (char_length(enlace) <= 500 AND enlace ~* '^https?://')),
  estado      text NOT NULL DEFAULT 'candidato' CHECK (estado IN ('candidato', 'visitado', 'descartado', 'elegido')),
  nota        text CHECK (nota IS NULL OR char_length(nota) <= 1000),
  creado_en   timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.alianza_registro (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  alianza_id  uuid NOT NULL REFERENCES public.alianzas(id) ON DELETE CASCADE,
  fecha       date NOT NULL DEFAULT (now() AT TIME ZONE 'Europe/Madrid')::date,
  tipo        text NOT NULL DEFAULT 'nota' CHECK (tipo IN ('contacto', 'llamada', 'reunion', 'documento', 'nota')),
  resumen     text NOT NULL CHECK (char_length(btrim(resumen)) BETWEEN 2 AND 4000),
  creado_en   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS alianza_locales_alianza_idx ON public.alianza_locales (alianza_id);
CREATE INDEX IF NOT EXISTS alianza_registro_alianza_idx ON public.alianza_registro (alianza_id, fecha DESC);
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['alianzas', 'alianza_locales', 'alianza_registro'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC, dk_app, dk_auth, dk_anon', t);
  END LOOP;
END $$;

-- Central: todas las alianzas con sus locales y su registro (sin el HTML de la propuesta).
CREATE OR REPLACE FUNCTION dk.admin_alianzas()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO pg_catalog AS $$
BEGIN
  IF NOT coalesce(dk.es_admin(), false) THEN RAISE EXCEPTION 'no autorizado' USING ERRCODE = '42501'; END IF;
  RETURN coalesce((
    SELECT jsonb_agg((to_jsonb(a) - 'propuesta_html') || jsonb_build_object(
             'tiene_propuesta', a.propuesta_html IS NOT NULL,
             'locales', coalesce((SELECT jsonb_agg(to_jsonb(l) ORDER BY (l.estado = 'descartado'), l.creado_en)
                                    FROM public.alianza_locales l WHERE l.alianza_id = a.id), '[]'::jsonb),
             'registro', coalesce((SELECT jsonb_agg(to_jsonb(r) ORDER BY r.fecha DESC, r.creado_en DESC)
                                    FROM public.alianza_registro r WHERE r.alianza_id = a.id), '[]'::jsonb))
             ORDER BY (a.estado IN ('descartada', 'en_pausa')), a.creado_en DESC)
      FROM public.alianzas a), '[]'::jsonb);
END;
$$;

CREATE OR REPLACE FUNCTION dk.admin_alianza_estado(p_id uuid, p_estado text, p_siguiente text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
BEGIN
  IF NOT coalesce(dk.es_admin(), false) THEN RAISE EXCEPTION 'no autorizado' USING ERRCODE = '42501'; END IF;
  UPDATE public.alianzas SET estado = p_estado, siguiente_paso = nullif(btrim(coalesce(p_siguiente, '')), ''), cambiado_en = now()
   WHERE id = p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'no existe'; END IF;
END;
$$;

CREATE OR REPLACE FUNCTION dk.admin_alianza_registro_nuevo(p_id uuid, p_fecha date, p_tipo text, p_resumen text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
DECLARE v uuid;
BEGIN
  IF NOT coalesce(dk.es_admin(), false) THEN RAISE EXCEPTION 'no autorizado' USING ERRCODE = '42501'; END IF;
  INSERT INTO public.alianza_registro (alianza_id, fecha, tipo, resumen)
  VALUES (p_id, coalesce(p_fecha, (now() AT TIME ZONE 'Europe/Madrid')::date), p_tipo, btrim(p_resumen)) RETURNING id INTO v;
  UPDATE public.alianzas SET cambiado_en = now() WHERE id = p_id;
  RETURN v;
END;
$$;

CREATE OR REPLACE FUNCTION dk.admin_alianza_local_nuevo(p_id uuid, p_direccion text, p_zona text, p_alquiler int, p_enlace text, p_nota text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
DECLARE v uuid;
BEGIN
  IF NOT coalesce(dk.es_admin(), false) THEN RAISE EXCEPTION 'no autorizado' USING ERRCODE = '42501'; END IF;
  INSERT INTO public.alianza_locales (alianza_id, direccion, zona, alquiler, enlace, nota)
  VALUES (p_id, btrim(p_direccion), nullif(btrim(coalesce(p_zona, '')), ''), p_alquiler,
          nullif(btrim(coalesce(p_enlace, '')), ''), nullif(btrim(coalesce(p_nota, '')), '')) RETURNING id INTO v;
  UPDATE public.alianzas SET cambiado_en = now() WHERE id = p_id;
  RETURN v;
END;
$$;

CREATE OR REPLACE FUNCTION dk.admin_alianza_local_estado(p_local uuid, p_estado text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
BEGIN
  IF NOT coalesce(dk.es_admin(), false) THEN RAISE EXCEPTION 'no autorizado' USING ERRCODE = '42501'; END IF;
  UPDATE public.alianza_locales SET estado = p_estado WHERE id = p_local;
  IF NOT FOUND THEN RAISE EXCEPTION 'no existe'; END IF;
END;
$$;

-- Página pública de la propuesta: solo con la clave exacta y si está activa (no hay forma de listar).
CREATE OR REPLACE FUNCTION dk.alianza_propuesta(p_clave text)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO pg_catalog AS $$
  SELECT a.propuesta_html FROM public.alianzas a
   WHERE p_clave ~ '^[a-z0-9-]{16,80}$' AND a.clave = p_clave AND a.propuesta_activa
$$;

DO $$ DECLARE f text; BEGIN
  FOREACH f IN ARRAY ARRAY['dk.admin_alianzas()', 'dk.admin_alianza_estado(uuid, text, text)',
                           'dk.admin_alianza_registro_nuevo(uuid, date, text, text)',
                           'dk.admin_alianza_local_nuevo(uuid, text, text, int, text, text)',
                           'dk.admin_alianza_local_estado(uuid, text)'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO dk_auth', f);
  END LOOP;
END $$;
REVOKE ALL ON FUNCTION dk.alianza_propuesta(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION dk.alianza_propuesta(text) TO dk_anon, dk_auth;

COMMIT;
