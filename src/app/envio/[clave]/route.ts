import { comoVisitante } from '@/lib/db';
import { claveDeLimite, ipDeLaPeticion, limiteSuperado } from '@/lib/limite-frecuencia';
import { COOKIE_EQUIPO } from '@/lib/equipo-movil';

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
  // 0148: este móvil queda marcado como equipo; sus aperturas de propuestas y apps no cuentan como del negocio.
  const marca = `${COOKIE_EQUIPO}=1; Max-Age=${60 * 60 * 24 * 400}; Path=/; Secure; HttpOnly; SameSite=Lax`;
  return new Response(PAGINA.replace('__DATOS__', () => datos), { status: 200, headers: { ...CABECERAS, 'Content-Type': 'text/html; charset=utf-8', 'Set-Cookie': marca } });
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

const PAGINA = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow"><meta name="theme-color" content="#0A080C">
<title>Envío rápido · DKitchen</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
:root{--vino:#6E0C2B;--oro:#D9B25C;--noche:#0A080C;--tinta:#17191E;--niebla:#6B7079;--linea:#E6E6E2;--papel:#EDEDEA;--crema:#F7F5F2;--exito:#2F8F6B}
*{box-sizing:border-box}body{margin:0;background:var(--crema);color:var(--tinta);font:15px/1.5 Inter,system-ui,sans-serif}
header{background:var(--noche);color:#fff;padding:18px 16px 16px}
.marca{font:700 13px Inter,sans-serif;letter-spacing:.18em;text-transform:uppercase;color:var(--oro)}
h1{font:700 26px/1.15 'Bricolage Grotesque',Inter,sans-serif;margin:6px 0 0}
.equipo{display:inline-flex;gap:6px;align-items:center;margin-top:10px;font-size:12px;font-weight:600;color:#fff;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.14);padding:5px 10px;border-radius:99px}
.equipo i{width:7px;height:7px;border-radius:99px;background:var(--exito)}
main{max-width:600px;margin:0 auto;padding:14px 12px 40px}
h2.sec{font:700 12px Inter,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:var(--niebla);margin:22px 4px 10px}
.n{background:#fff;border:1px solid var(--linea);border-radius:20px;padding:16px;margin-bottom:12px}
.n h3{margin:0;font:700 19px/1.2 'Bricolage Grotesque',Inter,sans-serif}
.est{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 2px}.est span{font-size:12px;font-weight:600;padding:3px 10px;border-radius:99px;background:var(--papel);color:var(--tinta)}
.est .si{background:#E3F2EC;color:#1E6B4F}.est .ojo{background:#F6EACB;color:#6B4E12}.est .vino{background:#F3E3E8;color:var(--vino)}
.ult{font-size:13px;color:var(--niebla);margin:6px 0 0}.ult b{color:var(--tinta);font-weight:600}
.fila{display:flex;gap:8px;margin-top:10px}.fila>*{flex:1}
.modo{display:flex;background:var(--papel);border-radius:12px;padding:3px;margin-top:12px}.modo label{flex:1;text-align:center;font-size:13px;font-weight:600;padding:8px 4px;border-radius:10px;color:var(--niebla);cursor:pointer}
.modo input{display:none}.modo label:has(input:checked){background:#fff;color:var(--tinta);box-shadow:0 1px 2px rgba(0,0,0,.08)}
input,select,textarea{width:100%;min-width:0;font:16px Inter,sans-serif;padding:11px 12px;border:1px solid #8B8F97;border-radius:12px;background:#fff;color:var(--tinta)}
a.b,button.b{display:block;padding:11px 10px;border-radius:99px;border:1px solid var(--linea);font:600 14px Inter,sans-serif;text-decoration:none;text-align:center;cursor:pointer;background:#fff;color:var(--tinta)}
.wa{background:#1F8F4E!important;border-color:#1F8F4E!important;color:#fff!important}.pri{background:var(--vino)!important;border-color:var(--vino)!important;color:#fff!important}
details{margin-top:10px;border-top:1px solid var(--linea);padding-top:8px}summary{font-size:13px;font-weight:600;color:var(--vino);cursor:pointer}
.aviso{font-size:13px;color:#6B4E12;background:#F6EACB;border-radius:12px;padding:10px 12px;margin-top:10px}
.ok{color:#1E6B4F;font-size:13px;font-weight:600;margin:6px 0 0}.vacio{color:var(--niebla);font-size:14px;margin:0 4px}
</style></head><body>
<header><div class="marca">DKitchen · Dirección</div><h1>Envío rápido de propuestas</h1><div class="equipo"><i></i>Este móvil es del equipo: lo que abras aquí no cuenta como visita del negocio</div></header>
<main><h2 class="sec">Por enviar</h2><div id="pend"></div><h2 class="sec">Enviadas · seguimiento</h2><div id="env"></div></main>
<script>
const D=__DATOS__;const W='https://dkitchencorporate.es';const M={};
const ES={por_revisar:'Por revisar',por_visitar:'Por visitar',muestra:'Muestra',visitado:'Visitado',demo:'Demo',enviada:'Enviada',seguimiento:'Seguimiento',interesado:'Interesado',negociacion:'Negociación',cliente:'Cliente',descartado:'Descartado'};
const TI={visita:'Visita',llamada:'Llamada',whatsapp:'WhatsApp',correo:'Correo',nota:'Nota',estado:'Estado',propuesta_vista:'Abrió la propuesta',propuesta_app:'Abrió su app',propuesta_pago:'Pulsó pagar',propuesta_whatsapp:'Pulsó WhatsApp',propuesta_reunion:'Pidió reunión',propuesta_desde_app:'De la app a la propuesta'};
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const f=d=>new Date(d).toLocaleString('es-ES',{day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Europe/Madrid'});
const cort=n=>n.replace(/ (La Hamburguesería|Sushi & Poke Baza|Street Food)$/,'');
const modo=i=>M[i]||'hablado';
const wa=(i,n,l)=>modo(i)==='hablado'?'Hola, soy Alex, de DKitchen. Como hemos hablado, te envío la app de '+n+' ya montada con tu carta, junto con la propuesta:\\n'+l+'\\n\\nÁbrela desde el móvil y pruébala como un cliente más. Cualquier duda, me escribes por aquí.'
 :'Hola, soy Alex, CEO de DKitchen. Hoy he pasado por '+n+' y he preparado la app de pedidos del negocio con tu carta. Aquí la tienes, junto con la propuesta:\\n'+l+'\\n\\nSi te encaja, dime cuándo puedo pasar o llamarte y lo vemos en diez minutos.';
const co=(i,n,l)=>(modo(i)==='hablado'?'Hola:\\n\\nComo hemos hablado, te envío la app de '+n+' ya montada con tu carta, junto con la propuesta:\\n'+l+'\\n\\nÁbrela desde el móvil y pruébala como un cliente más. Dentro de la propuesta puedes reservar tu plaza, pedirme una reunión o escribirme directamente.'
 :'Hola:\\n\\nHoy he pasado por '+n+' y he preparado la app de pedidos del negocio con tu carta. Aquí la tienes, junto con la propuesta:\\n'+l+'\\n\\nÁbrela desde el móvil y pruébala como un cliente más. Si te encaja, dime cuándo puedo pasar o llamarte y lo vemos en diez minutos.')+'\\n\\nUn saludo,\\nAlex\\nCEO de DKitchen\\n622 65 26 59';
const tel=v=>{let d=v.replace(/\\D/g,'');if(d.startsWith('0034'))d=d.slice(4);if(d.length===9)d='34'+d;return d};
const anotar=(id,tipo,texto)=>fetch(location.pathname,{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({id,tipo,texto})}).then(r=>r.json()).catch(()=>({ok:false}));
function envio(i){return '<div class="modo"><label><input type="radio" name="m'+i+'" value="hablado"'+(modo(i)==='hablado'?' checked':'')+' data-m="'+i+'">Hablé con el dueño</label><label><input type="radio" name="m'+i+'" value="recado"'+(modo(i)==='recado'?' checked':'')+' data-m="'+i+'">No estaba</label></div>'
 +'<div class="fila"><input id="t'+i+'" type="tel" inputmode="tel" placeholder="Móvil"><a class="b wa" href="#" data-k="wa" data-i="'+i+'">WhatsApp</a></div>'
 +'<div class="fila"><input id="c'+i+'" type="email" inputmode="email" placeholder="Correo"><a class="b pri" href="#" data-k="co" data-i="'+i+'">Correo</a></div>'
 +'<div class="fila"><button class="b" data-k="cp" data-i="'+i+'">Copiar mensaje</button></div>'}
function tarjeta(p,i){const u=p.ultimo,enviada=p.envios>0;return '<section class="n"><h3>'+e(p.nombre)+'</h3><div class="est">'
 +'<span class="vino">'+e(ES[p.estado]||p.estado)+'</span>'+(enviada?'<span class="si">Enviada '+p.envios+'× · '+f(p.enviado_en)+'</span>':'')
 +(p.vistas>0?'<span class="si">La abrió '+p.vistas+'×</span>':'')+(p.app>0?'<span class="si">Vio su app</span>':'')+(p.reunion?'<span class="ojo">Pidió reunión</span>':'')+(p.pago>0?'<span class="ojo">Pulsó pagar</span>':'')+(p.wa>0?'<span class="ojo">Te escribió por WhatsApp</span>':'')+'</div>'
 +(p.siguiente?'<p class="ult"><b>Siguiente:</b> '+e(p.siguiente)+'</p>':'')+(u?'<p class="ult"><b>Último:</b> '+e(TI[u.tipo]||u.tipo)+' · '+f(u.en)+(u.texto?' · '+e(u.texto):'')+'</p>':'')
 +'<div class="fila"><a class="b" target="_blank" href="'+W+'/propuesta/'+p.token+'/app?preview=1">Ver propuesta</a><a class="b" target="_blank" href="https://'+e(p.slug)+'.dkitchencorporate.es">Ver app</a></div>'
 +(enviada?'<details><summary>Reenviar la propuesta</summary><p class="aviso">Ya se envió '+p.envios+(p.envios===1?' vez':' veces')+', la última el '+f(p.enviado_en)+'. Reenvía solo si el negocio te lo pide.</p>'+envio(i)+'</details>':envio(i))
 +'<details><summary>Anotar resultado</summary><div class="fila"><select id="s'+i+'"><option value="visita">Visita</option><option value="llamada">Llamada</option><option value="nota">Nota</option></select></div><div class="fila"><textarea id="x'+i+'" rows="3" placeholder="Qué ha pasado y cuál es el siguiente paso"></textarea></div><div class="fila"><button class="b pri" data-k="an" data-i="'+i+'">Guardar en la ficha</button></div><p class="ok" id="o'+i+'"></p></details></section>'}
function pintar(){const v={};document.querySelectorAll('main input[id],main textarea[id]').forEach(x=>v[x.id]=x.value);const ab=[...document.querySelectorAll('details[open]')].map(d=>d.closest('section')?.querySelector('h3')?.textContent+'|'+d.querySelector('summary').textContent);
 const P=D.map((p,i)=>[p,i]);const pe=P.filter(([p])=>!(p.envios>0)),en=P.filter(([p])=>p.envios>0);
 document.getElementById('pend').innerHTML=pe.length?pe.map(([p,i])=>tarjeta(p,i)).join(''):'<p class="vacio">Todo enviado.</p>';
 document.getElementById('env').innerHTML=en.length?en.map(([p,i])=>tarjeta(p,i)).join(''):'<p class="vacio">Aún no has enviado ninguna.</p>';
 Object.entries(v).forEach(([k,x])=>{const el=document.getElementById(k);if(el)el.value=x});
 document.querySelectorAll('details').forEach(d=>{if(ab.includes(d.closest('section')?.querySelector('h3')?.textContent+'|'+d.querySelector('summary').textContent))d.open=true})}
document.addEventListener('change',ev=>{const r=ev.target.closest('[data-m]');if(r){M[r.dataset.m]=r.value}});
document.addEventListener('click',ev=>{const b=ev.target.closest('[data-k]');if(!b)return;const i=+b.dataset.i,p=D[i],n=cort(p.nombre),l=W+'/p/'+p.corto,k=b.dataset.k;
 const marcar=t=>{p.envios=(p.envios||0)+1;p.enviado_en=new Date().toISOString();p.ultimo={tipo:t,texto:null,en:p.enviado_en};if(p.estado!=='interesado'&&p.estado!=='negociacion'&&p.estado!=='cliente')p.estado='enviada';setTimeout(pintar,600)};
 if(k==='wa'){const t=tel(document.getElementById('t'+i).value);b.href='https://wa.me/'+t+'?text='+encodeURIComponent(wa(i,n,l));b.target='_blank';anotar(p.id,'whatsapp','Propuesta de app enviada por WhatsApp'+(t?' a '+t:'')+(modo(i)==='hablado'?' (habló con el negocio).':' (el dueño no estaba).'));marcar('whatsapp')}
 if(k==='co'){const m=document.getElementById('c'+i).value.trim();b.href='mailto:'+encodeURIComponent(m)+'?subject='+encodeURIComponent('La app de '+n+', lista para usar')+'&body='+encodeURIComponent(co(i,n,l));anotar(p.id,'correo','Propuesta de app enviada por correo'+(m?' a '+m:'')+(modo(i)==='hablado'?' (habló con el negocio).':' (el dueño no estaba).'));marcar('correo')}
 if(k==='cp'){ev.preventDefault();const t=wa(i,n,l);(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(()=>{b.textContent='Copiado ✓'}).catch(()=>{prompt('Copia el mensaje',t)})}
 if(k==='an'){ev.preventDefault();const x=document.getElementById('x'+i).value.trim();if(!x)return;b.disabled=true;anotar(p.id,document.getElementById('s'+i).value,x).then(r=>{document.getElementById('o'+i).textContent=r.ok?'Guardado en la ficha ✓':'No se pudo guardar';b.disabled=false;if(r.ok){document.getElementById('x'+i).value='';p.ultimo={tipo:document.getElementById('s'+i).value,texto:x,en:new Date().toISOString()}}})}
});
pintar();
</script></body></html>`;
