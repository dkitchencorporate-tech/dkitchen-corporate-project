-- 0139 (09/12/2026 · Claude; parte del subdominio propio autorizado por karc0): el enlace de «fija tu contraseña»
-- lleva a cada cuenta a su puerta (Central, Mi Agencia o Admin). Solo el servidor lo consulta.
BEGIN;
CREATE OR REPLACE FUNCTION dk.puerta_por_correo(p_email text)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO pg_catalog AS $$
  SELECT CASE rol WHEN 'admin' THEN 'central' WHEN 'socio' THEN 'agencia' ELSE 'admin' END
    FROM public.identidades WHERE lower(email::text) = lower(btrim(p_email));
$$;
REVOKE ALL ON FUNCTION dk.puerta_por_correo(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION dk.puerta_por_correo(text) TO dk_aprovisionamiento;
COMMIT;
