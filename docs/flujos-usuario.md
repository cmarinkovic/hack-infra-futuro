**Objetivos y flujos del usuarios** 

### **Objetivo 1: Ingreso de factura, arranque automático y seguimiento libre por WhatsApp**

1. **Agente (procesamiento al ingreso): apenas entra o se registra una nueva factura en el sistema, el agente activa automáticamente la secuencia de recordatorios por WhatsApp al cliente (con link de pago vía Payku, sujeto a validación técnica) y marca la factura como "en cobro automático".**  
2. **Dueño (revisión de cartera): abre la app, entra a Cartera / Cobros y ve de inmediato quién le debe, cuánto está por vencer o vencido y qué mensajes automáticos ya salieron por WhatsApp.**  
3. **Dueño (inspección de un cliente): toca a un cliente para ver el detalle de su factura (monto, vencimiento, días de atraso, pagos parciales e historial de WhatsApp).**  
4. **Dueño (acción manual cuando le apetece): aunque el bot ya tenga una programación automática activa, toca Enviar recordatorio manual por WhatsApp si quiere insistir o cambiar el mensaje en ese momento.**  
5. **Agente (ejecución y cierre): envía el mensaje por WhatsApp al cliente, anota el envío manual en el historial y, cuando el cliente paga por el link, actualiza la factura a pagada y avisa al dueño en la app**

### **Objetivo 2: Monitoreo continuo de deudas y recordatorios preventivos antes de los 30 días**

1. **Agente (vigilancia continua): revisa de forma constante el estado de las facturas abiertas, los días transcurridos desde su emisión y los pagos registrados (incluyendo los que pasan por Payku) para detectar qué clientes mantienen deuda activa antes de cumplir los 30 días para (empresas normales) o 60 dias si el cliente es (el estado).**  
2. **Agente (envío preventivo por WhatsApp): cuando una factura se acerca a su ventana previa a los 30 días y sigue impaga, envía automáticamente una notificación de recordatorio con el link de pago de payku por WhatsApp al cliente (con link de pago, sujeto a validación técnica con Payku) para prevenir el atraso.**  
3. **Agente (actualización y registro en la app): anota en el historial de la factura qué recordatorios preventivos ya salieron por WhatsApp y si hubo respuesta o pago, dejando el estado visible en la app.**  
     
**4. Dueño (intervención si hace falta): si ve que una factura está cerca del límite o quiere insistir antes de tiempo, puede mandar un recordatorio por WhatsApp a través de la app.**

### **Objetivo 3: Monitoreo continuo de deudas y recordatorios posterior a los 30 días**

**1. Dueño (configuración de reglas de morosidad en la app):** entra a los ajustes de cobro/morosidad y define sus parámetros según el tipo de cliente (plazo de **30 días** para empresas privadas/normales y **60 días** para clientes del Estado), eligiendo el porcentaje de recargo o morosidad donde se incluye la opción de **1,68% mensual de interés por mora** y la **comisión del 1% cobrada una sola vez**.

**2. Agente (detección de vencimiento por tipo de cliente):** monitorea continuamente las facturas impagas y evalúa si ya superaron el umbral correspondiente —30 días en empresas normales o 60 días si el cliente es del Estado—.

**3. Agente (cálculo y aplicación de morosidad):** cuando una factura supera su plazo, calcula el recargo según las reglas fijadas por el dueño (aplicando, por ejemplo, el **1,68% mensual** de interés por mora y/o la **comisión del 1%** por única vez, según lo configurado) y actualiza el estado de la factura en la app.

**4. Agente (notificación por WhatsApp al cliente):** envía un aviso de cobro por WhatsApp al cliente informando que el plazo venció, el detalle del monto adeudado con la morosidad/comisión aplicada y el link de pago (integrado con Payku, sujeto a validación técnica) para regularizar.

**5. Dueño (seguimiento y decisión en la app):** revisa en la app qué facturas ya pasaron los 30 o 60 días, ve cuánto se ha sumado por interés o comisión y decide si envía un recordatorio extra por WhatsApp gatillado por el mismo dueño.
