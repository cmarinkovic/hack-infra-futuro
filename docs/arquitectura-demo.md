# Arquitectura del demo

Cubre los objetivos 1 y 2 de [flujos-usuario.md](flujos-usuario.md). Ambos giran en torno a una factura abierta que recibe recordatorios con link de Payku según su calendario. El objetivo 1 dispara el primer recordatorio al ingresar la factura; el objetivo 2 dispara los preventivos antes del vencimiento. El objetivo 3 (morosidad) queda fuera, pero reutiliza todo lo de abajo agregando una regla de recargo.

## Decisiones

| Decisión | Elección para el demo | Por qué | Cambiar cuando |
|---|---|---|---|
| Ingreso de facturas | Formulario "Nueva factura" | El SII no tiene API oficial para listar facturas emitidas, y OpenFactura no trae el contacto del cliente, así que igual habría que pedirlo. | Haya un proveedor de facturación definido: ver [investigacion-sii.md](investigacion-sii.md). |
| Canal de mensajes | Telegram, detrás de `lib/mensajero.ts` | WhatsApp Cloud API exige verificar el negocio en Meta y aprobar plantillas para mensajes iniciados por la empresa; no alcanza en un hackathon. `.env.example` ya trae Telegram. | Pasar a producción: se reemplaza el cuerpo de `enviarMensaje` y nada más. |
| Persistencia | `data/db.json` leído y escrito con `fs` síncrono | Cero dependencias, se inspecciona a mano, se resetea copiando un archivo. | Haya más de un proceso o se despliegue en Vercel (filesystem de solo lectura): Postgres, cambiando solo `db.ts`. Ver [Persistencia](#persistencia). |
| Agente continuo | `POST /api/agente/tick` que corre un ciclo completo | Un botón "Correr agente" en la app controla el momento exacto en el demo. | Producción: un cron (Vercel Cron o similar) llama al mismo endpoint. |
| Reloj | `hoy` entra como argumento al tick | Permite simular "pasaron 25 días" frente al jurado, y testear las reglas. | Nunca: en producción el cron pasa la fecha real. |
| Rol de Claude | Solo redacta el texto del mensaje | Quién recibe recordatorio y cuándo lo decide una función pura. Si Claude falla, se usa una plantilla fija y el demo sigue. | Objetivo 3: Claude puede ayudar a negociar respuestas. |
| Pagos | Un link de Payku por factura, creado al ingresarla y reutilizado en cada recordatorio | Un cobro, un estado. | Pagos parciales: un cobro por abono. |
| Confirmación de pago | Webhook `urlnotify` + sincronización en cada tick | En `localhost` Payku no alcanza el webhook; la sincronización vía `consultarCobro` cubre ese caso sin túnel. | Con URL pública el webhook basta. |

En el demo el tipo de cliente se elige en el formulario. Como extra, `GET /v2/dte/taxpayer/{rut}` de OpenFactura devuelve las actividades económicas del RUT, y el código 841100 marca a un organismo público ([investigacion-sii.md](investigacion-sii.md)). Croma no sirve para esto: no tiene endpoints de contribuyentes ni facturas de Chile.

## Componentes

```
app/
  page.tsx                       Cartera: lista de facturas, totales, banner de pagos nuevos
  facturas/nueva/page.tsx        Formulario + server action registrarFactura
  facturas/[id]/page.tsx         Detalle, historial, botón "Enviar recordatorio manual"
  api/agente/tick/route.ts       POST { hoy? } → ejecutarTick
  api/payku/notificacion/route.ts  POST de Payku → confirmarPago
lib/
  env.ts, claude.ts, payku.ts    Existentes
  cobranza/
    reglas.ts                    Puro: plazo, vencimiento, planificarRecordatorios
    reglas.test.ts               node:test sobre reglas.ts
    acciones.ts                  Orquesta: registrarFactura, enviarRecordatorio, ejecutarTick, confirmarPago
  db.ts                          Funciones de dominio sobre db.json (ver Persistencia)
  mensajero.ts                   enviarMensaje(chatId, texto) vía Telegram Bot API
  redactor.ts                    redactarRecordatorio(factura, motivo) con Claude, plantilla de respaldo
data/db.json                     Estado del demo (en .gitignore; se versiona data/db.seed.json)
```

`reglas.ts` no importa nada del proyecto y las dependencias apuntan hacia él. `acciones.ts` es el único módulo que combina reglas con I/O (db, Payku, Telegram, Claude). Las páginas y rutas solo llaman a `acciones.ts`.

## Modelo de datos

```ts
type TipoCliente = "privado" | "estado";

type Factura = {
  id: string;                    // también es el `order` en Payku (máx. 40 caracteres)
  folio: string;
  cliente: { nombre: string; tipo: TipoCliente };
  monto: number;                 // CLP, entero
  emitidaEl: string;             // YYYY-MM-DD
  estado: "en_cobro_automatico" | "pagada";
  paykuId: string;
  urlPago: string;
  historial: Evento[];
};

type Evento = {
  fecha: string;                 // ISO
  tipo: "recordatorio" | "pago";
  origen: "agente" | "dueño";
  hito?: Hito;                   // solo en recordatorios del agente; evita repetirlos
  mensaje?: string;
};

type Hito = "ingreso" | "D-7" | "D-2";   // días antes del vencimiento
```

El cliente va embebido en la factura. Alcanza para el demo; con varias facturas por cliente se separa en su propia colección.

El contacto no se guarda: todas las facturas usan el mismo, tomado de variables de entorno. Se agrega a `lib/env.ts` un cargador más, con el mismo patrón de los existentes:

```ts
const clienteDemoSchema = z.object({
  DEMO_CLIENTE_EMAIL: z.email(),                                // email del cobro en Payku
  DEMO_CLIENTE_TELEFONO: z.string().regex(/^\+\d{8,15}$/),      // E.164, para cuando haya WhatsApp
  DEMO_CLIENTE_TELEGRAM_CHAT_ID: z.string().regex(/^-?\d+$/),   // destino de los mensajes en Telegram
});
export const clienteDemoEnv = createLoader("el cliente demo", clienteDemoSchema);
```

Las tres variables se agregan vacías a `.env.example`. `acciones.ts` llama a `clienteDemoEnv()` al crear el cobro y al enviar cada mensaje, así que el formulario no pide email, teléfono ni `chat_id`. Cuando cada cliente tenga su contacto, se agrega a `cliente` y se borra `clienteDemoEnv`.

## Reglas (`reglas.ts`)

- `plazoDias(tipo)`: 30 para `privado`, 60 para `estado`.
- `vencimiento(factura)`: `emitidaEl + plazoDias`.
- `planificarRecordatorios(facturas, hoy)`: devuelve `{ facturaId, hito }[]`. Por cada factura en cobro, toma el hito más reciente cuya fecha ya llegó y lo planifica si no aparece en el historial. Un hito anterior que nunca salió se descarta, así que saltar 25 días de golpe no dispara tres mensajes seguidos. Después del vencimiento no hay preventivos: eso es el objetivo 3.

Los hitos `D-7` y `D-2` viven en una constante `HITOS_PREVENTIVOS`. El hito `ingreso` lo registra `registrarFactura`, no el planificador.

## Flujos

### Objetivo 1: ingreso y seguimiento

```mermaid
sequenceDiagram
  Dueño->>App: Nueva factura (form)
  App->>Payku: crearCobro(orden = factura.id, urlnotify)
  App->>Claude: redactarRecordatorio(factura, "ingreso")
  App->>Telegram: enviarMensaje(chatId, texto + urlPago)
  App->>db.json: factura en_cobro_automatico + evento hito "ingreso"
  Dueño->>App: Cartera → detalle → "Enviar recordatorio manual" (texto editable)
  App->>Telegram: enviarMensaje
  App->>db.json: evento origen "dueño"
  Cliente->>Payku: paga con el link
  Payku->>App: POST /api/payku/notificacion { order, status }
  App->>Payku: consultarCobro(factura.paykuId)
  App->>db.json: estado pagada + evento "pago"
```

El webhook busca la factura por `order` y le vuelve a preguntar a Payku con `consultarCobro` en vez de confiar en el `status` recibido. Un POST falso no marca nada como pagado.

El aviso al dueño es un banner en la Cartera con las facturas pagadas desde la última visita. La página se refresca cada 10 segundos con `<meta http-equiv="refresh">` o `router.refresh()`; no hace falta websocket.

### Objetivo 2: vigilancia y recordatorios preventivos

`ejecutarTick(hoy)` corre tres pasos en este orden:

1. Sincroniza pagos: `consultarCobro` de cada factura en cobro; las pagadas pasan a `pagada`.
2. Planifica: `planificarRecordatorios(facturas, hoy)`.
3. Ejecuta: por cada recordatorio planificado, redacta, envía y agrega el evento con su `hito`.

Sincronizar primero evita recordarle la deuda a alguien que ya pagó. Si el envío por Telegram falla, el evento no se registra y el próximo tick lo reintenta.

## Persistencia

`db.ts` expone funciones con forma de dominio, no el archivo:

```ts
listarFacturas(): Promise<Factura[]>
obtenerFactura(id: string): Promise<Factura | undefined>
guardarFactura(factura: Factura): Promise<void>
agregarEvento(facturaId: string, evento: Evento): Promise<void>
marcarPagada(facturaId: string, fecha: string): Promise<void>
```

Solo `acciones.ts` las llama. Son `async` aunque el JSON no lo necesite, para que cambiar a Postgres no toque a quien las llama.

### Concurrencia en el demo

`db.json` lo tocan el formulario, el botón manual, el tick y el webhook. Cada función de escritura hace `readFileSync`, modifica y hace `writeFileSync` sin ningún `await` entremedio, así que en un solo proceso de Node ninguna escritura pisa a otra. Las llamadas a Payku, Telegram y Claude ocurren antes o después de `db.ts`, nunca dentro.

### Cambio a Postgres

Se reescribe `db.ts` en SQL con las mismas firmas; `acciones.ts`, páginas y rutas no cambian. Medio día de trabajo.

- Tablas: `facturas` (cliente embebido como columnas) y `eventos` (llave foránea a `facturas`).
- Duplicados: la escritura síncrona deja de proteger. La reemplaza una restricción única sobre `eventos (factura_id, hito)` donde `hito` no es nulo; si dos ticks registran el mismo hito, el segundo falla.
- Esa restricción evita el registro duplicado, no el mensaje duplicado, porque el mensaje sale antes de guardar el evento. Para cerrarlo, se inserta el evento como pendiente, se envía y se marca enviado. El demo no lo necesita.
- Datos iniciales: un script lee `data/db.seed.json` e inserta en las tablas.

## Configuración

Además de las variables de `.env.example`, van las tres `DEMO_CLIENTE_*` de [Modelo de datos](#modelo-de-datos). Para `DEMO_CLIENTE_TELEGRAM_CHAT_ID`, la persona que haga de cliente abre el bot en Telegram, envía `/start` y lee su `chat_id` en `https://api.telegram.org/bot<TOKEN>/getUpdates`.

Payku corre en `des.payku.cl` con las tarjetas de prueba de [payku-docs.md](payku-docs.md#tarjetas-de-prueba).

## Guion del demo (3 minutos)

1. Ingresar una factura de un cliente privado emitida hoy. Llega el Telegram con el link al teléfono del "cliente".
2. Mostrar la Cartera y el detalle con el historial.
3. Simular fecha = emisión + 23 días y pulsar "Correr agente". Llega el recordatorio `D-7`.
4. Ingresar una factura de un cliente del Estado: con la misma fecha simulada no recibe recordatorio, porque su plazo es de 60 días.
5. Enviar un recordatorio manual con texto propio.
6. Pagar con tarjeta de prueba. Pulsar "Correr agente" (o esperar el webhook si hay URL pública). El banner muestra la factura pagada.

## Orden de implementación

1. `reglas.ts` + `reglas.test.ts` (`npx tsx --test lib/cobranza/reglas.test.ts`).
2. `db.ts`, `mensajero.ts`, `redactor.ts`. Cada uno se prueba solo con un script como los de `scripts/`.
3. `acciones.ts`.
4. Páginas y rutas.
5. `data/db.seed.json` con dos o tres facturas para arrancar el demo con la Cartera poblada.

Los pasos 2 y 4 se pueden repartir entre personas una vez fijados los tipos de `Factura` y las firmas de `acciones.ts`.
