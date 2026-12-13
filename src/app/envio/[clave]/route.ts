import { comoVisitante } from '@/lib/db';
import { claveDeLimite, ipDeLaPeticion, limiteSuperado } from '@/lib/limite-frecuencia';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Envío rápido de propuestas (0147, 13/12/2026): página para el móvil de Alex en la calle, sin abrir Central.
 * Con la clave secreta lista los negocios con propuesta de app; cada envío por WhatsApp o correo y cada
 * resultado de visita queda en la ficha del CRM (dk.envio_rapido_anotar). La clave solo existe como hash en la base.
 */
const CABECERAS = { 'X-Robots-Tag': 'noindex, nofollow, noarchive', 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' };
const CLAVE = /^[A-Za-z0-9]{32,80}$/;
const TIPOS = ['whatsapp', 'correo', 'visita', 'llamada', 'nota'];

async function frenado(req: Request) {
  return limiteSuperado(claveDeLimite('envio-rapido', ipDeLaPeticion(req)), 60, 60).catch(() => false);
}

export async function GET(req: Request, { params }: { params: Promise<{ clave: string }> }) {
  const { clave } = await params;
  const lista = CLAVE.test(clave) && !(await frenado(req))
    ? await comoVisitante(async (c) => (await c.query<{ l: unknown }>('SELECT dk.envio_rapido_lista($1) AS l', [clave])).rows[0]?.l ?? null).catch(() => null)
    : null;
  if (!lista) return new Response('No encontrado', { status: 404, headers: { ...CABECERAS, 'Content-Type': 'text/plain; charset=utf-8' } });
  const datos = JSON.stringify(lista).replace(/</g, '\\u003c');
  return new Response(PAGINA.replace('__DATOS__', () => datos), { status: 200, headers: { ...CABECERAS, 'Content-Type': 'text/html; charset=utf-8' } });
}

export async function POST(req: Request, { params }: { params: Promise<{ clave: string }> }) {
  const { clave } = await params;
  const b = await req.json().catch(() => null) as { id?: string; tipo?: string; texto?: string } | null;
  const valido = CLAVE.test(clave) && b && typeof b.id === 'string' && /^[0-9a-f-]{36}$/.test(b.id) && TIPOS.includes(String(b.tipo));
  if (!valido || (await frenado(req))) return Response.json({ ok: false }, { status: 400, headers: CABECERAS });
  const ok = await comoVisitante(async (c) => (await c.query<{ o: boolean }>('SELECT dk.envio_rapido_anotar($1, $2, $3, $4) AS o',
    [clave, b.id, b.tipo, String(b.texto ?? '').slice(0, 1000)])).rows[0]?.o ?? false).catch(() => false);
  return Response.json({ ok }, { status: ok ? 200 : 400, headers: CABECERAS });
}

const PAGINA = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow">
<title>Envío rápido · DKitchen</title><style>
*{box-sizing:border-box}body{margin:0;background:#f4f2ef;color:#1d1b19;font:16px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
header{position:sticky;top:0;background:#1d1b19;color:#fff;padding:12px 14px;z-index:2}header b{font-size:17px}
.modo{display:flex;gap:6px;margin-top:8px}.modo label{flex:1;text-align:center;padding:9px 6px;border-radius:10px;background:#3a3633;font-size:14px}
.modo input{display:none}.modo label:has(input:checked){background:#fff;color:#1d1b19;font-weight:700}
main{padding:12px;display:grid;gap:12px;max-width:560px;margin:0 auto}
.n{background:#fff;border-radius:14px;padding:14px}.n h2{margin:0;font-size:18px}
.est{display:flex;flex-wrap:wrap;gap:5px;margin:6px 0}.est span{font-size:12px;font-weight:700;padding:3px 8px;border-radius:99px;background:#ece8e2}
.est .si{background:#d6f5df;color:#0f5a27}.est .ojo{background:#ffe6a8;color:#5a3d00}
.ult{font-size:13px;color:#6b655e;margin:4px 0 0}
.fila{display:flex;gap:8px;margin-top:10px}.fila>*{flex:1}
input,select,textarea{width:100%;min-width:0;font:16px system-ui,sans-serif;padding:11px;border:1px solid #c9c2b8;border-radius:10px;background:#fff}
a.b,button.b{display:block;padding:11px 10px;border-radius:10px;border:0;font:600 15px system-ui,sans-serif;text-decoration:none;text-align:center;cursor:pointer;background:#ece8e2;color:#1d1b19}
.wa{background:#1fa855!important;color:#fff!important}.co{background:#1d1b19!important;color:#fff!important}
details{margin-top:10px}summary{font-size:14px;color:#6b655e;cursor:pointer}.ok{color:#0f5a27;font-size:13px;font-weight:700}
</style></head><body>
<header><b>Envío rápido de propuestas</b><div class="modo"><label><input type="radio" name="m" value="hablado" checked>Hablé con el dueño</label><label><input type="radio" name="m" value="recado">No estaba</label></div></header>
<main id="l"></main>
<script>
const D=__DATOS__;const W='https://dkitchencorporate.es';
const ES={por_revisar:'Por revisar',por_visitar:'Por visitar',muestra:'Muestra',visitado:'Visitado',demo:'Demo',enviada:'Enviada',seguimiento:'Seguimiento',interesado:'Interesado',negociacion:'Negociación',cliente:'Cliente',descartado:'Descartado'};
const TI={visita:'Visita',llamada:'Llamada',whatsapp:'WhatsApp',correo:'Correo',nota:'Nota',estado:'Estado',propuesta_vista:'Abrió la propuesta',propuesta_app:'Abrió su app',propuesta_pago:'Pulsó pagar',propuesta_whatsapp:'Pulsó WhatsApp',propuesta_reunion:'Pidió reunión',propuesta_desde_app:'De la app a la propuesta'};
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const modo=()=>document.querySelector('input[name=m]:checked').value;
const cort=n=>n.replace(/ (La Hamburguesería|Sushi & Poke Baza|Street Food)$/,'');
const wa=(n,l)=>modo()==='hablado'?'Hola, soy Alex, de DKitchen. Como hemos hablado, te envío la app de '+n+' ya montada con tu carta, junto con la propuesta:\\n'+l+'\\n\\nÁbrela desde el móvil y pruébala como un cliente más. Cualquier duda, me escribes por aquí.'
 :'Hola, soy Alex, CEO de DKitchen. Hoy he pasado por '+n+' y he preparado la app de pedidos del negocio con tu carta. Aquí la tienes, junto con la propuesta:\\n'+l+'\\n\\nSi te encaja, dime cuándo puedo pasar o llamarte y lo vemos en diez minutos.';
const co=(n,l)=>(modo()==='hablado'?'Hola:\\n\\nComo hemos hablado, te envío la app de '+n+' ya montada con tu carta, junto con la propuesta:\\n'+l+'\\n\\nÁbrela desde el móvil y pruébala como un cliente más. Dentro de la propuesta puedes reservar tu plaza, pedirme una reunión o escribirme directamente.'
 :'Hola:\\n\\nHoy he pasado por '+n+' y he preparado la app de pedidos del negocio con tu carta. Aquí la tienes, junto con la propuesta:\\n'+l+'\\n\\nÁbrela desde el móvil y pruébala como un cliente más. Si te encaja, dime cuándo puedo pasar o llamarte y lo vemos en diez minutos.')+'\\n\\nUn saludo,\\nAlex\\nCEO de DKitchen\\n622 65 26 59';
const tel=v=>{let d=v.replace(/\\D/g,'');if(d.startsWith('0034'))d=d.slice(4);if(d.length===9)d='34'+d;return d};
const anotar=(id,tipo,texto)=>fetch(location.pathname,{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({id,tipo,texto})}).then(r=>r.json()).catch(()=>({ok:false}));
function pintar(){document.getElementById('l').innerHTML=D.map((p,i)=>{const n=cort(p.nombre),l=W+'/p/'+p.corto;const u=p.ultimo;return '<section class="n"><h2>'+e(p.nombre)+'</h2><div class="est">'
 +'<span>'+e(ES[p.estado]||p.estado)+'</span>'+(p.envios>0?'<span class="si">Enviada '+p.envios+'×</span>':'<span>Sin enviar</span>')
 +(p.vistas>0?'<span class="si">Abierta '+p.vistas+'×</span>':'')+(p.app>0?'<span class="si">Vio su app</span>':'')+(p.reunion?'<span class="ojo">Pidió reunión</span>':'')+(p.pago>0?'<span class="ojo">Pulsó pagar</span>':'')+(p.wa>0?'<span class="ojo">Pulsó WhatsApp</span>':'')+'</div>'
 +(p.siguiente?'<p class="ult"><b>Siguiente:</b> '+e(p.siguiente)+'</p>':'')+(u?'<p class="ult"><b>Último:</b> '+e(TI[u.tipo]||u.tipo)+' · '+new Date(u.en).toLocaleString('es-ES',{day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit'})+(u.texto?' · '+e(u.texto):'')+'</p>':'')
 +'<div class="fila"><a class="b" target="_blank" href="'+W+'/propuesta/'+p.token+'/app?preview=1">Propuesta</a><a class="b" target="_blank" href="https://'+e(p.slug)+'.dkitchencorporate.es">App</a><button class="b" data-k="cp" data-i="'+i+'">Copiar</button></div>'
 +'<div class="fila"><input id="t'+i+'" type="tel" inputmode="tel" placeholder="Móvil"><a class="b wa" href="#" data-k="wa" data-i="'+i+'">WhatsApp</a></div>'
 +'<div class="fila"><input id="c'+i+'" type="email" inputmode="email" placeholder="Correo"><a class="b co" href="#" data-k="co" data-i="'+i+'">Correo</a></div>'
 +'<details><summary>Anotar resultado</summary><div class="fila"><select id="s'+i+'"><option value="visita">Visita</option><option value="llamada">Llamada</option><option value="nota">Nota</option></select></div><div class="fila"><textarea id="x'+i+'" rows="3" placeholder="Qué ha pasado y cuál es el siguiente paso"></textarea></div><div class="fila"><button class="b co" data-k="an" data-i="'+i+'">Guardar en la ficha</button></div><p class="ok" id="o'+i+'"></p></details></section>'}).join('')}
document.addEventListener('click',ev=>{const b=ev.target.closest('[data-k]');if(!b)return;const i=+b.dataset.i,p=D[i],n=cort(p.nombre),l=W+'/p/'+p.corto,k=b.dataset.k;
 if(k==='wa'){const t=tel(document.getElementById('t'+i).value);b.href='https://wa.me/'+t+'?text='+encodeURIComponent(wa(n,l));b.target='_blank';anotar(p.id,'whatsapp','Propuesta de app enviada por WhatsApp'+(t?' a '+t:'')+(modo()==='hablado'?' (habló con el negocio).':' (el dueño no estaba).'));p.envios++;setTimeout(pintar,400)}
 if(k==='co'){const m=document.getElementById('c'+i).value.trim();b.href='mailto:'+encodeURIComponent(m)+'?subject='+encodeURIComponent('La app de '+n+', lista para usar')+'&body='+encodeURIComponent(co(n,l));anotar(p.id,'correo','Propuesta de app enviada por correo'+(m?' a '+m:'')+'.');p.envios++;setTimeout(pintar,400)}
 if(k==='cp'){ev.preventDefault();const t=wa(n,l);(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(()=>{b.textContent='Copiado ✓'}).catch(()=>{prompt('Copia el mensaje',t)})}
 if(k==='an'){ev.preventDefault();const x=document.getElementById('x'+i).value.trim();if(!x)return;b.disabled=true;anotar(p.id,document.getElementById('s'+i).value,x).then(r=>{document.getElementById('o'+i).textContent=r.ok?'Guardado en la ficha ✓':'No se pudo guardar';b.disabled=false;if(r.ok)document.getElementById('x'+i).value=''})}
});
document.querySelectorAll('input[name=m]').forEach(r=>r.addEventListener('change',()=>{const v=[...document.querySelectorAll('.fila input')].map(x=>x.value);pintar();document.querySelectorAll('.fila input').forEach((x,j)=>x.value=v[j]||'')}));
pintar();
</script></body></html>`;
