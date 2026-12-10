'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { authClient } from '@/lib/auth-client';
import type { Puerta } from '@/lib/puertas';

/**
 * Formulario de entrada de las tres puertas (0138, 09/12/2026): Central, Mi Agencia y Admin. Mismo formulario;
 * cada puerta manda su nombre al servidor, que niega la sesión a una cuenta que no es de esa puerta.
 */
export default function FormularioEntrar({ puerta, marca, subtitulo, destino, pie }: { pie?: React.ReactNode; puerta: Puerta; marca: React.ReactNode; subtitulo: string; destino: string }) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [verContrasena, setVerContrasena] = useState(false);
  const [recordarme, setRecordarme] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  // Con sesión abierta no tiene sentido ver el login (p. ej. al pulsar «atrás» desde el Admin): vuelve al Admin.
  useEffect(() => {
    authClient.getSession().then(({ data }) => { if (data?.session) router.replace(destino); }).catch(() => {});
  }, [router, destino]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setCargando(true);
    try {
      // Directo a /api/auth: así se lee el motivo real (puerta equivocada, freno, contraseña) que el cliente de Neon tapa.
      const r = await fetch('/api/auth/sign-in/email', {
        method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'x-dk-puerta': puerta },
        body: JSON.stringify({ email: email.trim(), password, rememberMe: recordarme }),
      });
      if (!r.ok) {
        const j = (await r.json().catch(() => null)) as { code?: string; message?: string } | null;
        setError(r.status === 403 && j?.message ? j.message
          : r.status === 429 ? 'Demasiados intentos. Espera unos minutos y vuelve a probar.'
          : r.status === 401 || r.status === 400 ? 'Correo o contraseña incorrectos.'
          : j?.message ?? 'No se pudo iniciar sesión. Inténtalo de nuevo.');
        setCargando(false);
        return;
      }
      window.location.assign(destino);
    } catch {
      setError('No se pudo conectar. Inténtalo de nuevo en unos segundos.');
      setCargando(false);
    }
  }

  return (
    <div className="min-h-screen bg-crema flex items-center justify-center px-6 py-24">
      <div className="max-w-md w-full">
        <div className="text-center mb-10">
          <h1 className="text-2xl font-bold text-carbon">{marca}</h1>
          <p className="text-niebla text-sm mt-2">{subtitulo}</p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-white border border-linea rounded-2xl p-8 space-y-5"
        >
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-grafito mb-1.5">
              Correo
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg bg-white border border-acero px-4 py-2.5 text-carbon placeholder-ceniza focus:outline-none focus:border-vino"
              placeholder="tu@correo.com"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-grafito mb-1.5">
              Contraseña
            </label>
            <div className="relative">
              <input
                id="password"
                type={verContrasena ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg bg-white border border-acero px-4 py-2.5 pr-11 text-carbon placeholder-ceniza focus:outline-none focus:border-vino"
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setVerContrasena((v) => !v)}
                aria-label={verContrasena ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-niebla hover:text-grafito"
              >
                {verContrasena ? (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                  </svg>
                ) : (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-niebla cursor-pointer select-none">
            <input
              type="checkbox"
              checked={recordarme}
              onChange={(e) => setRecordarme(e.target.checked)}
              className="w-4 h-4 rounded border-linea-fuerte bg-white accent-vino"
            />
            Recordarme en este dispositivo
          </label>

          {error && (
            <p className="text-sm text-red-600 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={cargando}
            className="w-full rounded-lg bg-vino hover:bg-vino-hondo text-white font-bold py-3 transition-colors disabled:opacity-50"
          >
            {cargando ? 'Entrando…' : 'Entrar'}
          </button>

          <a
            href={puerta === 'admin' ? '/panel/nueva-contrasena' : `/panel/nueva-contrasena/${puerta}`}
            className="block text-center text-sm text-niebla hover:text-grafito transition-colors"
          >
            ¿Olvidaste tu contraseña?
          </a>
        </form>
        {pie}
      </div>
    </div>
  );
}
