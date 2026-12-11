import { crearMuestraAction, borrarMuestraAction } from '@/app/admin-dkitchen/servicios/signature/marca-actions';
import { PASOS_MARCA, PREAJUSTES, slugMarca, type Muestra } from '@/lib/marcas-signature';

/**
 * App de muestra del local (0143, 11/12): Dirección la monta con el motor antes de visitar o llamar, sin pago.
 * Si el negocio contrata, esa misma app pasa a ser la suya; si dice que no, se borra entera.
 */
const AVISO: Record<string, [boolean, string]> = {
  lanzada: [true, 'App pedida. El motor ya está trabajando: tarda unos 5 minutos.'],
  cola: [true, 'App pedida. Entra en la próxima pasada del motor, como mucho en 1 hora.'],
  borrando: [true, 'La app se está borrando.'],
  ya: [false, 'Este local ya tiene su app en marcha.'],
  permiso: [false, 'Solo Dirección puede crear o borrar apps.'],
  nombre: [false, 'Ese subdominio no vale o ya está ocupado. Usa minúsculas, números y guiones.'],
  nocontactar: [false, 'Este local pidió que no le contactemos: no se le prepara app.'],
  base: [false, 'No se pudo completar. Inténtalo de nuevo.'],
};
const campo = 'mt-1 w-full rounded-2xl border border-linea bg-white px-4 py-3 text-base text-tinta outline-none focus:border-vino';

export default function AppProspecto({ id, nombre, slugDemo, ciudad, muestra, aviso }: {
  id: string; nombre: string; slugDemo: string | null; ciudad: string; muestra: Muestra; aviso?: string;
}) {
  const m = muestra.marca;
  const a = aviso ? AVISO[aviso] : null;
  // «UMAMI Sushi & Poke Baza» → «UMAMI Sushi & Poke»: la ciudad va aparte.
  const marca = ciudad && nombre.endsWith(` ${ciudad}`) ? nombre.slice(0, -ciudad.length - 1) : nombre;
  const hechos = m ? PASOS_MARCA.filter(([k]) => m.pasos[k]?.estado === 'hecho').length : 0;
  const enMarcha = m && (m.estado === 'pedida' || m.estado === 'en_curso');
  const ahora = m && PASOS_MARCA.find(([k]) => m.pasos[k]?.estado !== 'hecho')?.[1];

  return (
    <section className="rounded-[22px] bg-noche p-5 text-white" data-testid="app-prospecto">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-2xl font-semibold">{m?.estado === 'lista' ? 'Su app está lista' : m ? 'Su app' : 'Móntale su app'}</h2>
        {m && <span className="text-sm text-white/70">{m.prueba ? 'Muestra' : 'App del cliente'}</span>}
      </div>
      {a && <p role="status" className={`mt-3 rounded-2xl px-4 py-3 text-sm ${a[0] ? 'bg-white/10' : 'bg-red-600'}`}>{a[1]}</p>}

      {!m && (
        <form action={crearMuestraAction} className="mt-2 space-y-4">
          <input type="hidden" name="prospecto" value={id} />
          <p className="max-w-prose text-sm text-white/80">
            {muestra.platos > 0
              ? `Sale con los ${muestra.platos} platos de su carta de muestra, sus fotos y su color. No aparece en Google y avisa de que es una muestra.`
              : 'Todavía no tiene carta de muestra: saldrá con una carta genérica. Crea antes su demo para que la app sea la suya.'}
          </p>
          <details className="text-sm text-white/80">
            <summary className="cursor-pointer font-semibold text-white">Cambiar nombre, color o subdominio</summary>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label>Nombre<input name="nombre" defaultValue={marca} required minLength={2} maxLength={80} className={campo} /></label>
              <label>Subdominio
                <input name="slug" defaultValue={slugDemo ?? slugMarca(marca)} required pattern="[a-z0-9][a-z0-9\-]{1,38}[a-z0-9]" className={campo} />
              </label>
              <label>Color<input name="color" type="color" defaultValue={muestra.color ?? '#6E0C2B'} className="mt-1 block h-[50px] w-full cursor-pointer rounded-2xl border border-linea bg-white" /></label>
              <label>Tipo
                <select name="preajuste" defaultValue="restaurante" className={campo}>{PREAJUSTES.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
              </label>
              <label className="sm:col-span-2">Ciudad<input name="ciudad" defaultValue={ciudad} maxLength={60} className={campo} /></label>
            </div>
          </details>
          <button className="dk-btn min-h-[52px] w-full rounded-full bg-vino px-6 text-base font-bold text-white hover:bg-vino-hondo sm:w-auto" data-testid="app-crear">Crear su app</button>
        </form>
      )}

      {enMarcha && (
        <div className="mt-3">
          <div className="h-2 overflow-hidden rounded-full bg-white/15" role="progressbar" aria-valuemin={0} aria-valuemax={4} aria-valuenow={hechos} aria-label="Avance de la app">
            <div className="h-full rounded-full bg-oro transition-all" style={{ width: `${Math.max(6, hechos * 25)}%` }} />
          </div>
          <p className="mt-2 text-sm text-white/80">{m.estado === 'pedida' && !hechos ? 'En cola.' : `Ahora: ${ahora}.`} Recarga la página para ver el avance.</p>
        </div>
      )}
      {m?.estado === 'borrar' && <p className="mt-3 text-sm text-white/80">Se está borrando. Cuando termine podrás crear otra.</p>}
      {m?.estado === 'error' && (
        <form action={crearMuestraAction} className="mt-3 space-y-3">
          <input type="hidden" name="prospecto" value={id} /><input type="hidden" name="slug" value={m.slug} />
          <p className="rounded-2xl bg-red-600 px-4 py-3 text-sm">Se paró en «{ahora}». {m.error}</p>
          <button className="dk-btn min-h-[48px] rounded-full bg-white px-6 text-sm font-bold text-tinta">Reintentar desde ahí</button>
        </form>
      )}
      {m?.estado === 'lista' && m.url && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <a href={m.url} target="_blank" rel="noopener" className="dk-btn inline-flex min-h-[52px] items-center rounded-full bg-white px-6 text-base font-bold text-tinta" data-testid="app-abrir">Abrir {m.url.replace('https://', '')} ↗</a>
          <a href={`${m.url}/admin`} target="_blank" rel="noopener" className="inline-flex min-h-[48px] items-center px-2 text-sm font-semibold underline underline-offset-4">Ver su panel</a>
        </div>
      )}
      {m && m.prueba && (m.estado === 'lista' || m.estado === 'error') && (
        <details className="mt-4 text-sm text-white/80">
          <summary className="cursor-pointer">Ha dicho que no</summary>
          <form action={borrarMuestraAction} className="mt-3 flex flex-wrap items-center gap-3">
            <input type="hidden" name="prospecto" value={id} />
            <p>Se borran su app, su base y su subdominio. No se puede deshacer.</p>
            <button className="min-h-[44px] rounded-full border border-white/40 px-5 font-semibold text-white">Borrar la app de muestra</button>
          </form>
        </details>
      )}
    </section>
  );
}
