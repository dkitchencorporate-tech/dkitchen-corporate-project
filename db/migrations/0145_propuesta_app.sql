-- 0145 (13/12/2026, Alex): propuesta de app (Fundador Signature) por enlace privado, para las apps de muestra.
-- Se engancha a la propuesta de siempre del prospecto: misma llave (propuesta_token), mismo enlace corto
-- (/p/<nombre>) y mismo contador de vistas del CRM (dk.propuesta_ver_red). Si el prospecto tiene una
-- propuesta de app, /propuesta/<token> lleva a /propuesta/<token>/app.
-- El repo es público: aquí SOLO va la estructura; el HTML de cada propuesta se carga en la base.
BEGIN;
ALTER TABLE public.prospectos ADD COLUMN IF NOT EXISTS propuesta_app_html text;
ALTER TABLE public.prospectos DROP CONSTRAINT IF EXISTS prospectos_propuesta_app_html_check;
ALTER TABLE public.prospectos ADD CONSTRAINT prospectos_propuesta_app_html_check
  CHECK (propuesta_app_html IS NULL OR char_length(propuesta_app_html) <= 2000000);

CREATE OR REPLACE FUNCTION dk.propuesta_app_existe(p_token text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO pg_catalog AS $$
  SELECT EXISTS (SELECT 1 FROM public.prospectos
                  WHERE p_token ~ '^[0-9a-f]{32}$' AND propuesta_token = p_token
                    AND propuesta_app_html IS NOT NULL AND NOT coalesce(no_contactar, false))
$$;

CREATE OR REPLACE FUNCTION dk.propuesta_app_ver(p_token text, p_contar boolean, p_huella text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
DECLARE v_html text;
BEGIN
  IF p_token IS NULL OR p_token !~ '^[0-9a-f]{32}$' THEN RETURN NULL; END IF;
  SELECT propuesta_app_html INTO v_html FROM public.prospectos
   WHERE propuesta_token = p_token AND NOT coalesce(no_contactar, false);
  IF v_html IS NULL THEN RETURN NULL; END IF;
  IF dk.propuesta_ver_red(p_token, p_contar, p_huella) IS NULL THEN RETURN NULL; END IF;
  RETURN v_html;
END;
$$;

REVOKE ALL ON FUNCTION dk.propuesta_app_existe(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION dk.propuesta_app_ver(text, boolean, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION dk.propuesta_app_existe(text) TO dk_anon, dk_auth;
GRANT EXECUTE ON FUNCTION dk.propuesta_app_ver(text, boolean, text) TO dk_anon, dk_auth;
COMMIT;
