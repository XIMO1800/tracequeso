// ══════════════════════════════════════════════════════════════════════════
// CIERRE AUTOMÁTICO DE UN PALET QUE SALE EN VENTAS PARCIALES  (25/12/2026, API 52)
// ──────────────────────────────────────────────────────────────────────────
// Regla de oro (Joaquín): un palet termina con un hito de cierre CON FECHA. Un palet
// puede salir en varias ventas parciales, en días distintos y para pedidos distintos;
// al llegar a cero piezas se apunta aquí, solo, un MOVIMIENTO a 9.VENTA:
//   · ID «CIERRE-<ID de la última venta parcial>», así no se puede repetir;
//   · con la fecha de la última salida;
//   · SIN piezas, para no contar dos veces las que ya salieron.
// El móvil y la oficina ya entienden ese movimiento: el palet sale del stock y su
// hueco de la cámara queda libre (_ubicBajaPorSalida).
// Está en el servidor para que valga igual venga la salida de un móvil o de la báscula.
// Si se borra o se corrige una salida y vuelven a quedar piezas, el cierre se quita y
// el palet vuelve a su hueco si sigue libre.
// Un fallo aquí NUNCA impide guardar el registro: se llama después de escribirlo.
// ══════════════════════════════════════════════════════════════════════════
var CIERRE_PREFIJO = 'CIERRE-';
var CIERRE_SECCIONES = { 'VENTA PARCIAL': 1, 'A CUÑAS': 1 };

// Misma clave que normPaleKey en las apps: cifras sin espacios + variedad.
function _cierreClave(id) {
  return _ubicClave(String(id || '').replace(/^'/, '')).replace(/Ñ/g, 'N').replace(/ñ/g, 'n');
}
// Piezas que dice el código del palet (igual que parsearId en las apps).
function _cierrePiezasDeId(id) {
  var base = String(id || '').replace(/^'/, '').split('!')[0].split('*')[0].replace(/\s+$/, '');
  if (base.charAt(6) === ' ') return parseInt(base.length >= 13 ? base.substring(10, 13) : base.substring(9, 12), 10) || 0;
  return parseInt(base.replace(/\D/g, '').substring(9, 12), 10) || 0;
}
function _cierreFuera(sala) { return /VENTA|DESDOBLADO|SELECCIONADO|EN CUÑAS/.test(String(sala || '').toUpperCase()); }

// regs: registros que se acaban de guardar, corregir (antes y después) o borrar.
function _cierreRevisar(sheet, regs, quien) {
  try {
    var claves = {}, hay = false;
    (regs || []).forEach(function(r) {
      if (!r || !CIERRE_SECCIONES[String(r['SECCIÓN'] || '').trim().toUpperCase()]) return;
      var id = String(r['ID PALET'] || '').trim(); if (!id) return;
      claves[_cierreClave(id)] = true; hay = true;
    });
    if (!hay) return 0;
    SpreadsheetApp.flush();
    var cab = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    var ult = sheet.getLastRow(), cPal = cab.indexOf('ID PALET');
    if (ult < 2 || cPal < 0) return 0;
    var col = sheet.getRange(2, cPal + 1, ult - 1, 1).getValues(), filas = [];
    for (var i = 0; i < col.length; i++) {
      var v = String(col[i][0] || '').trim();
      if (v && claves[_cierreClave(v)]) filas.push(i + 2);
    }
    if (!filas.length) return 0;
    var leidas = {};
    if (filas.length > 40) {   // muchos registros: de una vez
      var ini = filas[0], blo = sheet.getRange(ini, 1, filas[filas.length - 1] - ini + 1, cab.length).getValues();
      filas.forEach(function(f) { leidas[f] = blo[f - ini]; });
    } else filas.forEach(function(f) { leidas[f] = sheet.getRange(f, 1, 1, cab.length).getValues()[0]; });

    var pal = {};
    filas.forEach(function(f) {
      var o = {}; cab.forEach(function(h, j) { if (h) o[h] = leidas[f][j]; });
      o.__fila = f; o.__t = _ubicFechaReg(o['FECHA']);
      o.__sec = String(o['SECCIÓN'] || '').trim().toUpperCase();
      var k = _cierreClave(o['ID PALET']); (pal[k] = pal[k] || []).push(o);
    });

    var nuevos = [], quitar = [];
    Object.keys(pal).forEach(function(k) {
      var l = pal[k], total = 0, salidas = 0, ultV = null, ultM = null, cierres = [], ultima = null;
      l.forEach(function(o) {
        total = total || _cierrePiezasDeId(o['ID PALET']);
        if (String(o['ID'] || '').indexOf(CIERRE_PREFIJO) === 0) { cierres.push(o); return; }
        if (CIERRE_SECCIONES[o.__sec]) salidas += parseInt(o['Nº DE PIEZAS'], 10) || 0;
        if (o.__sec === 'VENTA PARCIAL' && (!ultV || o.__t >= ultV.__t)) ultV = o;
        // el último registro que MUEVE el palet (mismo criterio que las apps)
        var mueve = o.__sec === 'MOVIMIENTO' || o.__sec === 'VOLTEO' || /^1.?\s*CAPA/.test(o.__sec) || _cierreFuera(o['SALA DESTINO']);
        if (mueve && String(o['SALA DESTINO'] || o['SALA VOLTEO'] || '').trim() && (!ultM || o.__t >= ultM.__t)) ultM = o;
      });
      if (!total) return;                      // sin piezas en el código no se puede saber
      var quedan = total - salidas;
      if (quedan > 0 || !ultV) { quitar = quitar.concat(cierres); return; }
      if (cierres.length) return;              // ya está cerrado
      if (ultM && _cierreFuera(ultM['SALA DESTINO'])) return;   // ya salió entero, se desdobló…
      // Fecha: la de la última salida. Si el palet se movió después (una venta que llegó
      // tarde por falta de cobertura), la de ese movimiento: si no, seguiría en la sala.
      ultima = (ultM && ultM.__t > ultV.__t) ? ultM : ultV;
      nuevos.push({
        'ID': CIERRE_PREFIJO + String(ultV['ID'] || '').trim(),
        'ID_DISPOSITIVO': 'SERVIDOR',
        'FECHA': _fechaAppSheet(ultima['FECHA']),
        'SECCIÓN': 'MOVIMIENTO',
        'OPERARIO': ultV['OPERARIO'],
        'ID PALET': String(ultV['ID PALET']).trim(),
        'LOTE QUESO': ultV['LOTE QUESO'], 'TIPO DE QUESO': ultV['TIPO DE QUESO'],
        'VARIEDAD': ultV['VARIEDAD'], 'FORMATO/PESO': ultV['FORMATO/PESO'],
        'SALA ORIGEN': (ultM && (ultM['SALA DESTINO'] || ultM['SALA VOLTEO'])) || ultV['SALA DESTINO'],
        'SALA DESTINO': '9.VENTA',
        'OBSERVACIONES': 'CIERRE A CERO (automático)' + (quedan < 0 ? ' · han salido ' + (-quedan) + ' de más que las del código' : '')
      });
    });

    // Quitar cierres que ya no valen (de abajo arriba, para no mover las filas)
    quitar.sort(function(a, b) { return b.__fila - a.__fila; }).forEach(function(o) {
      sheet.deleteRow(o.__fila);
      _anotarCambio(sheet, 'B', o['ID'], quien, cab, leidas[o.__fila]);
      try { _ubicDeshacerSalida(o['ID']); } catch (e) {}
    });
    nuevos.forEach(function(n) {
      sheet.appendRow(cab.map(function(h) {
        var v = n[h]; if (v === undefined || v === null) v = '';
        return h === 'ID PALET' ? "'" + v : v;
      }));
      _anotarCambio(sheet, 'A', n['ID'], quien || n['OPERARIO']);
    });
    if (nuevos.length) { SpreadsheetApp.flush(); try { _ubicBajaPorSalida(nuevos); } catch (e) {} }
    return nuevos.length + quitar.length;
  } catch (e) {
    try { console.error('CierrePalet: ' + e); } catch (_) {}
    return 0;
  }
}
