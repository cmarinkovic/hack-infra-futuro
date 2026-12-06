# Investigación: traer las facturas emitidas desde el SII

Revisado el 2026-12-06. Las afirmaciones marcadas **[no verificado]** no se pudieron confirmar en una fuente primaria.

## Recomendación para el demo

Usar el ambiente de desarrollo de OpenFactura (Haulmer) con su API key demo pública. No pide cuenta, certificado ni clave SII, y respondió en vivo el 2026-12-06:

- `POST https://dev-api.haulmer.com/v2/dte/document/issued` con header `apikey: 928e15a2d14d4a6292345f04960f4bd3` y body `{"TipoDTE":{"eq":33},"Page":"1"}` devolvió facturas con `Folio`, `RUTRecep`, `DV`, `RznSocRecep`, `FchEmis`, `MntTotal` y `FmaPago`. Cada una entra a `data/db.json` como `Factura` y arranca el recordatorio `ingreso`.
- `GET https://dev-api.haulmer.com/v2/dte/taxpayer/{rut}` devuelve la ficha SII del receptor con sus `actividades`. Para el RUT 61002000-3 (Registro Civil) trae el código `841100`, "ACTIVIDADES DE LA ADMINISTRACION PUBLICA EN GENERAL", que sirve para marcar al cliente como `estado` (60 días) sin preguntarle al dueño.

- El detalle de cada factura (`GET /v2/dte/document/{Token}/json`) no trae contacto del cliente. En 5 facturas del ambiente demo, revisadas el 2026-12-06, `Encabezado/Receptor` solo tenía `RUTRecep`, `RznSocRecep`, `GiroRecep`, `DirRecep` y `CmnaRecep`; no venían `CorreoRecep`, `Contacto` ni `FchVenc`. El teléfono o `chat_id` del cliente se ingresa aparte.

Limitaciones: los datos demo son facturas de prueba de Haulmer, compartidas con otros integradores, y en producción el endpoint solo sirve si la pyme emite con OpenFactura ($360.000 + IVA al año, plan Pyme). Ninguna de estas fuentes trae fecha de vencimiento de forma confiable, así que se mantiene la regla actual de `reglas.ts`: vencimiento = `emitidaEl` + plazo.

Respaldo: subir el CSV que el dueño descarga del Registro de Ventas en sii.cl ("Descargar Detalles"). Para una pyme real que factura con otro software, el camino productivo es el RCV de ventas vía SimpleAPI (10 consultas gratis al mes con RUT + clave SII) o API Gateway (créditos de bienvenida).

## 1. ¿Hay API oficial del SII?

No encontré un webservice oficial del SII que liste los DTE emitidos ni el Registro de Compras y Ventas. Los webservices oficiales operan documento por documento:

- **Registro de Aceptación/Reclamo** (`registroreclamodteservice`, SOAP). Métodos `listarEventosHistDoc`, `consultarDocDteCedible`, `consultarFechaRecepcionSii` e `ingresarAceptacionReclamoDoc`. Cada uno recibe RUT emisor, tipo y folio, así que sirve para consultar una factura que ya se conoce, no para listarlas. WSDL de producción: `https://ws1.sii.cl/WSREGISTRORECLAMODTE/registroreclamodteservice?wsdl`. Lo pueden usar los relacionados con el DTE ("emisor, receptor o tenedor vigente"). Exige autenticarse con certificado digital según el procedimiento de semilla/token de `autenticacion.pdf`. Fuente: https://www.sii.cl/factura_electronica/Webservice_Registro_Reclamo_DTE_V1.1.pdf
- **RCV**: el SII lo arma solo desde agosto de 2017 a partir de los DTE recibidos, en reemplazo de la IECV. Fuentes: https://www.sii.cl/servicios_online/1039-1183.html y https://www.sii.cl//ayudas/ayudas_por_servicios/rcv_faqs.pdf. Se consulta en el portal con RUT y clave. Los proveedores que lo exponen como API declaran que lo obtienen por scraping del portal: "Las consultas se realizan en el portal del SII mediante scraping y dependen de su disponibilidad" (https://www.simpleapi.cl/Productos/SimpleRCV).

**Acceso de terceros.** El SII ofrece "Mandatario Digital": el contribuyente autoriza a otra persona, que entra "con su propio RUT y clave, evitando que el contribuyente entregue su Clave Tributaria" (https://www.sii.cl/destacados/renta/2025/mandatario_digital_empresas.html). En facturación electrónica, el representante legal también puede agregar usuarios autorizados (https://www.sii.cl/factura_electronica/factura_sii/guias_ayuda/como_agregar_usuarios_autorizados.htm). Las APIs de terceros aceptan "RUT y clave SII de un usuario autorizado" (SimpleAPI). Que un mandatario digital alcance para consultar el RCV por API: **[no verificado]**.

**Riesgo operativo.** API Gateway informa que el SII "ha comenzado a implementar restricciones de acceso basadas en direcciones IP" y ofrece a cada usuario configurar un proxy propio (https://www.apigateway.cl/blog/2025-08-21-restriccion-sii-y-alternativas). Si el día del demo se usa un scraper del RCV, hay que tener lista otra salida.

## 2. APIs de terceros

| Proveedor | Endpoint de emitidas / RCV ventas | Autenticación | Sandbox o gratis | Precio público |
|---|---|---|---|---|
| **OpenFactura (Haulmer)** | `POST /v2/dte/document/issued` (lista emitidos, 30 por página, filtros `RUTRecep`, `FchEmis`, `TipoDTE`); `GET /v2/dte/registry/sales/{yyyy}/{MM}` (resumen); `POST /v2/dte/registry/sync-rcv` (encola sincronización del RCV); `GET /v2/dte/taxpayer/{rut}` | Header `apikey`, una por contribuyente | Ambiente `dev-api.haulmer.com` con API key demo pública, probado en vivo | Pyme $360.000 + IVA/año, "Acceso API ilimitado" |
| **SimpleAPI** | `POST /api/RCVEmpresas/ventas/{mes}/{anio}` (clave SII) o `/api/RCV/ventas/{mes}/{anio}` (certificado); variantes por día | API key + `RutEmpresa`, `RutUsuario`, `PasswordSII` (o PFX y contraseña), en `multipart/form-data` campo `input` | Plan gratuito: 10 peticiones/mes con clave SII, 30 con certificado, por 1 año | Clave SII: 6, 12 o 18 UF + IVA/año. Certificado: 3, 6 o 9 UF + IVA/año |
| **API Gateway (SASCO, ex LibreDTE)** | `/sii/rcv/ventas/resumen/{emisor}/{periodo}`, `/sii/rcv/ventas/detalle/{emisor}/{periodo}/{dte}`, más `/sii/rcv/ventas/async/{solicitar,estado,detalle}` sobre `https://app.apigateway.cl/api/v2` | `Authorization: Token ...` + `auth.pass.rut` y `auth.pass.clave` en el body | Créditos de bienvenida, monto no publicado | Por créditos; calculadora en /pricing, sin precio por consulta en la página del producto |
| **BaseAPI** | Rutas bajo `/rcv/{periodo}/venta/...`; la página solo detalla las de boletas | API key + credenciales SII del contribuyente en cada llamada | 50 consultas/mes sin tarjeta | $19.990, $49.990 o $99.990 al mes, IVA incluido |
| **Bsale** | `GET /v1/documents.json` lista los documentos creados en Bsale; el documento trae `emissionDate`, `expirationDate` y `totalAmount` | `access_token` en el header | **[no verificado]** | **[no verificado]** |
| **Nubox** | Listado de documentos de venta "emitidos desde la Api de Integraciones" | Partner key ("API endpoint exclusivo para partners") | **[no verificado]** | **[no verificado]** |

Fuentes:
- OpenFactura: colección Postman oficial https://documenter.gw.postman.com/api/collections/6074359/RztfvrGa?segregateAuth=true&versionTag=latest (publicada en https://docsapi-openfactura.haulmer.com/); precios https://www.openfactura.cl/factura-electronica/precios/. La descripción oficial de `/document/issued` dice que "lista los documentos emitidos por el contribuyente". Si incluye facturas emitidas con otro software: **[no verificado]**; lo esperable es que cubra solo las emitidas con OpenFactura.
- SimpleAPI: https://www.simpleapi.cl/Productos/SimpleRCV y https://www.simpleapi.cl/Precios. Según su FAQ, el RCV entrega listados, pero "no es posible extraer los PDF o XML de los documentos desde ahí" (https://www.simpleapi.cl/FAQ).
- API Gateway: https://www.apigateway.cl/products/sii/rcv (auth y advertencias); rutas de ventas tomadas del cliente oficial https://github.com/apigatewaycl/apigateway-api-client-python/blob/master/apigatewaycl/api_client/sii/rcv.py. Según la página del producto, "el SII puede demorar varios días en reflejar documentos de un período recién cerrado".
- BaseAPI: https://baseapi.cl/servicios/rcv
- Bsale: https://docs.bsale.dev/documentos/ y https://docs.bsale.dev/first-steps/
- Nubox: https://developers.nubox.com/api-docs y https://developers.nubox.com/venta
- ApiPyme (https://apipyme.cl/) ofrece RCV ventas con 30 días gratis y extracción cada 2 horas. No revisé su documentación de endpoints.
- Chipax: no encontré una API pública para desarrolladores. **[no verificado]**

Bsale y Nubox solo ven lo que se emitió con su propio sistema. SimpleAPI, API Gateway, BaseAPI y ApiPyme leen el RCV, que cubre cualquier software de emisión, pero exigen guardar la clave SII del cliente, y esa es la credencial más sensible de una empresa chilena.

## 3. Croma

Croma no tiene endpoints para facturas emitidas, RCV ni ficha de contribuyente en Chile. Sus fuentes chilenas son:

- SII: solo normativa (`/cl/sii/{oficios-search,oficio,circulars-search,circular,resolutions-search,resolution,rulings-search,ruling}/v1`)
- SII Mapas: avalúo fiscal por rol (`/cl/sii-mapas/property/v1`)
- Red Movilidad, Contraloría, CMF, Poder Judicial, Ley Chile, Tribunal Constitucional, Dirección del Trabajo, SUSESO y Tribunales Tributarios y Aduaneros

Fuente: https://docs.usecroma.com/llms.txt (índice de 472 endpoints) y https://docs.usecroma.com/guides/chile/sii.md. Las consultas de contribuyente por RUT existen para Perú (`/pe/sunat/{ruc,document,name}/v1`) y Venezuela (`/ve/seniat/rif/v1`), no para Chile. Para saber si un RUT es del Estado conviene usar `GET /v2/dte/taxpayer/{rut}` de OpenFactura y revisar si alguna actividad tiene código `841100` u otro de administración pública. Que ese código identifique a todos los organismos públicos: **[no verificado]**.

## 4. Respaldos manuales

### CSV del Registro de Ventas

En sii.cl > Registro de Compras y Ventas > Ventas, el botón "Descargar Detalles" genera un `.csv` del período. Fuente: guía de un proveedor, https://ayuda.clay.cl/es/article/registros-de-compra-y-venta-en-el-sii-rcv-2bqrv4/. No encontré en sii.cl un documento oficial que describa las columnas de esa exportación **[no verificado]**.

El SII sí publica la estructura del CSV de *carga* del Registro de Ventas, separado por `;`, con columnas `Tipo Doc;Folio;Rut Contraparte;...;Razon Social Contraparte;Fecha Emision;...;Monto Total;...`. Fuente: https://www.sii.cl/ayudas/ayudas_por_servicios/formato_venta.csv, enlazado desde https://www.sii.cl/servicios_online/1039-guias_ayuda-3256.html. Que la exportación use los mismos nombres de columna: **[no verificado]**; conviene descargar un archivo real antes de escribir el parser.

### XML del DTE

Fuente oficial: "Formato de Documentos Tributarios Electrónicos", versión 2.2 del 2019-07-10, https://www.sii.cl/factura_electronica/factura_mercado/formato_dte.pdf (índice en https://www.sii.cl/factura_electronica/descripcion_formato.htm). Códigos de obligatoriedad: 1 obligatorio, 2 condicional, 3 opcional, 0 no corresponde.

| Dato | Etiqueta | En factura electrónica (33) |
|---|---|---|
| Folio | `Encabezado/IdDoc/Folio` | Obligatorio |
| Fecha de emisión | `Encabezado/IdDoc/FchEmis` (AAAA-MM-DD) | Obligatorio |
| Forma de pago | `Encabezado/IdDoc/FmaPago` (1 contado, 2 crédito, 3 sin costo) | Condicional. Desde el cambio del 31/05/2017 es obligatoria en facturas y, si falta, "se considerará por defecto que tiene el valor 2 (crédito)" |
| Términos de pago | `TermPagoCdg`, `TermPagoGlosa`, `TermPagoDias` | Opcional o condicional, texto libre acordado entre las partes |
| Fecha de vencimiento | `Encabezado/IdDoc/FchVenc` | Condicional: puede no venir |
| RUT receptor | `Encabezado/Receptor/RUTRecep` (con guion y DV) | Obligatorio |
| Razón social receptor | `Encabezado/Receptor/RznSocRecep` | Obligatorio |
| Monto total | `Encabezado/Totales/MntTotal` | Obligatorio |

`FchVenc` y `FmaPago` pueden venir en el XML, pero no siempre. El JSON de una factura demo de OpenFactura traía `FmaPago: 1` y no traía `FchVenc`. Si el XML trae `FchVenc`, conviene usarla y caer al plazo de 30/60 días cuando falte.
