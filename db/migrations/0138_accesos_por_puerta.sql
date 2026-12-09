-- 0138 (09/12/2026 · Claude; autorizada por karc0 en el chat al elegir «Subdominio propio · lo configuro yo con Vercel y Neon»):
-- Tres puertas que no se mezclan y registro de cada inicio de sesión.
--   · central  → solo el equipo de DKitchen (identidades.rol = 'admin'), en dkitchencorporate.es/central/entrar
--   · agencia  → solo licenciados (rol = 'socio'), en agencia.dkitchencorporate.es/entrar
--   · admin    → los restaurantes (rol = 'cliente'), en dkitchencorporate.es/panel/iniciar-sesion
-- El servidor (proxy de /api/auth) anota cada intento y niega la sesión si la cuenta entra por una puerta que no es la suya.
BEGIN;

CREATE TABLE IF NOT EXISTS public.accesos (
  id bigserial PRIMARY KEY,
  identidad uuid REFERENCES public.identidades(id) ON DELETE SET NULL,
  email_hash text CHECK (email_hash ~ '^[0-9a-f]{16,64}$'),
  puerta text NOT NULL CHECK (puerta IN ('central', 'admin', 'agencia')),
  resultado text NOT NULL CHECK (resultado IN ('ok', 'fallo', 'puerta', 'bloqueo')),
  dispositivo text CHECK (length(dispositivo) <= 200),
  ip_hash text CHECK (ip_hash ~ '^[0-9a-f]{16,64}$'),
  creado_en timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS accesos_creado ON public.accesos (creado_en DESC);
CREATE INDEX IF NOT EXISTS accesos_identidad ON public.accesos (identidad, creado_en DESC);
CREATE INDEX IF NOT EXISTS accesos_email ON public.accesos (email_hash, creado_en DESC);
ALTER TABLE public.accesos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.accesos FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.accesos FROM PUBLIC, dk_anon, dk_auth, dk_app;
REVOKE ALL ON SEQUENCE public.accesos_id_seq FROM PUBLIC, dk_anon, dk_auth, dk_app;

-- Puerta que corresponde a una cuenta.
CREATE OR REPLACE FUNCTION dk.puerta_de(p_identidad uuid)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO pg_catalog AS $$
  SELECT CASE rol WHEN 'admin' THEN 'central' WHEN 'socio' THEN 'agencia' ELSE 'admin' END
    FROM public.identidades WHERE id = p_identidad;
$$;

-- Anota un intento (lo llama solo el servidor). Guarda 180 días.
CREATE OR REPLACE FUNCTION dk.acceso_anotar(p_identidad uuid, p_email_hash text, p_puerta text, p_resultado text, p_dispositivo text, p_ip_hash text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
BEGIN
  INSERT INTO public.accesos (identidad, email_hash, puerta, resultado, dispositivo, ip_hash)
  VALUES ((SELECT id FROM public.identidades WHERE id = p_identidad), nullif(p_email_hash, ''), p_puerta, p_resultado,
          left(nullif(p_dispositivo, ''), 200), nullif(p_ip_hash, ''));
  IF random() < 0.01 THEN DELETE FROM public.accesos WHERE creado_en < now() - interval '180 days'; END IF;
END;
$$;

-- Central → Accesos: medición por puerta y avisos de lo raro (solo dirección).
CREATE OR REPLACE FUNCTION dk.admin_accesos(p_limite int DEFAULT 150)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO pg_catalog AS $$
BEGIN
  IF NOT coalesce(dk.es_direccion(), false) THEN RAISE EXCEPTION 'no autorizado' USING ERRCODE = '42501'; END IF;
  RETURN jsonb_build_object(
    'ultimos', coalesce((SELECT jsonb_agg(x ORDER BY x.creado_en DESC) FROM (
        SELECT a.creado_en, a.puerta, a.resultado, a.dispositivo, i.nombre, i.email::text AS email,
               CASE i.rol WHEN 'admin' THEN 'central' WHEN 'socio' THEN 'agencia' WHEN 'cliente' THEN 'admin' END AS suya,
               (a.resultado = 'ok' AND a.identidad IS NOT NULL AND NOT EXISTS (
                  SELECT 1 FROM public.accesos b WHERE b.identidad = a.identidad AND b.resultado = 'ok' AND b.id < a.id
                     AND b.ip_hash IS NOT DISTINCT FROM a.ip_hash AND b.dispositivo IS NOT DISTINCT FROM a.dispositivo
                     AND b.creado_en > a.creado_en - interval '60 days')) AS nuevo_dispositivo
          FROM public.accesos a LEFT JOIN public.identidades i ON i.id = a.identidad
         ORDER BY a.creado_en DESC LIMIT least(greatest(p_limite, 10), 500)) x), '[]'::jsonb),
    'por_dia', coalesce((SELECT jsonb_agg(d ORDER BY d.dia DESC) FROM (
        SELECT (creado_en AT TIME ZONE 'Europe/Madrid')::date AS dia,
               count(*) FILTER (WHERE resultado = 'ok' AND puerta = 'central') AS central,
               count(*) FILTER (WHERE resultado = 'ok' AND puerta = 'agencia') AS agencia,
               count(*) FILTER (WHERE resultado = 'ok' AND puerta = 'admin') AS admin,
               count(*) FILTER (WHERE resultado <> 'ok') AS fallidos
          FROM public.accesos WHERE creado_en > now() - interval '14 days' GROUP BY 1) d), '[]'::jsonb),
    'avisos', jsonb_build_object(
      'puerta_equivocada_7d', (SELECT count(*) FROM public.accesos WHERE resultado = 'puerta' AND creado_en > now() - interval '7 days'),
      'fallidos_24h', (SELECT count(*) FROM public.accesos WHERE resultado IN ('fallo', 'bloqueo') AND creado_en > now() - interval '24 hours'),
      'correos_atacados_24h', (SELECT count(*) FROM (SELECT email_hash FROM public.accesos WHERE resultado IN ('fallo', 'bloqueo')
                                 AND creado_en > now() - interval '24 hours' AND email_hash IS NOT NULL GROUP BY email_hash HAVING count(*) >= 5) z),
      'central_dispositivo_nuevo_7d', (SELECT count(*) FROM public.accesos a WHERE a.puerta = 'central' AND a.resultado = 'ok'
                                 AND a.creado_en > now() - interval '7 days' AND NOT EXISTS (
                                   SELECT 1 FROM public.accesos b WHERE b.identidad = a.identidad AND b.resultado = 'ok' AND b.id < a.id
                                      AND b.ip_hash IS NOT DISTINCT FROM a.ip_hash AND b.dispositivo IS NOT DISTINCT FROM a.dispositivo))));
END;
$$;

REVOKE ALL ON FUNCTION dk.puerta_de(uuid), dk.acceso_anotar(uuid, text, text, text, text, text), dk.admin_accesos(int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION dk.puerta_de(uuid), dk.acceso_anotar(uuid, text, text, text, text, text) TO dk_aprovisionamiento;
GRANT EXECUTE ON FUNCTION dk.admin_accesos(int) TO dk_auth;

COMMIT;
