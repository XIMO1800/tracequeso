# Mapa de enlaces entre las apps de la fábrica

Primera versión: 25/12/2026. Al día con TraceQueso v737, oficina v206 y API 52.

Dice qué app escribe cada dato, cuál lo lee, dónde se guarda y qué falta por decidir. Quien toque un enlace lee esto antes de empezar y lo actualiza al terminar.

**El enlace 3 está pensado, no hecho. Del 2 están hechas la pantalla de la oficina y la copia al servidor (26/12/2026); falta la báscula.** Del enlace 1 ya está hecha la parte de TraceQueso (25/12/2026); falta conectar la báscula. Lo que ya existe en el código se indica aparte. El código de Expediciones (`expediciones.py`) no está en GitHub: está en el proyecto Expediciones de Claude y en las básculas (`C:\pedidos`). Lo que se dice aquí de esa app lo ha contestado el proyecto Expediciones el 25/12/2026, mirando trozos del código (v151 a v163), no el fichero completo. Lo marcado con **(sin confirmar)** no lo han podido ver en el código.

## Resumen

| Enlace | Escribe | Lee | Dónde se guarda | Estado |
|---|---|---|---|---|
| 1. Salidas de palet | Expediciones (báscula) | TraceQueso móvil y oficina | Hoja REGISTRO TOTAL | TraceQueso listo; falta la báscula |
| 2. Marcha de los pedidos | Expediciones (báscula) | Oficina | Carpeta del Servidor-i7 | Oficina y copia listas; falta instalar la v174 en las básculas |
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
- En las básculas **no hay lector de códigos**. Cómo leer el QR del tarjetón se decide en el proyecto Expediciones.

**Lo que ya existe**
- TraceQueso ya tiene la sección **`VENTA PARCIAL`**: apunta las piezas que salen, las resta y deja el palet en su sala. El móvil y la oficina ya la entienden.
- Cuando sale el palet entero se guarda un `MOVIMIENTO` a `9.VENTA`.

**Cómo está hoy Expediciones**
- **No se escanea nada.** El lote y el lote agrupado se teclean, y no se guarda de qué palet de curación sale cada caja.
- Cada pesada es una caja: número, kilos, lote, lote agrupado, consumo, producción y marcas de corte. El producto sale de la línea del pedido.
- Las piezas por caja no se guardan: se calculan dividiendo piezas entre cajas del pedido. Si la división no es exacta, no vale para descontar.
- Una caja se puede borrar y volver a pesar con el mismo número **(sin confirmar)**. No consta rastro de esos cambios.

**Hecho en TraceQueso el 25/12/2026** (probado con datos de ejemplo; falta probarlo en un móvil de verdad)
1. **La cuenta** (móvil v730, oficina v201): lo que queda es siempre lo del código del palet menos lo que ha salido (ventas parciales y piezas pasadas a cuñas). Antes, al cambiar de sala un palet empezado volvía a salir entero.
2. **El pedido** (móvil v731, oficina v202, API 51): columna `PEDIDO` en REGISTRO TOTAL. El móvil lo pregunta al hacer una venta parcial y en la última salida de un palet empezado; se puede dejar en blanco. Sale en el historial del palet, la trazabilidad y los registros, y se puede corregir.
3. **El cierre automático** (API 52, `gas/CierrePalet.gs`): al llegar a cero, el servidor apunta un `MOVIMIENTO` a `9.VENTA` con `ID` `CIERRE-…`, la fecha de la última salida, sin piezas y con la nota «CIERRE A CERO (automático)». El hueco de la cámara queda libre. Si se borra o corrige una salida y vuelven a quedar piezas, el cierre se quita y el palet vuelve a su hueco si sigue libre.
   - Si salen más piezas de las que dice el código, se cierra igual y la nota dice cuántas de más.
   - Si el palet se movió después de la última salida (una venta que llegó tarde), el cierre lleva la fecha de ese movimiento.
   - Los palets que ya estaban a cero de antes no se cierran solos: solo se revisan al apuntar, corregir o borrar una salida.

**Falta**

4. **Conectar Expediciones**: al empezar cada palet se lee el tarjetón, y la báscula manda una `VENTA PARCIAL` por pedido, línea, palet de curación y día. Lo lleva el proyecto Expediciones.
5. **Probar** con palets y usuario de prueba antes de abrir la báscula a todos.

**Qué tiene que mandar la báscula**

Es el formato de hoy, con `PEDIDO` incluido. No mandar datos reales hasta haberlo probado con Joaquín.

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
| `PEDIDO` | Número de pedido, como texto |

- **Identificarse (API 68):** cada envío de la báscula lleva su propia clave en `_BASCULA`, la misma con la que pide los nombres (`clave` en `BASCULA`). Con ella solo puede apuntar, corregir y borrar ventas parciales, sueltas o en `LOTE`, y mandar el correo de pedido terminado (`AVISO_PEDIDO`, desde la API 69). De momento sin clave también entra; cuando se exija, contestará `{"ok":false,"puerta":1,"motivo":"identificar"}` y el envío debe quedarse en la cola. Detalle en `gas/Puerta.gs`.
- **Repetidos:** si llega un `ID` que ya está en la hoja, no se apunta otra vez y contesta `ok:true, duplicado:true`. La báscula lo da por enviado.
- **Varias a la vez:** acción `_SHEET:'LOTE'` con la lista en `registros`, 50 como mucho. Contesta una a una; solo se quitan de la cola las que vuelven con `ok:true`.
- **Corregir:** mismo `ID` con `_UPDATE:true` y los campos que cambian.
- **Anular:** mismo `ID` con `_DELETE:true`. Con `_QUIEN` queda apuntado quién lo hizo, y la hoja CAMBIOS guarda cómo estaba el registro antes. Si se repite el borrado contesta `ok:false`, porque ya no está.
- **Cantidades negativas: no usarlas.** Nada las rechaza y la resta saldría, pero las pantallas no están pensadas para ellas (saldría «-10 pzas») y complicarían el cierre a cero.
- **El cierre no lo manda la báscula:** lo apunta el servidor al llegar a cero.
- **Validación:** el Apps Script no comprueba que el palet exista ni que le queden piezas. La báscula solo debe mandar códigos escaneados.

**El QR del tarjetón** ya existe y lleva el código completo del palet en texto, por ejemplo `126175111264*BAJO EN SAL`:
- Cifras del palet. Algunas llevan un **espacio en la séptima posición**, que hay que conservar.
- `*` y la variedad. Puede ir vacía.
- `!` y el lote corto, en los D.O., por ejemplo `326361123108*!26160`. A veces hay un espacio antes de `!`; es el mismo palet.
- La primera cifra es el tipo de queso. El lote son las 6 primeras cifras en los D.O. (empiezan por 3 o 4) y las 7 primeras en el resto. En un código sin espacio, la novena cifra es el formato y las tres siguientes, las piezas; con espacio cambia de sitio (función `parsearId` de `index.html`).


**Falta por decidir**
- [ ] Qué hacer si la app dice que quedan piezas y el palet está vacío, o al revés. Si salen de más ya queda anotado en el cierre. Para el palet vacío con piezas en la app, propuesta: un botón «cerrar con resto» que pida el motivo.
- [ ] Piezas de cada caja: hoy no se guardan. Hay que saberlas de verdad para descontar bien. Los palets de cuñas se cuentan en bandejas.
- [ ] Terminar la lectura del QR con el móvil (ver «QR para la báscula», aquí debajo): Expediciones ya ha publicado su llamada (25/12/2026); falta probarla con el móvil y la báscula real.
- [ ] Qué hacer si el palet se acaba a mitad de una caja. Propuesta: escanear el siguiente y apuntar dos salidas, una por palet.
- [ ] Qué más se guarda además del número de pedido. Expediciones propone línea, cajas y kilos.
- [ ] Cómo evitar el doble descuento si alguien apunta también la venta a mano en TraceQueso.
- [ ] Correcciones: Expediciones propone apuntar un movimiento contrario; desde TraceQueso se propone corregir o borrar por `ID`, que ya deja rastro en CAMBIOS.
- [ ] Un pedido anulado: hoy, si desaparece del fichero de pedidos, sus pesadas se archivan como si se hubiera servido.
- [ ] Quesos antiguos sin QR: solo por lote, nunca inventando un código de palet.

### QR para la báscula (móvil v733, en pruebas)

Pedido por Joaquín el 25/12/2026. Solo le sale a él en el menú (función `basculaPermitido` de `index.html`). **No apunta nada en TraceQueso**: ni registros ni ventas.

1. En la báscula se pulsa LEER PALET (QR), que espera unos 90 segundos.
2. En el móvil se escanea el tarjetón y el código se manda, tal cual, al buzón de Expediciones (un Apps Script aparte).
3. La báscula lo recoge del buzón.

- **Envío:** POST con el JSON como texto: `{"accion":"qr","clave","mesa","codigo","id"}`. Al volver a enviar se repite el `id`.
- **Respuesta:** `{"ok":true,"estado":"recibido"}` o `{"ok":false,"estado":"no_espera" | "clave" | "error","mensaje"}`. «Recibido» quiere decir que está en el buzón y que la báscula esperaba, no que ya lo haya recogido.
- **Mesa:** "1" es la báscula más nueva y "2" la antigua; las mismas que `b1` y `b2` en los ficheros de pedidos. **En pantalla no se enseña el número**: se llaman NUEVA y ANTIGUA, porque para Joaquín la 1 es la antigua (26/12/2026). Desde la v735 el móvil tiene un botón por báscula y se elige en cada palet; la mesa del enlace no se usa. Es obligatoria, igual que el `id`.
- **La espera va separada por mesa** (dicho por Expediciones, 26/12/2026): si la mesa elegida no espera, contesta `no_espera` y la otra no recoge nada. Si esperan las dos y se pulsa el botón equivocado, entra en la otra. Para mandar el mismo palet a la otra báscula hace falta un `id` nuevo (se escanea otra vez).
- **La dirección y la clave no van en este repositorio, que es público.** Joaquín pega el enlace de conexión (`…/exec?clave=…&mesa=…`) una vez y se queda en su móvil (`tq_bascula`).
- **Sin red no se guarda para después:** un código que llegase tarde podría entrar en otro palet.

## 2. Expediciones → oficina: cómo va cada pedido

**Para qué:** ver desde el escritorio cómo va cada pedido sin bajar a preguntar.

**Qué se ve de cada pedido**
- Bultos hechos del total.
- Palets hechos y el peso de cada uno.

- **Escribe:** Expediciones.
- **Lee:** la oficina, solo para consultar.
- **Dónde se guarda:** en una carpeta del Servidor-i7. El ordenador del despacho de Joaquín copia ahí lo que deja cada báscula (decidido por Joaquín, 26/12/2026). No pasa por la nube: lleva nombres de clientes. Las ventas parciales del enlace 1 siguen yendo a la nube.
- **Formato de los ficheros y lo pendiente:** `claude/EXPEDICIONES-FORMATO.md`.
- **Pantalla:** oficina, Comercial → Expediciones (en Administración hasta la v207). La ve cualquiera que entre en la oficina (desde la v211; decidido por Joaquín, 26/12/2026).

**Lo que ya existe**
- **Pedidos:** `C:\pedidos\entradapedidos\pedidos_pendientes.csv`, que viene del programa de gestión, con las cajas y piezas de cada línea.
- **Pesadas en curso:** `_pesadas.json`, en cada báscula. Si un pedido se reparte entre las dos, hay que sumar los dos ficheros.
- **Bultos:** hechos = cajas pesadas; total = cajas de la línea del pedido.
- **Palets hechos y su peso:** no se guardan aparte. Se sacan sumando las cajas hasta cada marca de fin de palet. Es peso neto **(sin confirmar)**; no consta que se guarde el bruto.
- Al completar un pedido entero sale por la red un fichero `export-*.csv` del día. No sirve para ver cómo va un pedido a medias.
- El «palet» de Expediciones es el de expedición, no el de curación. Son números distintos.
- El Apps Script puede mandar un correo cuando se completa un pedido de expediciones (`AVISO_PEDIDO`), con el pedido y el cliente. No guarda nada ni dice cómo va el pedido.
- La oficina tiene desde la v204 la pantalla de Expediciones, que lee la carpeta del servidor. La copia al servidor funciona desde el 26/12/2026; aún no hay pedidos reales que leer.

**Falta por decidir**
- [ ] Si hace falta el peso bruto además del neto.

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

1. Hecho: la parte de TraceQueso del enlace 1.
2. Que Expediciones escanee el tarjetón al empezar cada palet y guarde palet, piezas, fecha e identificador en cada salida. Sin eso, el enlace 1 no puede funcionar.
3. Hacer el enlace 1 y probarlo con un usuario de pruebas antes de abrirlo a todos.

## Otros enlaces que ya funcionan, por detallar aquí

Recogida de leche → analíticas de la oficina, pedidos de tienda y autoventa, SCADA → partes de fabricación, y ficheros para el programa de gestión.

## Foto de la caja: móvil → Drive → oficina (28/12/2026, en pruebas)

El móvil de Joaquín manda la foto a una carpeta privada del Drive por la API, con clave propia, y la oficina la enseña al abrir el pedido. La báscula no interviene. Detalle en `EXPEDICIONES-FORMATO.md`.
