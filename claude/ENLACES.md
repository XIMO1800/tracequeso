# Mapa de enlaces entre las apps de la fábrica

Primera versión: 25/12/2026. Mirado sobre TraceQueso v729, oficina v200 y API 50.

Dice qué app escribe cada dato, cuál lo lee, dónde se guarda y qué falta por decidir. Quien toque un enlace lee esto antes de empezar y lo actualiza al terminar.

**Los tres enlaces están pensados, no hechos** (del 1 están en preparación los puntos 1, 2 y 3 del plan). Lo que ya existe en el código se indica aparte. El código de Expediciones (`expediciones.py`) no está en GitHub: está en el proyecto Expediciones de Claude y en las básculas (`C:\pedidos`). Lo que se dice aquí de esa app lo ha contestado el proyecto Expediciones el 25/12/2026, mirando trozos del código (v151 a v163), no el fichero completo. Lo marcado con **(sin confirmar)** no lo han podido ver en el código.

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
- **Hay que hacerla nueva:** hoy no consta ninguna cola hacia la nube, y las pesadas no llevan identificador, ni fecha ni hora propias.
- La cola se guarda en el disco de cada báscula y nunca para el pesaje.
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
- Visto bueno a los puntos 1, 2 y 3 del plan. El 4 se habla en el proyecto Expediciones.
- En las básculas **no hay lector de códigos**. Cómo leer el QR del tarjetón se decide en el proyecto Expediciones.

**Lo que ya existe**
- TraceQueso ya tiene la sección **`VENTA PARCIAL`**: apunta las piezas que salen, las resta y deja el palet en su sala. El móvil y la oficina ya la entienden.
- Cuando sale el palet entero se guarda un `MOVIMIENTO` a `9.VENTA`. No hay un registro propio de «palet cerrado a cero».

**Cómo está hoy Expediciones**
- **No se escanea nada.** El lote y el lote agrupado se teclean, y no se guarda de qué palet de curación sale cada caja.
- Cada pesada es una caja: número, kilos, lote, lote agrupado, consumo, producción y marcas de corte. El producto sale de la línea del pedido.
- Las piezas por caja no se guardan: se calculan dividiendo piezas entre cajas del pedido. Si la división no es exacta, no vale para descontar.
- Una caja se puede borrar y volver a pesar con el mismo número **(sin confirmar)**. No consta rastro de esos cambios.

**¿Cumple hoy la `VENTA PARCIAL`?** Mirado en el código y probado con un palet de ejemplo de 108 piezas (móvil v729, oficina v200):

| Condición | Hoy |
|---|---|
| Varias ventas parciales en días distintos, cada una con su fecha | Sí |
| Cada una con su pedido | No: no hay columna para el pedido |
| Cierre solo al llegar a cero | No: con 40 + 30 + 38 el palet sigue en su cámara; el móvil dice 0 piezas y el plano de ubicaciones de la oficina vuelve a decir 108 |
| La cuenta aguanta entre un día y otro | No siempre: si después de sacar piezas el palet se cambia de sala, vuelve a salir con 108 en vez de 38 |

**Plan (puntos 1, 2 y 3 aprobados, en preparación)**
1. **Arreglar la cuenta** en móvil y oficina: lo que queda es siempre lo del tarjetón menos lo que ha salido (ventas parciales y piezas pasadas a cuñas).
2. **Añadir el pedido**: columna `PEDIDO` en REGISTRO TOTAL y en la lista `COLS` del Apps Script (si no está en `COLS`, no llega a las apps). Se enseña en el historial del palet y en la trazabilidad.
3. **Cierre automático en el Apps Script**, para que valga igual venga la salida de la báscula o del móvil. Al llegar a cero añade un `MOVIMIENTO` a `9.VENTA` con la fecha de la última salida, sin piezas (para no contarlas dos veces) y marcado como «cierre a cero». Las apps ya entienden ese movimiento y el hueco de la cámara queda libre. Si se borra o corrige una salida, el cierre se deshace.
4. **Conectar Expediciones**: al empezar cada palet se escanea el tarjetón, y la báscula manda una `VENTA PARCIAL` por pedido, línea, palet de curación y día. Ver abajo «Qué tiene que mandar la báscula».
5. **Probar** con palets y usuario de prueba antes de abrirlo a todos.

**Qué tiene que mandar la báscula**

Es el formato de hoy. `PEDIDO` se añade con el punto 2 del plan; hasta entonces no hay que mandar nada.

| Campo | Contenido |
|---|---|
| `ID` | Identificador propio de la salida, creado y guardado en la báscula antes de enviar. Sin repetir nunca |
| `ID_DISPOSITIVO` | Qué báscula lo manda |
| `SECCIÓN` | `VENTA PARCIAL` |
| `OPERARIO` | Quién prepara |
| `FECHA` | Cuándo salió, hora de España: `25/12/2026, 9:05:00` |
| `ID PALET` | El texto completo del QR, tal cual |
| `LOTE QUESO`, `TIPO DE QUESO`, `VARIEDAD`, `FORMATO/PESO` | Los que dice el código del palet |
| `Nº DE PIEZAS` | Las piezas que salen (en palets de cuñas, bandejas) |
| `SALA ORIGEN` y `SALA DESTINO` | Las dos iguales: la sala donde está el palet. Si no se sabe, vacías |
| `PEDIDO` | Número de pedido (columna nueva) |

- **Repetidos:** si llega un `ID` que ya está en la hoja, no se apunta otra vez y contesta `ok:true, duplicado:true`. La báscula lo da por enviado.
- **Varias a la vez:** acción `_SHEET:'LOTE'` con la lista en `registros`, 50 como mucho. Contesta una a una; solo se quitan de la cola las que vuelven con `ok:true`.
- **Corregir:** mismo `ID` con `_UPDATE:true` y los campos que cambian.
- **Anular:** mismo `ID` con `_DELETE:true`. Con `_QUIEN` queda apuntado quién lo hizo, y la hoja CAMBIOS guarda cómo estaba el registro antes. Si se repite el borrado contesta `ok:false`, porque ya no está.
- **Cantidades negativas: no usarlas.** Nada las rechaza y la resta saldría, pero las pantallas no están pensadas para ellas (saldría «-10 pzas») y complicarían el cierre a cero.
- **Validación:** el Apps Script no comprueba que el palet exista ni que le queden piezas. La báscula solo debe mandar códigos escaneados.

**El QR del tarjetón** ya existe y lleva el código completo del palet en texto, por ejemplo `126175111264*BAJO EN SAL`:
- Cifras del palet. Algunas llevan un **espacio en la séptima posición**, que hay que conservar.
- `*` y la variedad. Puede ir vacía.
- `!` y el lote corto, en los D.O., por ejemplo `326361123108*!26160`. A veces hay un espacio antes de `!`; es el mismo palet.
- La primera cifra es el tipo de queso. El lote son las 6 primeras cifras en los D.O. (empiezan por 3 o 4) y las 7 primeras en el resto. En un código sin espacio, la novena cifra es el formato y las tres siguientes, las piezas; con espacio cambia de sitio (función `parsearId` de `index.html`).


**Falta por decidir**
- [ ] Qué hacer si la app dice que quedan piezas y el palet está vacío, o al revés. Propuesta: un botón «cerrar con resto» que pida el motivo; y si salen más piezas de las que quedan, apuntarlo y avisar, sin bloquear.
- [ ] Piezas de cada caja: hoy no se guardan. Hay que saberlas de verdad para descontar bien. Los palets de cuñas se cuentan en bandejas.
- [ ] Cómo leer el QR en la báscula, que hoy no tiene lector (lo lleva Expediciones).
- [ ] Qué hacer si el palet se acaba a mitad de una caja. Propuesta: escanear el siguiente y apuntar dos salidas, una por palet.
- [ ] Qué más se guarda además del número de pedido. Expediciones propone línea, cajas y kilos.
- [ ] Cómo evitar el doble descuento si alguien apunta también la venta a mano en TraceQueso.
- [ ] Correcciones: Expediciones propone apuntar un movimiento contrario; desde TraceQueso se propone corregir o borrar por `ID`, que ya deja rastro en CAMBIOS.
- [ ] Un pedido anulado: hoy, si desaparece del fichero de pedidos, sus pesadas se archivan como si se hubiera servido.
- [ ] Quesos antiguos sin QR: solo por lote, nunca inventando un código de palet.

## 2. Expediciones → oficina: cómo va cada pedido

**Para qué:** ver desde el escritorio cómo va cada pedido sin bajar a preguntar.

**Qué se ve de cada pedido**
- Bultos hechos del total.
- Palets hechos y el peso de cada uno.

- **Escribe:** Expediciones.
- **Lee:** la oficina, solo para consultar.
- **Dónde se guarda:** por decidir. Hoy cada báscula lo tiene en su propio disco.

**Lo que ya existe**
- **Pedidos:** `C:\pedidos\entradapedidos\pedidos_pendientes.csv`, que viene del programa de gestión, con las cajas y piezas de cada línea.
- **Pesadas en curso:** `_pesadas.json`, en cada báscula. Si un pedido se reparte entre las dos, hay que sumar los dos ficheros.
- **Bultos:** hechos = cajas pesadas; total = cajas de la línea del pedido.
- **Palets hechos y su peso:** no se guardan aparte. Se sacan sumando las cajas hasta cada marca de fin de palet. Es peso neto **(sin confirmar)**; no consta que se guarde el bruto.
- Al completar un pedido entero sale por la red un fichero `export-*.csv` del día. No sirve para ver cómo va un pedido a medias.
- El «palet» de Expediciones es el de expedición, no el de curación. Son números distintos.
- El Apps Script puede mandar un correo cuando se completa un pedido de expediciones (`AVISO_PEDIDO`), con el pedido y el cliente. No guarda nada ni dice cómo va el pedido.
- La oficina enlaza con Pedidos de tienda y Autoventa, pero no con Expediciones.

**Falta por decidir**
- [ ] Dónde se guarda la marcha del pedido. Propuesta: el mismo camino que las pesadas.
- [ ] Qué se manda. Propuesta de Expediciones: un resumen por pedido y línea con cajas hechas, total y kilos por palet, diciendo qué báscula es, para sumar las dos.
- [ ] Cada cuánto: con cada palet terminado o cada pocos minutos.
- [ ] Nombre de cada báscula: en agosto las dos tenían el mismo **(sin confirmar)**. Tienen que ser distintos para no mezclar sus datos.
- [ ] Si hace falta el peso bruto además del neto.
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

1. Puntos 1, 2 y 3 del plan del enlace 1 (TraceQueso).
2. Que Expediciones escanee el tarjetón al empezar cada palet y guarde palet, piezas, fecha e identificador en cada salida. Sin eso, el enlace 1 no puede funcionar.
3. Hacer el enlace 1 y probarlo con un usuario de pruebas antes de abrirlo a todos.

## Otros enlaces que ya funcionan, por detallar aquí

Recogida de leche → analíticas de la oficina, pedidos de tienda y autoventa, SCADA → partes de fabricación, y ficheros para el programa de gestión.
