# Mapa de enlaces entre las apps de la fábrica

Primera versión: 25/12/2026. Mirado sobre TraceQueso v729, oficina v200 y API 50.

Dice qué app escribe cada dato, cuál lo lee, dónde se guarda y qué falta por decidir. Quien toque un enlace lee esto antes de empezar y lo actualiza al terminar.

**Los tres enlaces están pensados, no hechos.** Lo que ya existe en el código se indica aparte. El código de Expediciones no está en este repositorio, así que lo que se dice de esa app viene de lo que ha explicado Joaquín.

## Resumen

| Enlace | Escribe | Lee | Dónde se guarda | Estado |
|---|---|---|---|---|
| 1. Salidas de palet | Expediciones (báscula) | TraceQueso móvil y oficina | Hoja REGISTRO TOTAL (propuesta) | Por hacer |
| 2. Marcha de los pedidos | Expediciones (báscula) | Oficina | Por decidir | Por hacer |
| 3. Copia en la red local | Un programa en el Servidor-i7 | Oficina | Copia en el Servidor-i7; el original sigue en Google | Por hacer |

## 1. Expediciones → TraceQueso: descontar lo que sale de cada palet

**Para qué:** que lo que se prepara en la báscula se descuente solo del palet y quede apuntado de qué lote salió cada pedido.

**Cómo funciona**
1. Al preparar el pedido en la báscula se escanea el tarjetón del palet.
2. Del código sale el lote.
3. Las piezas o cajas se descuentan como SALIDA PARCIAL, con su fecha.
4. Se repite, en uno o varios días, hasta que el palet queda a cero.

**Regla de oro:** un palet termina con un **hito de cierre con fecha**. No basta con que la resta dé cero: tiene que quedar un registro que diga qué día se cerró.

- **Escribe:** Expediciones.
- **Lee:** TraceQueso móvil y oficina (stock, historial de palet y trazabilidad por lote).
- **Dónde se guarda:** propuesta, en REGISTRO TOTAL a través del Apps Script, como el resto de registros.

**Lo que ya existe**
- TraceQueso ya tiene la sección **`VENTA PARCIAL`**: apunta las piezas que salen, las resta y deja el palet en su sala. El móvil y la oficina ya la entienden.
- Cuando sale el palet entero se guarda un `MOVIMIENTO` a `9.VENTA`. No hay un registro propio de «palet cerrado a cero».
- `SALIDA PARCIAL` no existe todavía en el código. Si se escribe con ese nombre sin adaptar antes las apps, **no se descontaría nada**.

**Falta por decidir**
- [ ] ¿Se usa la `VENTA PARCIAL` que ya existe o se crea `SALIDA PARCIAL`? Propuesta: usar la que existe y añadirle el pedido, para no tener dos nombres para lo mismo.
- [ ] Cómo se apunta el cierre: registro propio o movimiento a Venta; automático al llegar a cero o confirmado por el operario.
- [ ] Qué hacer si la app dice que quedan piezas y el palet está vacío, o al revés.
- [ ] Cajas: cuántas piezas lleva cada formato. Los palets de cuñas se cuentan en bandejas, no en piezas.
- [ ] Qué datos del pedido se guardan en la salida (número, línea, caja, peso).
- [ ] Cómo evitar el doble descuento si alguien apunta también la venta a mano en TraceQueso.
- [ ] Cómo se corrige o anula una salida si el pedido cambia.
- [ ] Qué hace la báscula sin internet: guardar y enviar después, sin repetir registros.
- [ ] Quesos antiguos sin QR: solo por lote, nunca inventando un código de palet.

## 2. Expediciones → oficina: cómo va cada pedido

**Para qué:** ver desde el escritorio cómo va cada pedido sin bajar a preguntar.

**Qué se ve de cada pedido**
- Bultos hechos del total.
- Palets hechos y el peso de cada uno.

- **Escribe:** Expediciones.
- **Lee:** la oficina, solo para consultar.
- **Dónde se guarda:** por decidir. Falta saber dónde guarda hoy Expediciones sus pedidos.

**Lo que ya existe**
- El Apps Script puede mandar un correo cuando se completa un pedido de expediciones (`AVISO_PEDIDO`), con el pedido y el cliente. No guarda nada ni dice cómo va el pedido.
- La oficina enlaza con Pedidos de tienda y Autoventa, pero no con Expediciones.

**Falta por decidir**
- [ ] Dónde se guarda la marcha del pedido: hoja de Google o servidor local.
- [ ] Qué manda Expediciones y cuándo: con cada bulto, con cada palet o cada pocos minutos.
- [ ] De dónde sale el total de bultos del pedido.
- [ ] Qué es un «palet hecho»: el de expedición puede mezclar lotes y no es el palet de curación. Necesita su propio número para no confundirlos.
- [ ] Peso bruto o neto.
- [ ] Quién lo ve en la oficina y en qué bloque va (Comercial o Administración).

## 3. Servidor local (Servidor-i7), fase 1: copia para leer rápido

**Para qué:** que el escritorio no dependa de internet para consultar.

**Cómo funciona**
1. Todas las apps siguen escribiendo en la nube, igual que ahora.
2. Un programa en el Servidor-i7 trae cada poco los datos de Google y guarda una copia.
3. La oficina lee de esa copia por la red de la fábrica.

- **Escribe:** las apps, en Google. En la copia solo escribe el programa del servidor.
- **Lee:** la oficina. Los móviles siguen como están.
- **Dónde se guarda:** el original, en Google; la copia, en el Servidor-i7. Si no coinciden, manda Google.

**Lo que ya existe**
- El Apps Script ya sabe dar todo el histórico (`tipo=completo`) y solo lo cambiado desde la última vez (`tipo=cambios`). La copia puede usar lo mismo.
- La oficina ya guarda una copia en cada ordenador y la pone al día cada 5 minutos. El servidor daría una sola copia común.

**Falta por decidir**
- [ ] **Pesadas de las básculas.** El plan del 06/12/2026 decía que irían directas a la base local ya en la fase 1. Aquí la fase 1 es solo copia y se escribe en la nube. Hay que elegir, porque afecta a los enlaces 1 y 2.
- [ ] Qué base de datos se instala y quién la mantiene (hablar con el técnico).
- [ ] Cada cuánto se actualiza y cómo se avisa en pantalla si la copia está atrasada.
- [ ] Cómo ve uno al momento lo que acaba de guardar, si la copia aún no lo ha traído.
- [ ] Qué hace la oficina si el servidor no responde: propuesta, leer de Google como ahora.
- [ ] Cómo se abre la oficina desde la red local: hoy está en GitHub Pages (https) y el navegador puede impedirle leer de un servidor interno sin certificado.
- [ ] Qué datos se copian primero. Propuesta: REGISTRO TOTAL.
- [ ] Quién puede entrar a la copia.

## Orden propuesto

1. Decidir el nombre de la salida y cómo se cierra un palet (enlace 1).
2. Decidir dónde van las pesadas y la marcha de los pedidos (enlaces 2 y 3).
3. Hacer el enlace 1 y probarlo con un usuario de pruebas antes de abrirlo a todos.

## Otros enlaces que ya funcionan, por detallar aquí

Recogida de leche → analíticas de la oficina, pedidos de tienda y autoventa, SCADA → partes de fabricación, y ficheros para el programa de gestión.
