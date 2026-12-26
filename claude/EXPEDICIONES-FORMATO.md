# Expediciones: ficheros que lee la oficina

Formato 1, 26/12/2026. Aprobado por Joaquín el apartado y el camino; **probado solo con pedidos inventados**. Lo escribe la báscula y lo lee `oficina.html` (v204, funciones `ex…`). Si cambia algo que ya existe, sube `formato` y se avisa antes: la oficina rechaza los formatos que no conoce.

Estos ficheros llevan nombres de clientes: **nunca van a este repositorio ni a internet**.

## Camino

1. Cada báscula escribe en su disco, en una carpeta propia para esto (`para_oficina`).
2. El ordenador del despacho de Joaquín copia lo nuevo, cada pocos minutos, a una carpeta del Servidor-i7.
3. La oficina lee esa carpeta desde Chrome o Edge. Solo lee.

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
- `b1` y `b2` salen de la configuración de cada báscula, no del nombre de Windows.
- Un fichero por pedido y báscula, siempre **entero**: cada cambio reescribe el mismo.
- Se escribe con otro nombre (por ejemplo, terminado en `.tmp`) y se renombra al final.
- UTF-8. Los códigos, números de pedido, líneas y lotes van como **texto**, con sus ceros. Los kilos y las cajas, como número. Fechas con hora: `2026-12-26T13:42:00+01:00`. Fechas sin hora: `2026-12-26`.
- No se borran al desaparecer el pedido de gestión: son el histórico.

## `pedido-<número>-b<báscula>.json`

```json
{
  "formato": 1, "bascula": 1, "revision": 4, "escrito": "2026-12-26T13:42:00+01:00",
  "pedido": {
    "numero": "90012", "cliente": "00012", "nombre": "Cliente de ejemplo",
    "referencia": "", "observaciones": "",
    "estado": "preparando", "inicio": "2026-12-26T12:05:00+01:00", "fin": null
  },
  "lineas": [
    { "linea": "1", "articulo": "0100", "descripcion": "Oveja curado 3 kg", "cajas": 24, "piezas": 48, "terminada": true }
  ],
  "palets": [ { "palet": 1, "cerrado": true, "cierre": "2026-12-26T12:50:00+01:00" } ],
  "cajas": [
    { "id": "b1-000123", "linea": "1", "palet": 1, "kilos": 6.18, "piezas": null,
      "lote": "1261751", "lote_agrupado": "", "envasado": "2026-12-26", "consumo": "2027-12-26",
      "hora": "2026-12-26T12:07:00+01:00", "palet_curacion": "" }
  ]
}
```

| Campo | Regla |
|---|---|
| `estado` | `preparando`, `terminado` o `anulado`. `terminado`, solo cuando está el pedido entero, contando las dos básculas |
| `lineas` | **Todas** las del pedido en gestión, con las cajas pedidas en total, aunque esa báscula no haya pesado ninguna |
| `linea` | La línea de gestión, no un número de orden |
| `cajas` | Solo las pesadas en esa báscula. Una caja borrada desaparece de la lista |
| `id` de caja | No cambia ni se repite nunca |
| `piezas` de caja | `null` si no se saben de verdad. No poner un cálculo |
| `kilos` | Peso neto |
| `palet_curacion` | Texto completo del QR del tarjetón, si se ha leído. La oficina todavía no lo usa |

**Obligatorios** (sin ellos la oficina no lee el fichero): `formato`, `bascula`, `pedido.numero`, `pedido.inicio`, `lineas` y `cajas`.

**Cuándo escribir:** al cerrar un palet, al terminar una línea, al terminar, corregir o anular el pedido y, si hay cambios, cada cinco minutos.

## `pendientes-b<báscula>.json`

Todos los pedidos pendientes de gestión. Se reescribe entero cuando cambia el fichero de gestión. La oficina usa el que se haya escrito más tarde y no repite los que ya se han empezado.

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
- Un pedido terminado cuyos bultos no son los pedidos sale como «no cuadra».
- De momento solo lo ve Joaquín (`exPermitido`). Lo que protege los datos es el permiso de Windows de la carpeta.

## Pendiente

- [ ] Comprobar en la fábrica las carpetas y los permisos, e instalar la copia.
- [ ] Que Expediciones escriba estos ficheros.
- [ ] Preguntar a Bernardo si los números de pedido se repiten de un año a otro.
- [ ] Decidir quién más lo ve en Administración.
