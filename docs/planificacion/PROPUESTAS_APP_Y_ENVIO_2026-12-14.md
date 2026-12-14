# Propuestas de app con seguimiento y envío rápido · 13-14/12/2026

Documentación técnica. **El repo es público:** aquí no hay claves, ni el contenido de las propuestas, ni datos de negocios. Todo eso vive solo en la base (Neon) y en la documentación interna de Central.

## Rutas
| Ruta | Qué hace |
|---|---|
| `/p/[corto]` | Enlace corto. Lleva a `/propuesta/[token]` |
| `/propuesta/[token]` | Si el prospecto tiene propuesta de app (`dk.propuesta_app_existe`), redirige a `/propuesta/[token]/app` (conserva `?preview=1`) |
| `/propuesta/[token]/app` | Sirve el HTML de la propuesta desde `prospectos.propuesta_app_html`, con `noindex` y `no-store`. Cuenta la visita salvo que sea interna |
| `/propuesta/[token]/accion` | GET `a=app\|pagar\|whatsapp\|desde`: anota el evento y redirige (app del negocio, `/pagar/signature-fundador`, WhatsApp del comercial o el bloque de decisión). POST: formulario «antes prefiero reunirnos» (máximo 5 por hora y por IP; valida nombre y teléfono de 9 dígitos o más) |
| `/quiero/[slug]` | Atajo desde la app de muestra: lleva a la decisión de su propuesta, o a `/signature` si no tiene |
| `/envio/[clave]` | Página privada del equipo para enviar propuestas desde la calle. GET: lista con los datos incrustados (clave de 32-80 caracteres alfanuméricos; 60 peticiones por minuto). POST JSON `{id, tipo, texto}`: anota el envío o el resultado. Marca el navegador con la cookie `dk_equipo` |

## Migraciones
- **0145:**
  - columna `prospectos.propuesta_app_html` (máximo 2.000.000 caracteres);
  - funciones `dk.propuesta_app_existe(token)` y `dk.propuesta_app_ver(token, contar, huella)`, que cuenta con `dk.propuesta_ver_red`;
  - permisos para `dk_anon` y `dk_auth`.
- **0146:**
  - tipos de evento `propuesta_app`, `propuesta_pago`, `propuesta_whatsapp`, `propuesta_reunion` y `propuesta_desde_app`;
  - `dk.propuesta_app_accion`: salta la red del equipo; reunión, máximo 5 al día; el resto, sin duplicados en 10 minutos;
  - `dk.propuesta_app_de_marca(slug)`.
- **0147:**
  - tabla `envio_rapido_claves`: solo guarda el hash sha256 de la clave, con RLS forzada y sin permisos;
  - funciones `dk.envio_rapido_quien`, `dk.envio_rapido_lista` y `dk.envio_rapido_anotar` (máximo 120 eventos por hora; pasa el estado a «enviada» desde los estados iniciales).
- **0148:** `dk.envio_rapido_lista` devuelve `enviado_en`, para separar las enviadas de las pendientes.

## Qué no cuenta como apertura del negocio
- la sesión de un usuario del equipo;
- `?preview=1`;
- la cookie `COOKIE_PUESTA`;
- la cookie `dk_equipo` (`src/lib/equipo-movil.ts`), que se pone al abrir `/envio/[clave]` y dura unos 400 días;
- las IP del equipo (huella en `dk.propuesta_ver_red`).

**La marca es por navegador:** hay que abrir `/envio` una vez en cada navegador del móvil del equipo.

## Archivos
- `src/app/propuesta/[token]/page.tsx`
- `src/app/propuesta/[token]/app/route.ts`
- `src/app/propuesta/[token]/accion/route.ts`
- `src/app/quiero/[slug]/route.ts`
- `src/app/envio/[clave]/route.ts`
- `src/lib/equipo-movil.ts`
- `src/components/prospeccion/CrmFicha.tsx`: etiquetas y avisos de los eventos nuevos.

Imágenes de vista previa de los enlaces: `public/propuestas/og/<slug>.jpg` (1200x630).

## Pruebas hechas (vista previa y producción `3e13786`)
- Redirecciones 307 a `/app`, `noindex` y 0 visitas contadas en las pruebas.
- Cada acción redirige donde toca; la reunión devuelve 200.
- Con la cookie `dk_equipo` no sube el contador.
- `/envio` con una clave falsa da 404, y un POST incorrecto da `{ok:false}`.
