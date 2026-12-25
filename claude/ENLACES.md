# Mapa de enlaces entre las apps de la fábrica

Primera versión: 25/12/2026. Mirado sobre TraceQueso v729, oficina v200 y API 50.

Dice qué app escribe cada dato, cuál lo lee, dónde se guarda y qué falta por decidir. Quien toque un enlace lee esto antes de empezar y lo actualiza al terminar.

**Los tres enlaces están pensados, no hechos** (el 1 tiene plan, pendiente del visto bueno de Joaquín). Lo que ya existe en el código se indica aparte. El código de Expediciones (`expediciones.py`) no está en GitHub: está en el proyecto Expediciones de Claude y en las básculas (`C:\pedidos`). Lo que se dice aquí de esa app viene de lo que ha explicado Joaquín. Lo marcado con **(ver código)** queda pendiente hasta poder mirarlo.

## Resumen

| Enlace | Escribe | Lee | Dónde se guarda | Estado |
|---|---|---|---|---|
| 1. Salidas de palet | Expediciones (báscula) | TraceQueso móvil y oficina | Hoja REGISTRO TOTAL (propuesta) | Por hacer |
| 2. Marcha de los pedidos | Expediciones (báscula) | Oficina | Por decidir | Por hacer |
| 3. Copia en la red local | Un programa en el Servidor-i7 | Oficina | Copia en el Servidor-i7; el original sigue en Google | Por hacer |

## Decidido: por dónde van las pesadas de la báscula (Joaquín, 25/12/2026)

| Momento | Camino |
|---|---|
| Mientras no esté instalado el programa en el Servidor-i7 | Báscula → nube, con una cola en la báscula por si falla internet |
| Cuando el servidor esté funcionando | Báscula → Servidor-i7, y el servidor las pasa a la nube |

- La cola guarda lo pesado sin internet y lo envía al volver la red. Cada pesada necesita un identificador propio para que un reenvío no la apunte dos veces.
- Esto sustituye, para el tiempo de espera, al plan del 06/12/2026, que las mandaba directas al servidor desde el principio.
- Pendiente **(ver código)**: si la báscula ya tiene algo parecido a esa cola y qué identificador lleva cada pesada.
- Pendiente: en qué sitio de la nube se guardan, y qué hace la báscula si el servidor no responde cuando ya esté funcionando.

## 1. Expediciones → TraceQueso: descontar lo que sale de cada palet

**Para qué:** que lo que se prepara en la báscula se descuente solo del palet y quede apuntado de qué lote salió cada pedido.

**Cómo funciona**
1. Al preparar el pedido en la báscula se escanea el tarjetón del palet.
2. Del código sale el lote.
3. Las piezas o cajas se descuentan como `VENTA PARCIAL`, con su fecha y su pedido.
4. Se repite, en uno o varios días, hasta que el palet queda a cero.

**Regla de oro:** un palet termina con un **hito de cierre con fecha**. No basta con que la resta dé cero: tiene que quedar un registro que diga qué día se cerró.

- **Escribe:** Expediciones.
- **Lee:** TraceQueso móvil y oficina (stock, historial de palet y trazabilidad por lote).
- **Dónde se guarda:** en REGISTRO TOTAL a través del Apps Script, como el resto de registros.

**Decidido (Joaquín, 25/12/2026)**
- Se usa la `VENTA PARCIAL` que ya existe y se le añade el pedido. No se crea `SALIDA PARCIAL`.
- Un palet puede tener varias ventas parciales en días distintos, cada una con su fecha y su pedido.
- El palet se cierra solo, con su hito de cierre, cuando llega a cero piezas.
- No se toca código hasta que Joaquín vea el plan.

**Lo que ya existe**
- TraceQueso ya tiene la sección **`VENTA PARCIAL`**: apunta las piezas que salen, las resta y deja el palet en su sala. El móvil y la oficina ya la entienden.
- Cuando sale el palet entero se guarda un `MOVIMIENTO` a `9.VENTA`. No hay un registro propio de «palet cerrado a cero».

**¿Cumple hoy la `VENTA PARCIAL`?** Mirado en el código y probado con un palet de ejemplo de 108 piezas (móvil v729, oficina v200):

| Condición | Hoy |
|---|---|
| Varias ventas parciales en días distintos, cada una con su fecha | Sí |
| Cada una con su pedido | No: no hay columna para el pedido |
| Cierre solo al llegar a cero | No: con 40 + 30 + 38 el palet sigue en su cámara; el móvil dice 0 piezas y el plano de ubicaciones de la oficina vuelve a decir 108 |
| La cuenta aguanta entre un día y otro | No siempre: si después de sacar piezas el palet se cambia de sala, vuelve a salir con 108 en vez de 38 |

**Plan (pendiente del visto bueno)**
1. **Arreglar la cuenta** en móvil y oficina: lo que queda es siempre lo del tarjetón menos lo que ha salido (ventas parciales y piezas pasadas a cuñas).
2. **Añadir el pedido**: columna `PEDIDO` en REGISTRO TOTAL y en la lista `COLS` del Apps Script (si no está en `COLS`, no llega a las apps). Se enseña en el historial del palet y en la trazabilidad.
3. **Cierre automático en el Apps Script**, para que valga igual venga la salida de la báscula o del móvil. Al llegar a cero añade un `MOVIMIENTO` a `9.VENTA` con la fecha de la última salida, sin piezas (para no contarlas dos veces) y marcado como «cierre a cero». Las apps ya entienden ese movimiento y el hueco de la cámara queda libre. Si se borra o corrige una salida, el cierre se deshace.
4. **Conectar Expediciones**: cada pesada manda su `VENTA PARCIAL` con identificador propio. El Apps Script ya descarta los repetidos por `ID`.
5. **Probar** con palets y usuario de prueba antes de abrirlo a todos.


**Falta por decidir**
- [ ] Qué hacer si la app dice que quedan piezas y el palet está vacío, o al revés. Propuesta: un botón «cerrar con resto» que pida el motivo; y si salen más piezas de las que quedan, apuntarlo y avisar, sin bloquear.
- [ ] **(ver código)** Cajas: cuántas piezas lleva cada formato. Los palets de cuñas se cuentan en bandejas, no en piezas.
- [ ] **(ver código)** Qué datos del pedido se guardan en la salida (número, línea, caja, peso).
- [ ] Cómo evitar el doble descuento si alguien apunta también la venta a mano en TraceQueso.
- [ ] **(ver código)** Cómo se corrige o anula una salida si el pedido cambia.
- [ ] Quesos antiguos sin QR: solo por lote, nunca inventando un código de palet.

## 2. Expediciones → oficina: cómo va cada pedido

**Para qué:** ver desde el escritorio cómo va cada pedido sin bajar a preguntar.

**Qué se ve de cada pedido**
- Bultos hechos del total.
- Palets hechos y el peso de cada uno.

- **Escribe:** Expediciones.
- **Lee:** la oficina, solo para consultar.
- **Dónde se guarda:** por decidir. Falta saber dónde guarda hoy Expediciones sus pedidos **(ver código)**.

**Lo que ya existe**
- El Apps Script puede mandar un correo cuando se completa un pedido de expediciones (`AVISO_PEDIDO`), con el pedido y el cliente. No guarda nada ni dice cómo va el pedido.
- La oficina enlaza con Pedidos de tienda y Autoventa, pero no con Expediciones.

**Falta por decidir**
- [ ] Dónde se guarda la marcha del pedido. Propuesta: el mismo camino que las pesadas.
- [ ] **(ver código)** Qué manda Expediciones y cuándo: con cada bulto, con cada palet o cada pocos minutos.
- [ ] **(ver código)** De dónde sale el total de bultos del pedido.
- [ ] Qué es un «palet hecho»: el de expedición puede mezclar lotes y no es el palet de curación. Necesita su propio número para no confundirlos.
- [ ] **(ver código)** Peso bruto o neto.
- [ ] Quién lo ve en la oficina y en qué bloque va (Comercial o Administración).

## 3. Servidor local (Servidor-i7), fase 1: copia para leer rápido

**Para qué:** que el escritorio no dependa de internet para consultar.

**Cómo funciona**
1. Las apps siguen escribiendo en la nube, igual que ahora. La excepción son las pesadas de la báscula: cuando el servidor funcione, van directas a él y él las pasa a la nube.
2. Un programa en el Servidor-i7 trae cada poco los datos de Google y guarda una copia.
3. La oficina lee de esa copia por la red de la fábrica.

- **Escribe:** las apps, en Google. En el servidor escriben su propio programa y, cuando funcione, la báscula (solo las pesadas).
- **Lee:** la oficina. Los móviles siguen como están.
- **Dónde se guarda:** el original, en Google; la copia, en el Servidor-i7. Si no coinciden, manda Google, salvo en las pesadas que el servidor aún no haya pasado a la nube.

**Lo que ya existe**
- El Apps Script ya sabe dar todo el histórico (`tipo=completo`) y solo lo cambiado desde la última vez (`tipo=cambios`). La copia puede usar lo mismo.
- La oficina ya guarda una copia en cada ordenador y la pone al día cada 5 minutos. El servidor daría una sola copia común.

**Falta por decidir**
- [ ] Qué base de datos se instala y quién la mantiene (hablar con el técnico).
- [ ] Cada cuánto se actualiza y cómo se avisa en pantalla si la copia está atrasada.
- [ ] Cómo ve uno al momento lo que acaba de guardar, si la copia aún no lo ha traído.
- [ ] Qué hace la oficina si el servidor no responde: propuesta, leer de Google como ahora.
- [ ] Cómo se abre la oficina desde la red local: hoy está en GitHub Pages (https) y el navegador puede impedirle leer de un servidor interno sin certificado.
- [ ] Qué datos se copian primero. Propuesta: REGISTRO TOTAL.
- [ ] Quién puede entrar a la copia.

## Orden propuesto

1. Visto bueno de Joaquín al plan del enlace 1.
2. Mirar el código de Expediciones y cerrar lo marcado con **(ver código)** (enlaces 1 y 2).
3. Hacer el enlace 1 y probarlo con un usuario de pruebas antes de abrirlo a todos.

## Otros enlaces que ya funcionan, por detallar aquí

Recogida de leche → analíticas de la oficina, pedidos de tienda y autoventa, SCADA → partes de fabricación, y ficheros para el programa de gestión.
