-- 0141 (09/12/2026 · Claude; autorizada por Alex en el chat: «interruptor propio, encendido»).
-- El asistente de Mi Agencia tiene su propio interruptor, aparte del N1 de los restaurantes. Mismo modelo.
BEGIN;
ALTER TABLE public.ia_soporte_ajustes ADD COLUMN IF NOT EXISTS agencia text NOT NULL DEFAULT 'gateway' CHECK (agencia IN ('apagado', 'gateway'));

CREATE OR REPLACE FUNCTION dk.ia_agencia_modo()
RETURNS TABLE (agencia text, modelo text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO pg_catalog AS $$
  SELECT a.agencia, a.modelo FROM public.ia_soporte_ajustes a WHERE a.id = 1;
$$;

CREATE OR REPLACE FUNCTION dk.admin_ia_agencia_guardar(p_agencia text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
BEGIN
  PERFORM dk.exigir_admin();
  IF p_agencia NOT IN ('apagado', 'gateway') THEN RAISE EXCEPTION 'modo no válido' USING ERRCODE = '22023'; END IF;
  UPDATE public.ia_soporte_ajustes SET agencia = p_agencia, cambiado_en = now(), cambiado_por = dk.identidad_actual() WHERE id = 1;
END $$;

REVOKE ALL ON FUNCTION dk.ia_agencia_modo(), dk.admin_ia_agencia_guardar(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION dk.ia_agencia_modo(), dk.admin_ia_agencia_guardar(text) TO dk_auth;
COMMIT;
