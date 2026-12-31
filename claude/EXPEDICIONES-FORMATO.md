# Expediciones: ficheros que lee la oficina

Formato 1, 26/12/2026. Aprobado por Joaquín el apartado y el camino; **probado solo con pedidos inventados**. Lo escribe la báscula y lo lee `oficina.html` (v206, funciones `ex…`). Si cambia algo que ya existe, sube `formato` y se avisa antes: la oficina rechaza los formatos que no conoce.

Estos ficheros llevan nombres de clientes: **nunca van a este repositorio ni a internet**.

## Camino

1. Cada báscula escribe en su disco. La antigua deja además copia en la nueva, así que todo queda junto en `para_oficina`, dentro de la carpeta compartida `pedidos` de la báscula nueva.
2. El ordenador del despacho de Joaquín copia lo nuevo o cambiado, cada pocos minutos, a una carpeta del Servidor-i7. Solo los `.json`, y nunca borra en el servidor lo que falte en la báscula. Esta copia la prepara TraceQueso.
3. La oficina lee esa carpeta desde Chrome o Edge. Los pedidos no los toca; solo escribe en `revisados` (v217).

Si en la fábrica se comprueba que las básculas pueden escribir directamente en el servidor, sobra el paso 2 y no cambia nada más.

## Carpeta

```
para_oficina\
  pendientes-b1.json
  2026-12\
    pedido-90012-b1.json
    pedido-90012-b2.json
```

- La subcarpeta es el **mes en que se empezó** el pedido (`AAAA-MM` de `inicio`) y ya no cambia, aunque se termine en otro mes.
- `b1` y `b2` salen de la configuración de cada báscula, no del nombre de Windows. **`b1` es la báscula nueva y `b2`, la antigua.** En pantalla, en el packing list y en la descarga se escribe siempre «Báscula nueva» o «Báscula antigua», sin número (Joaquín, 26/12/2026).
- Un fichero por pedido y báscula, siempre **entero**: cada cambio reescribe el mismo.
- Se escribe con otro nombre (por ejemplo, terminado en `.tmp`) y se renombra al final.
- UTF-8. Los códigos, números de pedido, líneas y lotes van como **texto**, con sus ceros. Los kilos y las cajas, como número. Fechas con hora: `2026-12-26T13:42:00+01:00`. Fechas sin hora: `2026-12-26`.
- La fecha del fichero es la de cuando se escribió; al copiarlo entre básculas se conserva.
- No se borran al desaparecer el pedido de gestión: son el histórico.

## `pedido-<número>-b<báscula>.json`

```json
{
  "formato": 1, "bascula": 1, "revision": 4, "escrito": "2026-12-26T13:42:00+01:00",
  "pedido": {
    "numero": "90012", "cliente": "00012", "nombre": "Cliente de ejemplo",
    "referencia": "", "observaciones": "",
    "estado": "preparando", "en_gestion": true, "inicio": "2026-12-26T12:05:00+01:00", "fin": null
  },
  "lineas": [
    { "linea": "1", "articulo": "0100", "descripcion": "Oveja curado 3 kg", "cajas": 24, "piezas": 48, "terminada": true }
  ],
  "palets": [ { "palet": 1, "cerrado": true, "cierre": "2026-12-26T12:50:00+01:00" } ],
  "cajas": [
    { "id": "b1-000123", "linea": "1", "palet": 1, "kilos": 6.18, "kilos_etiqueta": null, "piezas": null,
      "lote": "1261751", "lote_agrupado": "", "envasado": "2026-12-26", "consumo": "2027-12-26",
      "hora": "2026-12-26T12:07:00+01:00", "palets_curacion": [] }
  ]
}
```

| Campo | Regla |
|---|---|
| `inicio` | Hora de la primera caja, guardada una sola vez. Un pedido sin ninguna hora no se manda |
| `estado` | `preparando` o `terminado`. `terminado`, solo cuando están todas las líneas, contando las dos básculas. Si una báscula se entera tarde, reescribe su fichero al enterarse. La oficina entiende también `anulado`, pero hoy la báscula no lo puede saber |
| `fin` | Cuándo se terminó. Vuelve a `null` si se reabre |
| `en_gestion` | Opcional. `false` cuando el pedido ya no está en los pendientes de gestión; entonces se reescribe el fichero. No ponerlo a `false` si la lectura de gestión sale vacía o cortada |
| `lineas` | **Todas** las del pedido en gestión, con las cajas pedidas en total, aunque esa báscula no haya pesado ninguna. Las de granel que gestión manda con 0 cajas van con 0 |
| `linea` | La línea de gestión, no un número de orden |
| `cajas` | Solo las pesadas en esa báscula. Una caja borrada desaparece de la lista |
| `palet` | Número único dentro del pedido en esa báscula, no uno por línea |
| `cerrado` | El último palet, si no se cierra a mano, se da por cerrado al terminar el **pedido**. No al terminar la línea si el mismo palet puede llevar varias líneas |
| `cierre` | Opcional |
| `id` de caja | No cambia ni se repite nunca. Corregir el lote lo conserva; volver a pesar crea otro |
| `piezas` de caja | `null` si no se saben de verdad. No poner un cálculo |
| `kilos` | Peso real neto, siempre |
| `kilos_etiqueta` | Opcional. El peso fijo impreso en la caja, en los clientes de peso fijo. Si no, `null` |
| `hora` | Cuándo se pesó. `null` si no se sabe: cuenta en el pedido, pero no en lo pesado hoy |
| `envasado` | El día en que se pesó la caja. Puede no coincidir con el fichero de gestión, que lleva el día en que se terminó el pedido |
| `palets_curacion` | Opcional. Lista de `{ "codigo": texto completo del QR, "piezas": n }`; una caja puede llevar piezas de dos palets. La oficina todavía no lo usa |

**`avisos`** (propuesto por Expediciones el 27/12/2026; opcional, en la raíz, junto a `cajas`; la oficina lo lee desde la v216, probado solo con datos inventados): los avisos que el operario vio y con los que siguió adelante.

```json
"avisos": [ { "hora": "2026-12-28T09:14:05+01:00", "linea": "1", "caja_id": "b1-000123", "tipo": "peso", "como": "pesado",
  "lote": "1261751", "texto": "PESO: 3,100 kg, lo normal es de 5,518 a 6,882", "palet_curacion": "" } ]
```

- `tipo`: `queso`, `formato`, `curacion`, `variedad`, `peso` o `vendido`. `como`: `qr`, `tecleado` o `pesado`.
- `caja_id`: el `id` de la caja en los avisos de peso; `null` en los de lote o palet. Si esa caja ya no está en `cajas`, la oficina no enseña el aviso.
- `operario`: opcional, quien pulsó seguir (ver abajo).
- La `hora`, la `linea`, el `caja_id`, el `tipo` y el `texto` de un aviso ya escrito no deben cambiar al reescribir el fichero: la oficina lo tomaría por uno nuevo y volvería a pedir la revisión. Añadir o cambiar `operario`, `lote` o `como` no afecta.
- **`tipo: "foto"`** (báscula v199, propuesto por Expediciones el 29/12/2026; la oficina lo lee desde la v267): alguien pulsó ENTERADO en la banda roja de una foto que no coincide. Lleva además `foto` (`FOTO-<id>`, el id del nombre del fichero de la foto) y `hora_foto`; `hora` es cuándo se pulsó. `caja_id` va a `null` y hay uno por foto. No es un aviso saltado: sale en el recuadro rojo de su foto («Visto en la báscula a las…») y no marca «Por revisar» por su cuenta. Si no llega, la oficina no dice que no lo vieran.
- **`tipo: "vendido"`** (forma definitiva según Expediciones, 31/12/2026; aún sin poner en las básculas): se leyó un palet que ya no tiene quesos y el operario pulsó SEGUIR CON ESTE PALET. Si coge otro, no se escribe. `caja_id` va a `null`, `como` es siempre `qr` (al teclear el lote no sale) y `palet_curacion` lleva el código completo. Ejemplo de `texto`, inventado: «PALET YA VENDIDO, NO QUEDAN QUESOS: 126000000001*EJEMPLO  ·  salió 31/12/2026 12:58  ·  NOMBRE 1  ·  sin pedido apuntado» (o «pedido 90014»). En lugar de VENDIDO puede poner DESDOBLADO, SELECCIONADO o HECHO CUÑAS, con el mismo `tipo`. No lleva las piezas que quedan. La oficina (v267, probado con datos inventados) lo enseña como los demás y pide revisión; `palet_curacion` no se enseña aparte, por eso el código va en el texto.
- Lista vacía: no siguió adelante con ninguno. Sin el campo: no se sabe, y así se dice en la ficha.

**`operario`** (propuesto por Expediciones el 27/12/2026; opcional, texto; la oficina lo lee desde la v218, probado solo con nombres inventados): en cada caja, quien estaba puesto al pesarla; en cada aviso, quien siguió adelante, que puede ser otro.

- Vacío: no se eligió nombre. Sin el campo: versión anterior de la báscula.
- El pedido no lleva un nombre único. La ficha lo saca de las cajas: «Preparado por: NOMBRE 1, 120 cajas; NOMBRE 2, 30 cajas».
- Se elige sin clave: es orientativo. Escribir a cada persona siempre igual, para que no salga dos veces (las mayúsculas no importan; las tildes, sí).
- No sale en el packing list. **Los nombres reales no van a este repositorio.**

**Obligatorios** (sin ellos la oficina no lee el fichero): `formato`, `bascula`, `pedido.numero`, `pedido.inicio`, `lineas` y `cajas`.

**Cuándo escribir:** al cerrar un palet, al terminar una línea, al terminar, corregir o anular el pedido y, si hay cambios, como mucho cada cinco minutos. Se empieza con los pedidos iniciados después de instalarlo.

## Pedidos anteriores: `pedido-<número>-b<báscula>h.json`

Mismo formato 1 y misma carpeta de mes (`AAAA-MM` de `inicio`), con una `h` detrás de la báscula. Son pedidos hechos antes de que la báscula escribiera para la oficina, pasados después con un programa aparte. La oficina los lee desde la v207:

- `bascula` puede ser `1` o `1h`; en pantalla sale «Báscula nueva» o «Báscula antigua» igual.
- De la misma báscula nunca se suma un fichero `h` con otro del mismo pedido: vale el normal y, si los dos son `h`, el escrito más tarde. Los de básculas distintas sí se suman.
- El estado, el cliente y las observaciones los pone el normal, aunque el `h` se haya escrito después.
- `cajas` a 0 significa «no se sabe lo pedido»: sale solo lo hecho, sin «granel» ni «no cuadra». Si otro fichero del pedido lo sabe, vale ese.
- Sin `hora`, `envasado` o `consumo` (`null`) no pasa nada. No cuentan en lo pesado hoy.
- La fecha que se ve es `fin` y, si falta, `inicio`; nunca `escrito`. Se avisa de que pueden ser aproximadas.
- Todos los `h` deben llevar `inicio`, aunque sea aproximado: sin él no se leen. Las líneas pesadas tienen que estar en `lineas`.

## `pendientes-b<báscula>.json`

Todos los pedidos pendientes de gestión. Se reescribe entero cuando cambia el fichero de gestión, y no se escribe si esa lectura sale vacía o cortada. La oficina usa el que se haya escrito más tarde y no repite los que ya se han empezado. En la pestaña «Pedidos pendientes» se dice de cuándo es esa lista (v258): un pedido preparado sin la aplicación sigue saliendo hasta que gestión lo quita.

```json
{ "formato": 1, "bascula": 1, "escrito": "2026-12-26T13:42:00+01:00",
  "pedidos": [ { "numero": "90014", "cliente": "00014", "nombre": "Cliente de ejemplo", "referencia": "", "observaciones": "",
    "lineas": [ { "linea": "1", "articulo": "0100", "descripcion": "Oveja curado 3 kg", "cajas": 36, "piezas": 72 } ] } ] }
```

## Cómo lo trata la oficina

- Suma las dos básculas. El palet 1 de una y el 1 de la otra son palets distintos.
- Si los dos ficheros dicen estados distintos, vale el escrito más tarde.
- El mismo número más de 60 días después se toma como otro pedido.
- Un fichero cortado o mal formado se avisa en pantalla y se queda lo anterior.
- «No cuadra»: un pedido terminado cuyos bultos no son los pedidos o, en cualquier momento, una línea con más bultos de los pedidos. Si esa línea tiene cajas de las dos básculas, avisa de que puede estar pesada dos veces.
- Las líneas con 0 cajas pedidas no dan ese aviso: sus bultos se cuentan aparte, como granel. Una línea con cajas que no está en `lineas` sí lo da.
- **Pedido empezado que se queda sin cajas** (v259, pedido por Joaquín, 28/12/2026): `preparando` con `cajas` vacío en las dos básculas sale como pendiente. Si además `en_gestion` es `false`, no sale.
- **Pedido a medias que desaparece de gestión** (`preparando` y `en_gestion: false`): sale como «Fuera de gestión», porque no se sabe si se facturó así o se anuló. Se ve en el histórico y no entra en los totales; se avisa de cuántos hay. Un pedido terminado que desaparece de gestión sigue como terminado.
- **Pesos raros** (v216, pedido por Joaquín, 27/12/2026). Solo avisa. Los números están en `EX_RARO`:
  - Lo normal es la caja del medio (mediana) de la línea, desde 5 cajas. Una caja mal pesada no la mueve.
  - Si se saben las piezas de la caja, se permite 4 % + 10 % / raíz de las piezas (14 % con 1, 11 % con 2, 8 % con 6), la misma cuenta que propone Expediciones para la báscula. Con 20 cajas o más, si 3,5 veces la desviación robusta (1,4826 × la mediana de las distancias a la mediana) es mayor, se usa esa, hasta el 20 %.
  - Si no se saben: 6 veces la desviación robusta, nunca menos del 8 % (15 % con menos de 10 cajas) ni más del 20 %.
  - Histórico: misma referencia y mismas piezas por caja (`piezas`/`cajas` de la línea), con 30 cajas o más de 3 pedidos distintos entre los leídos (los tres últimos meses, o más si se pide otro periodo). Se usa en las líneas de menos de 10 cajas y para avisar si toda una línea se aparta. Sin histórico, con menos de 5 cajas no se mira.
  - Si todas las cajas de la línea llevan `piezas`, se compara por pieza. Si no se saben, se compara la caja entera. Sin las piezas por caja de la línea no se usa el histórico.
  - Caja con otras piezas que las demás (3,100 kg con 1 queso entre cajas de 2; ejemplo de Joaquín, 27/12/2026): sale siempre, aunque el peso por pieza sea normal. No sale si el pedido lo explica, como 47 quesos en 24 cajas de 2.
  - No hay márgenes fijos: tienen que salir de Joaquín. Solo ha dado, como ejemplo, 0,85 a 1,05 kg por pieza en el mini de aceite.
- **Por revisar** (v217, aprobado por Joaquín, 27/12/2026): se marca el pedido con avisos que el operario se saltó, pesos raros o una línea entera rara. REVISADO guarda quién, cuándo, una nota si se quiere y qué avisos miró; si llega otro nuevo, vuelve a «Por revisar». Se puede quitar la revisión. Los pedidos `h` y los anulados no se marcan. El botón «Por revisar» de la pestaña de hoy saca también los de otros días (entre los meses leídos).
  - Se guarda en `EXPEDICIONES\revisados\revisado-<número>.json`, `{formato, pedido, revisiones:[{u, t, v:[…], nota}]}`, sin datos del cliente. Es lo único que la oficina escribe en esa carpeta. Hace falta permiso de Windows para escribir y decir «Editar archivos» en el navegador; quien solo puede leer ve las marcas, pero no puede revisar.
- Pestañas (v257, pedido por Joaquín, 28/12/2026): Pedidos de hoy, Pedidos pendientes, Histórico, Por cliente y Por artículo. «Pedidos pendientes» lleva solo pendientes y preparándose, y al imprimir sale solo la lista. Los terminados salen en «Pedidos de hoy» hasta medianoche y siempre en «Histórico».
- Orden (v255, a prueba, 28/12/2026): en «Histórico» y en los pedidos de un cliente, los más recientes arriba. Se cambia en `exReciente`. El resto de listas de la oficina, lo más antiguo primero.
- Por cliente (v254, pedido por Joaquín, 28/12/2026): al pinchar un cliente, su lista de pedidos terminados entre esas fechas ocupa el sitio de la de clientes, con la ficha a la derecha: mismas columnas y anchos que en Histórico. Botón «Todos los clientes» para volver. Si la búsqueda deja un solo cliente, sus pedidos salen ya abiertos.
- Rueda (v253, pedido por Joaquín, 28/12/2026): en las cuatro pestañas la página no se mueve; la rueda mueve solo las filas, con la cabecera y el total siempre a la vista. La ficha se queda quieta, con su propia rueda si no cabe. Al pinchar o al llegar datos, la lista sigue por donde iba. En pantallas bajas, lo de arriba se aprieta para que quepan más filas.
- Botones de arriba (v252, pedido por Joaquín, 28/12/2026): «Actualizar» y «Descargar Excel». «Cambiar la carpeta» sale solo en el aviso de que no se puede leer. Se quitó el botón que mandaba por correo el enlace de las fotos; la acción `mandar` del servidor sigue.
- Alineación (v250, pedido por Joaquín, 28/12/2026): en las listas, hueco fijo a la izquierda para la cámara y el número de pedido a la derecha, todos en vertical. El código del artículo, a la derecha y pegado al nombre, que arranca siempre en el mismo sitio. Cabeceras «Línea» y «Artículo» en columnas separadas, cada una centrada en la suya.
- Cajas (v249, pedido por Joaquín, 28/12/2026): a pantalla completa, al pinchar una línea salen solo sus cajas; en «Pesadas» y «Lotes», solo las de esa fila. El palet con todas sus referencias, desde «Palets completos y su peso»; todo, desde «Ver todas las cajas del pedido». El número de caja es su puesto en el palet.
- Estilo (v248, Joaquín, 28/12/2026): el artículo y el cliente van a la izquierda, y todos arrancan en el mismo sitio; lo demás, centrado. Dentro de un pedido se dice «cajas»; en las listas, las tarjetas de arriba y el packing list, «bultos».
- Lotes (v244, pedido por Joaquín, 28/12/2026): una línea enseña una sola columna, «Lote», si ninguna de sus cajas lleva `lote` y `lote_agrupado` distintos (da igual que uno de los dos venga vacío). Con dos lotes sin agrupar, una fila por lote. Las dos columnas, agrupado y real, solo si alguna caja los lleva distintos. En el Excel, igual.
- Ficha del pedido (v219, pedido por Joaquín, 27/12/2026): de primeras, solo los datos del pedido y sus líneas. Al pinchar una línea salen sus lotes y luego sus pesadas, y se cierra la otra (v221). Con varias líneas, un botón enseña los palets completos. Todo va centrado bajo su cabecera. Al imprimir salen todas las líneas. Con «Pantalla completa» (v222) se lee de izquierda a derecha: las líneas del pedido (arriba, a la altura de los lotes; avisos, referencia y observaciones, debajo, v223), («Lotes» empieza por el lote agrupado y el real; «Pesadas», por el palet y sus bultos, v229) los lotes y palets de la línea, y las cajas del palet. Los lotes van en dos columnas, siempre primero el agrupado (el de la etiqueta) y luego el real; un palet con más de uno saca una fila por lote, con bultos y kilos. Las cajas se abren en una ventana encima de la lista, con la cabecera fija (v220, probada en Chrome 109, el de Windows 7). El packing list solo lleva el agrupado.
- Una caja con 0 kilos sale siempre como peso raro (pasó en un pedido real de diciembre y no se vio a tiempo).
- En la ficha, las piezas salen si alguna caja las trae.
- Con `kilos_etiqueta`, el palet y el packing list enseñan los dos pesos.
- Lo ve cualquiera que entre en la oficina (`exPermitido`, desde la v211). Lo que protege los datos es el permiso de Windows de la carpeta.

## Pendiente

- [x] Copia instalada en el ordenador de Joaquín (26/12/2026): tarea «Copia de pedidos», cada minuto (al principio, cada 5), con el programa en `C:\CopiaPedidos`. Probada con un pedido inventado, que se vio bien en la oficina. Para quitarla: borrar la tarea y esa carpeta. Solo copia, nunca borra.
- [ ] Instalar en las básculas la versión de Expediciones que escribe estos ficheros (v174, probada solo en simulación) y comprobar el primer pedido real. Los pedidos empezados antes no salen.
- [ ] Preguntar a Bernardo si los números de pedido se repiten de un año a otro.
- [ ] Avisos: que la báscula escriba `avisos` y verlos con un pedido real.
- [ ] Fotos: hecha la primera prueba (abajo). Probada por Joaquín con un pedido real ese día. Falta pasar las fotos al Servidor-i7.

## Fotos de la primera caja (en pruebas desde el 28/12/2026)

Pedido por Joaquín el 28/12/2026: al hacer la primera caja, una foto con la etiqueta de la caja, el queso con su lote y el nutricional si lleva, en lugar de la etiqueta de papel. Al principio sin inteligencia artificial, por el coste (desde el 29/12, ver «Revisión de la foto con IA»). Solo para él.

- **Móvil (v741):** en «Expediciones: QR y fotos». Joaquín no quiere escribir nada (28/12/2026): con la línea abierta en la báscula, pulsa esa báscula, el móvil enseña el pedido y la línea en grande y hace la foto. Las que quiera por línea. Sin cobertura, la foto ya hecha espera en el móvil. Va sin reducir. Escribir pedido y código o línea queda de reserva. Las de hoy, pendientes o enviadas, se pueden quitar o repetir desde el móvil (v742, API 56); al repetir, la mala se quita después de subir la nueva. También se puede elegir una de la galería (v745). La foto que aún no se ha enviado se guarda en el móvil, por si la app se cierra. En la oficina (v242), antes de quitar una se dice cuántas quedan en esa línea; «Añadir foto» (v243) sube una desde un fichero del ordenador, con quién la añadió. En el móvil (v748), tras «Sí, enviar» sale una pantalla completa: verde solo si el servidor ha contestado que tiene la foto, naranja si espera en el móvil y roja si no vale; lo que quede sin enviar se avisa arriba en el inicio. «Elegir de la galería» es solo para Joaquín (`fotopGaleria()`), aunque la pantalla se abra a más gente.
- **Cómo sabe la línea** (acordado con Expediciones; su parte, en la versión siguiente a la v182 y el buzón v3): la báscula publica sola la línea abierta en el buzón del QR, la renueva cada minuto, la borra al salir y caduca a los 3 minutos. El móvil pregunta `{"accion":"linea","clave":"…","mesa":"1","id":"FOTO-…"}` y recibe `{"ok":true,"estado":"linea","pedido":"40501","linea":"1","articulo":"445"}`, todo texto. Desde la v744 el móvil acepta además `"cliente"` y `"nombre_articulo"`, opcionales, para enseñarlos en grande (Joaquín, 28/12/2026): solo se quedan en su móvil y no se mandan con la foto. Sin línea: `"estado":"no_espera"`. La foto se queda con esa respuesta. La línea va en el nombre como `L1`, para no confundirla con el artículo 1.
- **Dónde se guarda:** carpeta privada «Fotos expediciones» del Drive de TraceQueso, por `gas/FotosPedido.gs` (API 54). Todo pide una clave propia, que solo sale por correo a Joaquín y, desde su oficina, a Irene (v240, API 55); ni en el repositorio ni en los hilos.
- **Nombre:** `pedido-<número>-l<código o línea>-<AAAAMMDD-HHMMSS>-<id>.jpg`. Lleva todos los datos; no hay hoja ni fichero aparte.
- **Oficina (v238):** se une por número de pedido (a menos de 60 días de su inicio) y por código de artículo; si ninguno coincide, por línea. Sin línea, o si no coincide, sale solo en el botón del pedido. Si el pedido no existe, avisa. Se puede corregir el número o quitar la foto (papelera de Drive, 30 días). Con varias de una línea, la más nueva sale primero y señalada como «Última»; no se oculta ninguna, porque puede haber varias buenas. Quitar en la oficina, solo Joaquín. Hace falta conectar cada ordenador con el enlace del correo.
- **Cuánto duran:** no se borran solas; los 30 días son solo de las que se quitan. La lista enseña las de 120 días (`FOTOS_DIAS`). Joaquín necesita tener las de todo el año anterior para una auditoría: antes de abril de 2027 hay que ampliarlo o pasarlas al archivo de la red local, que es lo que prefiere.
- **Pendiente:** decidir si se bajan al Servidor-i7 (ver «dónde se guardan las fotos»).

### Quién entra a «Expediciones: QR y fotos» (móvil v754, API 60; 29/12/2026)

- Joaquín y quien tenga marcada **ACCESO EXPEDICIONES** en LISTADO OPERARIOS (casilla al final; la crea sola la API). Es para los dos operarios de pedidos; Irene y Belén, solo escritorio.
- Quien solo tenga esa casilla entra directo a esa pantalla y no ve nada más (`soloExpediciones()`). Con otros permisos o de Calidad/Admin, conserva su menú y le sale además el botón. Sin casilla, como siempre.
- Los tres enlaces (báscula, fotos y revisor) llevan clave y son del aparato: los pone Joaquín entrando con su nombre y siguen al cambiar de persona. No los reparte el servidor mientras la lista de operarios con PIN esté abierta: cualquiera podría pedirlos con un PIN ajeno.
- «Cambiar de persona» arriba a la derecha; se entra por la lista «¿Quién eres?», como los demás (Joaquín, 30/12/2026: sin botones con sus nombres en la entrada). La foto lleva el nombre de quien la hizo, aunque la envíe otro. El QR de la báscula todavía no dice quién lo leyó.

### Nombres de los operarios para la báscula (API 63; 29/12/2026)

La báscula pide sola los nombres con ACCESO EXPEDICIONES marcado, de cualquier rol (Joaquín, 29/12/2026: también Alberto, el encargado). Va directa a la API de TraceQueso, la misma dirección de las ventas parciales.

- **Pregunta:** POST `{"_SHEET":"BASCULA","accion":"operarios","clave":"…"}`.
- **Respuesta:** `{"ok":true,"data":["ALBERTO","RUBEN"],"apiVer":63}`, en el orden de la hoja y sin PIN ni rol. Si no: `{"ok":false,"motivo":"clave|error|dato","error":"…"}`.
- **La báscula:** pregunta al abrirse y cada hora, por detrás, sin frenar el pesaje. Guarda la última lista buena y la usa si no hay respuesta, si viene `ok:false` o si llega vacía. Usa el nombre tal cual. Una baja no corta el pedido empezado.
- **Conectar una báscula** (API 65, móvil v762; propuesto por Expediciones, 30/12/2026). Sustituye al correo con las claves:
  1. La báscula inventa una clave (32 caracteres al azar o más; recomendado, 32 bytes en hexadecimal), la guarda en su disco y manda POST `{"_SHEET":"BASCULA","accion":"alta","mesa":"1","huella":"<SHA-256 de la clave, 64 cifras hexadecimales>"}`. `mesa`: «1» es la NUEVA y «2» la ANTIGUA. La huella se calcula sobre el texto de la clave tal como se manda después.
  2. Recibe `{"ok":true,"numero":"482915","minutos":10}` y enseña el número. Repetirla con la misma clave da el mismo número y alarga los 10 minutos.
  3. Joaquín, con su nombre: «Expediciones: QR y fotos», abajo del todo, «Conectar una báscula», número, y sí.
  4. Mientras, la báscula pregunta `operarios` cada 10 segundos, como mucho 10 minutos. `ok:true` es CONECTADA; `motivo:"clave"` es que falta el sí. Esos intentos no bloquean nada.
  - Al conectar vale la clave nueva y la anterior de esa báscula deja de valer. Hasta el sí sigue valiendo la de antes: la báscula no debe borrarla hasta ver `ok:true` con la nueva.
  - El sí pide la llave de Joaquín y la clave de las fotos de su móvil, porque su PIN ha estado a la vista. Le llega un correo cada vez (dirección en la columna CORREO CLAVES de LISTADO OPERARIOS).
  - Mientras no se cambien los PIN (paso 4), esta clave solo sirve para leer nombres, no para escribir.

### ¿Este palet ya ha salido? (API 67; 31/12/2026)

La báscula lo pregunta al leer un QR. Solo lee.

- **Pregunta:** POST `{"_SHEET":"BASCULA","accion":"palet","clave":"…","id":"126173213108*TOSTADO"}`. `id` es el texto del QR; dan igual los espacios de relleno y lo que vaya detrás de «!».
- **Respuesta:** `{"ok":true,"data":{"existe":true,"piezas":108,"quedan":0,"fuera":true,"motivo":"VENTA","salidas":[{"id","fecha","operario","seccion","destino","piezas","pedido"}]},"ms":0,"apiVer":67}`. `ms` es lo que tarda el servidor por dentro, sin contar la red.
- `fuera` manda. `motivo`: `VENTA`, `DESDOBLADO`, `SELECCIONADO`, `EN CUÑAS` o vacío. `EN CUÑAS` es que sus quesos pasaron a un palet de cuñas (sección `A CUÑAS`), que sí descuenta. Un `ENVASADO` en cuñas no descuenta ni sale en la lista.
- **No sumar las piezas de `salidas`:** la venta entera del final repite las que quedaban y el `CIERRE-…` va con 0. Una venta de un palet que luego volvió a una sala sigue en la lista con `fuera:false`.
- `piezas` y `quedan` son `null` si el código no dice las piezas o el palet no está en la hoja (`existe:false`). `existe:false` no es error; que no se pueda leer la hoja sí (`ok:false`).
- `pedido` vacío es lo normal en una venta entera: el móvil no lo pregunta. Una salida recién apuntada puede tardar en verse, y más sin cobertura. Si no hay respuesta, la báscula deja seguir.

### Revisión de la foto con IA (móvil v753, oficina v263, API 58; 29/12/2026)

Pedida por Joaquín el 29/12/2026: que la IA avise de fallos de lote, consumo preferente, código de barras y tipo de queso. **Avisa, nunca bloquea.** En el móvil solo la ve él (`basculaPermitido()`). En la oficina (v264), los ordenadores con las fotos conectadas: Joaquín, Irene y Belén la ven y dan por revisado un NO COINCIDE escribiendo su nombre; se apunta también con qué código se entró, porque aún usan el de otra persona.

- **Quién revisa:** un Apps Script de Expediciones. Su enlace lleva una clave: Joaquín lo pega en cada aparato (`tq_revisor`) y nunca va en el repositorio. Sin enlace, todo funciona como antes.
- **Orden:** primero se guarda la foto; después el móvil le manda la foto entera y sus dos mitades, con el nombre del artículo que da la báscula (nunca el cliente). Máximo 60 segundos y 3 intentos. Lo pendiente espera en el móvil (`fotos_revisar`).
- **Estados:** BIEN, NO COINCIDE, FALTA VER y SIN COMPROBAR. Ante la duda, nunca BIEN (`revisorLee`): sin nombre de artículo es FALTA VER, y sin respuesta o con una que no se entiende, SIN COMPROBAR.
- **Dónde queda:** en la descripción del fichero de Drive, `<quién> #REV {e, falla, t, de, pide, nota, ia, usd, mira[], av?, prim?, vis?}`. `prim` es lo primero que dijo de esa foto, si luego cambió. `t` es cuándo se revisó y `de`, dónde estaba la foto (`<pedido>-l<línea>`). Una revisión más vieja no pisa a otra más nueva, y un fallo no borra un resultado.
- **Que no se pierda el resultado** (móvil v756, oficina v266, API 62): el 29/12/2026 un NO COINCIDE llegó a la báscula y tardó 17 minutos en llegar a la oficina, porque Android paró la app entre un envío y el otro. Ahora el móvil lo manda a los dos a la vez, repite lo que falte a los pocos segundos y al volver a la app, y dice en la lista que falta. Al subir la foto con el revisor conectado se guarda `#REV {e:'PENDIENTE', t:1}`: la oficina dice «Falta el resultado» y, a los 10 minutos, cuenta el pedido en «Por revisar», igual que un NO COINCIDE sin mirar. Si la app se para antes de que conteste la IA, la foto sigue pendiente en el móvil y se revisa al volver a abrirlo; con la app cerrada no se puede. Desde la v757 sale también en la pantalla del código, sin haber entrado, igual que las fotos; los avisos solo los ve quien tiene acceso.
- **Báscula:** acción `revision` del buzón del QR, dos veces por foto (COMPROBANDO y el resultado). Con más de una hora no se manda. Conteste lo que conteste, el móvil sigue.
- **Oficina:** en cada línea, lo que ha dicho la IA; al abrir la foto, el informe entero al lado (v265). Cualquier foto se puede dar por revisada, también las que salen bien o no ha mirado la IA. «Qué se hizo después» compara la hora del aviso en el móvil (`av`) con la `hora` de las cajas: el primer minuto va aparte, y nunca dice que se pararon, solo que no hay más cajas apuntadas. Una caja borrada en la báscula no se cuenta. **Historial de la línea** (Joaquín, 29/12/2026): se ven todas sus fotos con hora, quién la hizo y qué dijo la IA, y manda la última. Por eso una foto que NO COINCIDE no se quita desde el móvil ni al repetirla (móvil v755 y servidor, API 61); solo Joaquín, en la oficina. Al revisar se puede marcar «La IA se equivocó» (`vis.mal`), para no contarlo como fallo de nadie. Contar los aciertos a la primera por persona queda para más adelante: salen de `quien`, `av`, `prim` y `vis.mal`.
- **Si no coincide:** ❌ en el pedido y en la línea, qué falla y quién lo preparaba. Se quita con una foto nueva de esa línea que salga BIEN o con «Dar por revisado». Si la foto cambia a una línea de otro queso, sale SIN COMPROBAR; «Revisar otra vez» necesita el enlace en ese ordenador y no manda nada a la báscula.

## Idea sin construir: que la oficina haga la comparación de etiquetas

Contado por Joaquín el 27/12/2026: hoy una persona de la oficina compara a mano las etiquetas del pedido, y quiere que el programa lo haga y avise. Segunda barrera, después de la báscula. **Nada de esto está hecho ni aprobado en detalle.**

Para que sirva hacen falta dos datos de sitios distintos: lo que debía ser y lo que de verdad lleva la caja. El fichero de hoy solo trae lo que la báscula cree haber hecho. Si la báscula imprime la etiqueta con esos mismos datos, compararlos entre sí saldría siempre bien.

| Qué se mira | Se puede ya | Qué falta | Quién lo mandaría |
|---|---|---|---|
| Artículo | Solo que la línea de la caja está en el pedido (ya avisa) | El artículo que pone la etiqueta | Expediciones: lo impreso o lo leído en la foto |
| Lote | Que la caja lleve lote. Con el lote de 7 cifras (6 en D.O.), también que exista en TraceQueso | El lote del palet escaneado (`palets_curacion`, previsto y sin usar) y el que pone la etiqueta | Expediciones |
| Tipo de leche (oveja en un pedido de mezcla) | Casi: la primera cifra del código o del lote largo dice el tipo de queso. Con lotes cortos o agrupados, no | Qué tipo, variedad y formato corresponde a cada artículo de gestión. No adivinarlo por la descripción | La tabla, Joaquín o gestión; el código del palet, Expediciones |
| Consumo preferente | Que las cajas del mismo artículo, lote y día de envasado lleven la misma fecha, y que sea posterior al envasado | Los días o meses de cada artículo, y si cambian por cliente. La fecha que pone la etiqueta | La regla, Joaquín o Calidad; lo impreso, Expediciones |
| Cliente y suma de la etiqueta del palet | Los bultos y kilos se suman aquí | El total y el cliente que se imprimieron | Expediciones |
| Etiqueta que manda el cliente o la oficina | No | Qué etiqueta (modelo) toca a cada cliente y artículo, y cuál se usó | La tabla, administración; la usada, Expediciones |
| Nutricional y su idioma | No | País o idioma de cada cliente, qué nutricional toca y cuál se imprimió | La tabla, administración; el impreso, Expediciones |

Propuesta por pasos, de lo más seguro a lo menos:
1. Comparar los datos: palet escaneado, lote, tipo de queso y consumo. No necesita fotos.
2. Que la báscula apunte qué etiqueta y qué nutricional imprimió (modelo, idioma y los datos que llevaba).
3. La foto al lado de lo que debería poner, para que lo mire una persona.
4. Leer la foto automáticamente, probándolo antes con fotos reales. Si no se lee bien, decir «no se ha podido leer», nunca «correcto».

Lo que decide Joaquín: la regla del consumo preferente; quién mantiene las tablas de artículo y de cliente; si las fotos, que llevan datos de clientes, pueden salir a un servicio de internet para leerlas o todo se queda en la fábrica; y si un fallo solo avisa o alguien tiene que darlo por revisado antes de que salga el pedido.

## Idea sin construir: hojas de preparación por cliente y artículo

Contado por Joaquín el 27/12/2026. Hoy administración tiene en Excel, para los clientes grandes, una hoja A4 por referencia: fotos del queso, la caja y la contraetiqueta, la pintura con su color, dónde va el lote y otras notas. Se imprime más o menos una por palet (unas 100 piezas) y acompaña al pedido desde la pintura hasta el envasado. Quiere tenerlo en la oficina: que al entrar un pedido ya salga el botón de imprimir sus hojas, y usar después esa misma etiqueta para comparar con la foto. **Falta ver una hoja real. No está aprobado cómo hacerlo.**

- **Dónde:** en el servidor, `EXPEDICIONES\hojas\`, una carpeta por cliente y artículo con los datos y las fotos. Llevan datos de clientes: ni al repositorio ni por la API. Se escribiría como `revisados`, que aún no se ha probado en la fábrica. Las cambia administración; la báscula no las toca.
- **Enlace con el pedido:** `pendientes-b<n>.json` ya trae número, código de cliente y, por línea, código de artículo, cajas y piezas. La hoja se busca por código de cliente + código de artículo, exactos. Sin hoja, se dice «sin hoja»; no se busca por nombre parecido. Hojas propuestas = piezas / piezas por palet, redondeando hacia arriba y pudiendo cambiarlo. Habría que apuntar cuáles se han impreso y avisar si después cambia la cantidad.
- **Lo que no trae el fichero:** la fecha de entrega y la de entrada del pedido. Tampoco dice si se hace con queso ya pintado.
- **Dónde se mete el pedido.** Recomendado: seguir metiéndolo en gestión, y que la oficina lo recoja; se teclea una vez y no cambia nada de la báscula ni de la factura. Meterlo en la oficina obligaría a teclearlo dos veces, salvo que gestión pueda importar pedidos (lo tendría que decir Bernardo), y a traer clientes, artículos y numeración.
- **Lo que hay en TraceQueso:** las pinturas dadas de alta en material auxiliar (artículo y lote) y una lista de clientes de contraetiquetas, solo con el nombre. No hay pintura ni envasado por cliente. La hoja podría elegir la pintura de esa lista, para no escribirla de otra manera.
- **Para comparar después:** guardar la foto de la etiqueta y, como datos aparte, tipo de queso, consumo, idioma y sitio del lote. Serviría como la tabla de cliente y artículo que falta en la idea anterior.

## Idea sin construir: fotos de la preparación y orden de la ficha

Contado por Expediciones el 27/12/2026; Joaquín no lo tiene cerrado. En la ficha, arriba lo pedido y debajo los palets. Con ella, las fotos del queso con su etiqueta (lote y consumo) y de la caja de la primera pesada, en lugar de la bolsita de etiquetas en papel. Primero comprueba la báscula y después la oficina.

- **Orden de la ficha:** hecho en la v219. Cada línea llevaría un botón que abre su foto.
- **Qué quiere Joaquín (dicho por él, 27/12/2026):** quitar el papel. Hoy se guarda por referencia una funda que va a la oficina y se adjunta al albarán, con: la etiqueta comercial con lote y consumo; la primera y la última contraetiqueta, si es manchego; el nutricional, pegado detrás, si lleva; el peso total; y el número de cajas, de quesos y de palets. Con la foto se comprueba que la etiqueta del queso coincide con la de la caja, primero en la báscula y otra vez en la oficina. Tiene que quedar guardada, con el resultado de la comprobación, por si después aparece un fallo.
- **Cambio posterior (27/12/2026, según Expediciones):** Joaquín acepta que las fotos salgan a internet; las quiere guardadas con el pedido y a tamaño completo. Vale el apartado siguiente; lo que sigue aquí queda como alternativa sin internet.
- **Fotos, propuesta:** del móvil a la báscula por la red de la fábrica. La báscula enseña un QR; el móvil abre una página suya, hace la foto y se queda ya unida a ese pedido, línea y caja. No sale a internet.
  - TraceQueso no puede mandarla directamente: se abre por `https` y el navegador, por norma, no le deja hablar con un equipo `http` de la red. Por eso la página la da la báscula. Hacer la foto con el selector de archivos no necesita `https`.
  - Hace falta que el móvil esté en el wifi de la fábrica en ese sitio y abrir un puerto en el cortafuegos de la báscula. Si no llega, que se pueda repetir y que nunca pare el pesaje.
- **Alternativa:** un buzón privado en Google con clave, como el del QR, del que la báscula recoge la foto y la borra. Vale con datos móviles y permite cola en el móvil, pero las fotos salen a internet. Nunca por la API de TraceQueso.
- **Dónde se guardan:** `AAAA-MM\fotos\` dentro de `para_oficina`, y de ahí al servidor. La copia de cada minuto solo lleva `.json`: habría que añadir `.jpg`, reducidas antes (unos 300 KB). En el fichero, lista opcional `fotos` con `archivo`, `tipo` (`queso` o `caja`), `linea`, `caja_id`, `hora` y `operario`.
- **Comprobar:** el código de barras es mejor leerlo con la pistola que en la foto. Leer lote y consumo de una foto está sin probar; al principio, la oficina la enseña al lado de lo esperado para que lo mire una persona.
- **Para la foto, según Expediciones:** de momento una, la de la primera caja junto a su queso, más el resultado de la comprobación. El formato se cierra cuando Joaquín apruebe hacerlo.

## Idea sin construir: dónde se guardan las fotos

Propuesta del 27/12/2026, sin aprobar. Lista de fotos por línea, a tamaño completo.

1. **Entrada:** el móvil las manda a un buzón privado de Google con clave, con cola si falla la red. Nunca a la API de TraceQueso.
2. **Sitio definitivo:** el Servidor-i7, en `EXPEDICIONES\AAAA-MM\fotos\`, el mismo mes que el fichero del pedido. Nombre: `pedido-<número>-l<línea>-<fecha y hora>-<id>.jpg`, y al lado un `.json` igual con tipo de foto, operario y resultado de la comprobación. Google es solo de paso.
3. **Quién la baja:** el ordenador del despacho de Joaquín, siempre encendido, con una tarea como la de los pedidos. Baja con otro nombre, comprueba el tamaño y la huella, y renombra. Si está apagado, la foto espera en Google. Por comprobar: que Windows 7 se conecte bien a Google desde un programa nuevo.
4. **Borrado en Google:** a los 30 días de estar comprobada en el servidor, y nunca antes de una copia de seguridad.
5. **En la oficina:** un botón por línea. La foto se lee del disco solo al pulsar, así que la lista no se hace más lenta. Para un pedido de hace meses se pone «Desde» en Histórico, como hoy; convendría además buscar por número en todos los meses, sin tener que saber la fecha.
6. **Sitio en disco (supuestos, 250 días al año):**

| | Pedidos al día × líneas × fotos | MB por foto | Al año |
|---|---|---|---|
| Bajo | 5 × 2 × 1,3 | 3 | 10 GB |
| Medio | 15 × 3 × 1,5 | 4 | 68 GB |
| Alto | 30 × 4 × 2 | 5 | 300 GB |

Si se guardan hasta un año después del consumo preferente, hay que contar unos dos años o más, según el queso: de 20 a 600 GB. El espacio libre del servidor no consta. Tampoco si la copia de seguridad que ya se hace de SERVIDORW10 aguanta ese tamaño, ni cada cuánto se hace.
