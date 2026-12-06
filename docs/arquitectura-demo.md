# Arquitectura del demo

Cubre los objetivos 1 y 2 de [flujos-usuario.md](flujos-usuario.md). Ambos giran en torno a una factura abierta que recibe recordatorios con link de Payku según su calendario. El objetivo 1 dispara el primer recordatorio al ingresar la factura; el objetivo 2 dispara los preventivos antes del vencimiento. El objetivo 3 (morosidad) queda fuera, pero reutiliza todo lo de abajo agregando una regla de recargo.

## Decisiones

| Decisión | Elección para el demo | Por qué | Cambiar cuando |
|---|---|---|---|
| Ingreso de facturas | Formulario "Nueva factura" o importación desde OpenFactura por RUT del cliente (ver [Importar desde OpenFactura](#importar-desde-openfactura)) | El SII no tiene API oficial para listar facturas emitidas, y OpenFactura no trae el contacto del cliente, así que igual habría que pedirlo. | Haya un proveedor de facturación definido: ver [investigacion-sii.md](investigacion-sii.md). |
| Canal de mensajes | Telegram, detrás de `lib/mensajero.ts`. El mismo bot atiende a los dos lados y distingue por chat id: al dueño (ver [Bot del dueño](#bot-del-dueño)) y a los clientes (deudores). | WhatsApp Cloud API exige verificar el negocio en Meta y aprobar plantillas para mensajes iniciados por la empresa; no alcanza en un hackathon. `.env.example` ya trae Telegram. | Pasar a producción: se reemplaza el cuerpo de `enviarMensaje` y nada más. |
| Persistencia | Neon Postgres | El demo está desplegado en Vercel, donde no se puede escribir en disco. Ver [Persistencia](#persistencia). | El demo deje de correr en Vercel. |
| Agente continuo | `POST /api/agente/tick` que corre un ciclo completo | Un botón "Correr agente" en la app controla el momento exacto en el demo. | Producción: un cron (Vercel Cron o similar) llama al mismo endpoint. |
| Reloj | `hoy` entra como argumento al tick | Permite simular "pasaron 25 días" frente al jurado, y testear las reglas. | Nunca: en producción el cron pasa la fecha real. |
| Rol de Gemini | Solo redacta el texto del mensaje; el link de pago lo agrega el código | Quién recibe recordatorio y cuándo lo decide una función pura. Si Gemini falla, se usa una plantilla fija y el demo sigue. | Objetivo 3: Gemini puede ayudar a negociar respuestas. |
| Pagos | Un link de Payku por factura, creado al ingresarla y reutilizado en cada recordatorio | Un cobro, un estado. | Pagos parciales: un cobro por abono. |
| Confirmación de pago | Webhook `urlnotify`, sincronización en cada tick y `sincronizarPagos` cada 15 s mientras la pestaña está a la vista | En `localhost` Payku no alcanza el webhook, y esperar a que el dueño apriete "Correr agente" dejaba el pago invisible en la UI. | Con URL pública el webhook basta y el sondeo se puede apagar. |

En el demo el tipo de cliente se elige en el formulario. Como extra, `GET /v2/dte/taxpayer/{rut}` de OpenFactura devuelve las actividades económicas del RUT, y el código 841100 marca a un organismo público ([investigacion-sii.md](investigacion-sii.md)). Croma no sirve para esto: no tiene endpoints de contribuyentes ni facturas de Chile.

## Componentes

```
app/
  layout.tsx                     Cáscara: barra lateral, menú, control de fecha del demo
  page.tsx                       Inicio: totales, tramos de mora, mensajes y pagos recientes
  facturas/page.tsx              Lista con pestañas (todas, por vencer, vencidas, pagadas) y búsqueda
  facturas/nueva/page.tsx        Formulario + server action crearFactura
  facturas/[id]/page.tsx         Detalle, secuencia de cobro, historial, recordatorio manual
  pagos/page.tsx                 Pagos confirmados por Payku
  ajustes/page.tsx               Datos del demo e importación desde OpenFactura
  acciones.ts                    Server actions: crearFactura, enviarRecordatorio, correrAgente, verOtroDia
  _componentes/                  Cáscara y estilos compartidos (iconos, menú, encabezado, tokens)
  _demo/reloj.ts                 Lee y fija la fecha simulada (cookie `pinpay_hoy`)
  api/payku/notificacion/route.ts  POST de Payku → confirmarPago
lib/
  env.ts, gemini.ts, payku.ts    Existentes
  cobranza/
    reglas.ts                    Puro: vencimiento, planificarRecordatorios, secuenciaDeCobro
    reglas.test.ts               node:test sobre reglas.ts
    vista.ts                     Puro: describirFactura, resumenDeCartera, tramos, historial
    vista.test.ts                node:test sobre vista.ts
    acciones.ts                  Orquesta: registrarFactura, enviarRecordatorio, ejecutarTick, confirmarPago
    formato.ts                   formatearMonto, formatearFecha, formatearMes, formatearHora
  ajustes.ts                     Lee y guarda los ajustes del demo, con las DEMO_* como semilla
  openfactura.ts                 Facturas emitidas por RUT receptor y ficha del contribuyente
  db.ts                          Funciones de dominio sobre Neon (ver Persistencia)
  mensajero.ts                   enviarMensaje(chatId, texto) vía Telegram Bot API
  redactor.ts                    redactarRecordatorio(factura, hito) con Gemini, plantilla de respaldo
scripts/
  db-esquema.ts                  Crea las tablas en Neon
  cobranza-demo.ts               Prueba db, redactor y telegram por separado
```

`reglas.ts` y `vista.ts` no importan nada con I/O y las dependencias apuntan hacia ellos. `acciones.ts` es el único módulo que combina reglas con I/O (db, Payku, Telegram, Gemini).

Las páginas escriben solo a través de las server actions de `app/acciones.ts`, que llaman a `lib/cobranza/acciones.ts`. Para leer llaman directo a `listarFacturas` y `obtenerFactura` de `db.ts`: pasarlas por `acciones.ts` sería un reenvío sin lógica, y `db.ts` ya es la costura que se reemplaza al cambiar de base.

El botón "Correr agente" de la barra lateral llama a la server action `correrAgente`, no a `POST /api/agente/tick`. Ese endpoint se agrega cuando un cron (Vercel Cron) tenga que llamarlo, con su propia autorización.

La fecha simulada vive en la cookie `pinpay_hoy`, así que sobrevive a la navegación durante el demo; cada página la lee con `hoyDelDemo()` y la pasa a las funciones puras. Al correr en Vercel con Cache Components, toda lectura dinámica va dentro de un `<Suspense>` y cualquier uso del reloj real va después de `await connection()`.

El diseño (PinPay) trae pantallas que el demo no respalda y que quedaron fuera a propósito: promesas de pago, abonos parciales, estados de entrega (leído, abierto), clientes con comportamiento de pago, reglas editables, intereses por mora, Copiloto IA, notificaciones, cuenta y conexiones, y el canal WhatsApp o correo. Cada una necesita datos o integraciones que hoy no existen; agregarlas significa inventar números en pantalla.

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
  App->>Gemini: redactarRecordatorio(factura, "ingreso")
  App->>Telegram: enviarMensaje(chatId, texto + urlPago)
  App->>Neon: factura en_cobro_automatico + evento hito "ingreso"
  Dueño->>App: Cartera → detalle → "Enviar recordatorio manual" (texto editable)
  App->>Telegram: enviarMensaje
  App->>Neon: evento origen "dueño"
  Cliente->>Payku: paga con el link
  Payku->>App: POST /api/payku/notificacion { order, status }
  App->>Payku: consultarCobro(factura.paykuId)
  App->>Neon: estado pagada + evento "pago"
```

El webhook busca la factura por `order` y le vuelve a preguntar a Payku con `consultarCobro` en vez de confiar en el `status` recibido. Un POST falso no marca nada como pagado.

El aviso al dueño es un banner en la Cartera con las facturas pagadas desde la última visita. La página se refresca cada 10 segundos con `<meta http-equiv="refresh">` o `router.refresh()`; no hace falta websocket.

### Objetivo 2: vigilancia y recordatorios preventivos

`ejecutarTick(hoy)` corre tres pasos en este orden:

1. Sincroniza pagos: `consultarCobro` de cada factura en cobro; las pagadas pasan a `pagada`.
2. Planifica: `planificarRecordatorios(facturas, hoy)`.
3. Ejecuta: por cada recordatorio planificado, redacta, envía y agrega el evento con su `hito`.

Sincronizar primero evita recordarle la deuda a alguien que ya pagó. Si el envío por Telegram falla, el evento no se registra y el próximo tick lo reintenta.

### Bot del dueño

El dueño también trabaja desde Telegram, en el mismo bot. `rolDeConversacion(chatId, DEMO_DUENO_TELEGRAM_CHAT_ID)` (`lib/agente/identidad.ts`, con su test) decide el rol en código: el chat id configurado es `dueño`, cualquier otro es `cliente`. El rol elige las instrucciones (`INSTRUCCIONES[rol]`) y las herramientas que se le declaran a Gemini (`declaracionesPara(rol)`), y `ejecutarHerramienta` lo vuelve a comprobar antes de correr cada una, así que un chat ajeno no alcanza las del dueño ni sabe que existen.

Las cuatro herramientas del dueño llaman a lo mismo que la app web:

| Herramienta | Qué hace |
|---|---|
| `ver_cartera` | Totales, cada factura con su plazo y último movimiento, pagos del mes y mensajes de hoy (`resumenDeCartera` y `describirFactura` de `vista.ts`) |
| `crear_factura` | `registrarFactura`: cobro en Payku y primer mensaje al cliente |
| `enviar_recordatorio` | `enviarRecordatorioManual`, con el texto del dueño o el borrador estándar |
| `correr_agente` | `ejecutarTick` con la fecha que indique el dueño, o la de hoy |

El bot no tiene la cookie de fecha simulada de la app web: la fecha va como argumento de la herramienta. La confirmación antes de crear una factura, cobrar o correr el agente la pide el prompt, no el código: el modelo repite los datos y espera un sí. Para el demo alcanza; si esto fuera a producción, la confirmación tendría que vivir en la herramienta.

### Extra: el cliente pide sus links al bot

El cliente le escribe al bot de Telegram, nombra al dueño y recibe los links de pago de sus facturas pendientes. Se reutiliza el agente actual (`lib/agente/`, Gemini con herramientas, webhook `app/api/telegram/route.ts` y `lib/memoria.ts`); cambian sus instrucciones y sus herramientas.

1. El cliente escribe, por ejemplo, "Hola, quiero pagar lo que le debo a Ferretería Sur".
2. El agente llama a `listar_facturas_pendientes(nombre_dueno)`. La herramienta decide en código, no en el prompt:
   - El chat id de la conversación debe coincidir con `DEMO_CLIENTE_TELEGRAM_CHAT_ID`. Si no coincide, responde que no hay facturas asociadas a esa cuenta, sin decir si el dueño existe.
   - `nombre_dueno` debe coincidir con `DEMO_DUENO_NOMBRE`, sin distinguir mayúsculas, tildes ni espacios extra. Si no coincide, responde con la misma frase genérica.
   - Si ambos coinciden, devuelve las facturas `en_cobro_automatico` con folio, monto, vencimiento y `urlPago`.
3. El agente responde con un mensaje por factura, en texto plano, con el link tal como lo devolvió la herramienta.
4. Cada link entregado queda en el historial de su factura como evento `recordatorio` con origen `agente`, sin `hito`, así que no afecta a los preventivos.

El bot entrega los links que ya existen y nunca crea cobros nuevos: con dos cobros abiertos por factura, el tick revisaría solo el guardado en `paykuId`. Se eliminan las herramientas `crear_link_pago` y `consultar_pago`.

La comparación del nombre es una función pura en `reglas.ts` (`coincideDueno(nombre, configurado)`), con su test. El agente no puede saltarse la verificación del chat id porque la herramienta lo lee del contexto de la conversación, no de un argumento que el modelo complete.

## Ajustes del demo

Los datos que antes vivían en `DEMO_*` se editan en `/ajustes` y se guardan en la tabla `ajustes` (clave, valor). `lib/ajustes.ts` es su única fuente: no hay variables de entorno detrás, y lo que falte se pide por pantalla en vez de caerse la app.

| Ajuste | Para qué | Obligatorio |
|---|---|---|
| `duenoNombre` | Con ese nombre el cliente identifica al dueño ante el bot; encabeza la barra lateral | Sí |
| `duenoTelegramChatId` | Autentica al dueño en el bot | No: sin él, nadie es dueño |
| `clienteTelegramChatId` | Destino de todos los recordatorios | Sí |
| `clienteEmail` | Email del cobro en Payku | Sí |
| `clienteTelefono` | E.164, para cuando el canal sea WhatsApp | Sí |
| `clienteRut` | Llave para buscar sus facturas en OpenFactura | No, salvo para importar |

Cada lectura va a la base, sin caché: así un cambio en `/ajustes` se nota en el mensaje siguiente.

## Importar desde OpenFactura

`POST /v2/dte/document/issued` lista los documentos emitidos **por el contribuyente de la API key**, de modo que el emisor no se filtra: la llave de búsqueda es el RUT del receptor, el cliente. El RUT del dueño no hace falta. Un folio puntual se filtra con `Folio`, y el tipo ya viene fijo en 33 (factura electrónica). Detalle de los endpoints y sus límites en [investigacion-sii.md](investigacion-sii.md).

Por cada documento, `importarFacturasEmitidas` (`lib/cobranza/acciones.ts`) llama a `registrarFactura`, o sea crea el cobro en Payku y dispara el primer mensaje. De ahí el tope de 5 facturas por importación: evita una lluvia de Telegram. El tipo de cliente lo decide `esOrganismoPublico`, que consulta `GET /v2/dte/taxpayer/{rut}` y busca el código de actividad 841100; si la llamada falla o cambia de formato, el cliente entra como privado.

Lo que OpenFactura no trae y sigue saliendo de `/ajustes`: correo, teléfono y chat id del cliente. Tampoco trae fecha de vencimiento confiable, así que el vencimiento se sigue calculando con los plazos de 30 y 60 días.

`npm run openfactura:demo -- <rut-con-dv> [folio]` imprime lo que devuelve el ambiente de pruebas: sirve para confirmar el filtro por RUT y el código de actividad antes de importar.

## Persistencia

Neon Postgres, porque el demo corre en Vercel y ahí no se puede escribir en disco. El esquema lo crea `npm run db:esquema` (`scripts/db-esquema.ts`, idempotente). `db.ts` expone funciones con forma de dominio, no SQL:

```ts
listarFacturas(): Promise<Factura[]>
obtenerFactura(id: string): Promise<Factura | undefined>
guardarFactura(factura: Factura): Promise<void>
agregarEvento(facturaId: string, evento: Evento): Promise<void>
marcarPagada(facturaId: string, fecha: string): Promise<void>
```

Solo `acciones.ts` las llama.

- Tablas: `facturas` (cliente embebido como columnas) y `eventos` (llave foránea a `facturas`).
- Hitos duplicados: un índice único sobre `eventos (factura_id, hito)` donde `hito` no es nulo. Si el tick corre dos veces a la vez, `agregarEvento` ignora el segundo registro del mismo hito.
- Pago duplicado: `marcarPagada` cambia el estado y registra el evento `pago` en una sola sentencia, solo si la factura no estaba pagada. El webhook de Payku y el tick pueden confirmar el mismo pago sin duplicarlo.
- El índice evita el registro duplicado, no el mensaje duplicado, porque el mensaje sale antes de guardar el evento. Para cerrarlo, se inserta el evento como pendiente, se envía y se marca enviado. El demo no lo necesita.

## Configuración

Las variables `DEMO_*` solo siembran la tabla `ajustes` la primera vez; desde ahí todo se edita en `/ajustes` (ver [Ajustes del demo](#ajustes-del-demo)). `OPENFACTURA_API_KEY` sí es solo de entorno, por ser una credencial; la del ambiente de pruebas está en [investigacion-sii.md](investigacion-sii.md). Para `DEMO_CLIENTE_TELEGRAM_CHAT_ID` va el id numérico de Telegram de la persona que hace de cliente; se obtiene escribiéndole a `@userinfobot`. Esa persona debe haber abierto el bot con `/start`, o Telegram rechaza el envío.

Payku corre en `des.payku.cl` con las tarjetas de prueba de [payku-docs.md](payku-docs.md#tarjetas-de-prueba).

## Guion del demo (3 minutos)

1. Ingresar una factura de un cliente privado emitida hoy. Llega el Telegram con el link al teléfono del "cliente".
2. Mostrar la Cartera y el detalle con el historial.
3. Simular fecha = emisión + 23 días y pulsar "Correr agente". Llega el recordatorio `D-7`.
4. Ingresar una factura de un cliente del Estado: con la misma fecha simulada no recibe recordatorio, porque su plazo es de 60 días.
5. Enviar un recordatorio manual con texto propio.
6. Desde el teléfono del cliente, escribirle al bot el nombre del dueño. Responde con los links de las facturas pendientes.
7. Pagar con tarjeta de prueba. Pulsar "Correr agente" (o esperar el webhook si hay URL pública). El banner muestra la factura pagada.

## Orden de implementación

1. `reglas.ts` + `reglas.test.ts` (`npm test`).
2. `db.ts`, `mensajero.ts`, `redactor.ts`. Cada uno se prueba solo con `npm run cobranza:demo -- db | redactor | telegram`.
3. `acciones.ts`.
4. Páginas y rutas. Hecho: Inicio, Facturas, Nueva factura, Detalle, Pagos y el webhook de Payku, con el diseño PinPay.
5. Un script de datos iniciales con dos o tres facturas para arrancar el demo con la Cartera poblada.
6. Extra: el agente de Telegram entrega los links de las facturas pendientes ([Extra](#extra-el-cliente-pide-sus-links-al-bot)). Hecho antes del paso 3, porque el bot desplegado creaba cobros para cualquier concepto. Se prueba en la terminal con `npm run agente:demo -- <chat id>`.

Los pasos 2 y 4 se pueden repartir entre personas una vez fijados los tipos de `Factura` y las firmas de `acciones.ts`.
