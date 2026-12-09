// ═══════════════════════════════════════════════════════════════════════════
// UBICACIONES DE PALETS EN CÁMARAS (01/11/2026)
// ───────────────────────────────────────────────────────────────────────────
// Hoja UBICACIONES: histórico de dónde se ha colocado cada palet. Nunca se borra
// nada: cada vez que se coloca un palet se añade una fila ALTA, y cuando un palet
// deja de estar en una fila (porque se ha vuelto a rellenar esa fila sin él) se
// añade una fila BAJA. La ubicación vigente de un palet es su ÚLTIMA fila.
//
// Código de ubicación: ZONA-FILA-PIE-ALTURA, p. ej. CM4-F03-P7-A1
//   Zona: CM1..CM4 (Cámara de Maduración), CF1..CF2 (Cámara de Frío)
//   Fila: F01 (puerta) .. F17 (fondo, ventiladores)
//   Pie:  P1 = pegado al pasillo
//   Altura: A1 = la de arriba
//
// El plano de las cámaras (cuántos pies y alturas tiene cada fila) vive en la
// app (index.html, bloque UBICACIONES). Aquí solo se guarda y se lee.
// ═══════════════════════════════════════════════════════════════════════════

var SHEET_UBIC = 'UBICACIONES';
var UBIC_COLS = ['FECHA', 'QUIEN', 'ID PALET', 'CODIGO', 'ZONA', 'FILA', 'PIE', 'ALTURA', 'ACCION', 'SESION'];

function _hojaUbicaciones() {
  var ss = SpreadsheetApp.openById(SHEET_ID);
  var sh = ss.getSheetByName(SHEET_UBIC);
  if (!sh) {
    sh = ss.insertSheet(SHEET_UBIC);
    sh.getRange(1, 1, 1, UBIC_COLS.length).setValues([UBIC_COLS]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function _ubicCodigo(zona, fila, pie, altura) {
  var f = ('0' + fila).slice(-2);
  return zona + '-F' + f + '-P' + pie + '-A' + altura;
}

// (01/11, API 15) El mismo palet puede llegar escrito de varias formas: con o
// sin el lote corto tras «!», con más o menos espacios. Para la ubicación es
// el mismo palet: se compara por esta clave (dígitos sin espacios + variedad),
// igual que normPaleKey/matchPaleId de la app. Antes se trataban como palets
// distintos y un palet podía salir en dos huecos a la vez (CF2-F17, 01/11).
function _ubicClave(id) {
  var s = String(id || '').trim();
  var base = s.split('!')[0];
  var dig = base.split('*')[0].replace(/\s/g, '');
  var v = base.indexOf('*') >= 0 ? base.substring(base.indexOf('*') + 1).trim() : '';
  return dig + (v ? '*' + v : '');
}

// Ubicación vigente de cada palet: { clave: {id, codigo, zona, fila, pie, altura, fecha(ms), quien} }
// Los palets cuya última fila es BAJA no aparecen. El id es el último con el que se escribió.
function _ubicacionesVigentes() {
  var sh = _hojaUbicaciones();
  var n = sh.getLastRow();
  var out = {};
  if (n < 2) return out;
  var datos = sh.getRange(2, 1, n - 1, UBIC_COLS.length).getValues();
  for (var i = 0; i < datos.length; i++) {
    var r = datos[i];
    var id = String(r[2] || '').trim();
    if (!id) continue;
    var k = _ubicClave(id);
    if (String(r[8]) === 'BAJA') { delete out[k]; continue; }
    out[k] = {
      id: id,
      codigo: String(r[3] || ''),
      zona: String(r[4] || ''),
      fila: Number(r[5]) || 0,
      pie: Number(r[6]) || 0,
      altura: Number(r[7]) || 0,
      fecha: (r[0] instanceof Date) ? r[0].getTime() : 0,
      quien: String(r[1] || ''),
      sesion: String(r[9] || '')
    };
  }
  return out;
}

// GET ?tipo=ubicaciones → lista de ubicaciones vigentes
function leerUbicaciones() {
  var v = _ubicacionesVigentes();
  return Object.keys(v).map(function(k) { return v[k]; });
}

// POST {_SHEET:'UBICACION', accion:'fila', zona, fila, pales:[{id, pie, altura}], _QUIEN, sesion}
//   Rellena una fila entera: los palets de la lista quedan ahí (ALTA) y los que
//   estaban en esa fila y no vienen en la lista se dan de BAJA.
// POST {_SHEET:'UBICACION', accion:'poner', id, zona, fila, pie, altura, forzar?, _QUIEN}
//   Pone UN palet en un hueco concreto (si está ocupado, solo con forzar).
// POST {_SHEET:'UBICACION', accion:'mover', pales:[{id, zona, fila, pie, altura}], forzar?, _QUIEN, sesion}
//   Varios palets a la vez, todo o nada (si un destino está ocupado por otro, no hace nada).
// POST {_SHEET:'UBICACION', accion:'baja', ids:[...], _QUIEN}
//   Quita la ubicación de esos palets (sin ponerlos en otro sitio).
function gestionarUbicacion(payload) {
  var sh = _hojaUbicaciones();
  var ahora = new Date();
  var quien = String(payload._QUIEN || '');
  var sesion = String(payload.sesion || '');
  var accion = String(payload.accion || '');
  var filas = [];
  var vigentes = _ubicacionesVigentes();

  if (accion === 'fila') {
    var zona = String(payload.zona || '').trim().toUpperCase();
    var fila = Number(payload.fila) || 0;
    if (!/^C[MF]\d$/.test(zona) || fila < 1 || fila > 17) {
      return _ubicRespuesta({ok: false, error: 'Zona o fila no válida'});
    }
    var pales = payload.pales || [];
    var nuevos = {};
    pales.forEach(function(p) {
      var id = String(p.id || '').trim(), k = _ubicClave(id);
      if (!id || nuevos[k]) return;
      nuevos[k] = true;
      var pie = Number(p.pie) || 0, alt = Number(p.altura) || 0;
      var cod = _ubicCodigo(zona, fila, pie, alt);
      // La app manda la fila entera después de cada escaneo: solo se apunta lo
      // que cambia, para no llenar el histórico de filas repetidas.
      if (vigentes[k] && vigentes[k].codigo === cod) return;
      filas.push([ahora, quien, id, cod, zona, fila, pie, alt, 'ALTA', sesion]);
    });
    // Los que estaban en esta fila y ya no vienen: BAJA… pero SOLO si los puso
    // esta misma sesión del móvil o vienen en «quitar» (Quitar último / Quitar de
    // la fila). (02/11, API 17) Antes se daba de BAJA todo lo que no viniera en
    // la lista, y una fila abierta en un móvil con datos viejos borró 3 palets
    // colocados después desde la oficina (CM1-F17, Joaquín).
    var quitar = {};
    (payload.quitar || []).forEach(function(id) { quitar[_ubicClave(id)] = true; });
    // (30/11, API 37) Y ahora SOLO los de «quitar». Lo de «los puso esta sesión y ya
    // no vienen» borró 22 palets de Paco en Frío (30/11): el móvil rehízo la fila con
    // una descarga vieja, mandó la lista con uno solo y el servidor dio de BAJA al
    // resto. Un palet que se va de la fila sin «Quitar» es que se ha puesto en otro
    // sitio, y ese ALTA nuevo ya lo saca de aquí: no hace falta ninguna BAJA.
    Object.keys(vigentes).forEach(function(k) {
      var u = vigentes[k];
      if (u.zona === zona && u.fila === fila && !nuevos[k] && quitar[k]) {
        filas.push([ahora, quien, u.id, u.codigo, u.zona, u.fila, u.pie, u.altura, 'BAJA', sesion]);
      }
    });
  } else if (accion === 'poner') {
    // (01/11) Un palet suelto en un hueco concreto (regularizar o recolocar desde
    // «Buscar palet», el cuadre de la oficina…). Si el hueco lo tiene otro palet,
    // no se toca salvo que venga forzar:true; entonces ese otro se da de BAJA.
    var zp = String(payload.zona || '').trim().toUpperCase(), fp = Number(payload.fila) || 0;
    var pp = Number(payload.pie) || 0, ap = Number(payload.altura) || 0, idp = String(payload.id || '').trim();
    // (02/11, API 16) Zonas sin huecos: CF-PICKING, CF-PUERTA… (fila/pie/altura 0;
    // caben los que sean, no hay «ocupado»).
    var esp = /^C[MF]-[A-Z]+$/.test(zp);
    if (esp) { fp = 0; pp = 0; ap = 0; }
    if (!idp || (!esp && (!/^C[MF]\d$/.test(zp) || fp < 1 || fp > 17 || pp < 1 || ap < 1))) {
      return _ubicRespuesta({ok: false, error: 'Datos de ubicación no válidos'});
    }
    var codp = esp ? zp : _ubicCodigo(zp, fp, pp, ap), otro = null, kp = _ubicClave(idp);
    if (!esp) Object.keys(vigentes).forEach(function(k) { if (k !== kp && vigentes[k].codigo === codp) otro = vigentes[k]; });
    if (otro && !payload.forzar) return _ubicRespuesta({ok: false, ocupado: otro.id, codigo: codp});
    if (otro) filas.push([ahora, quien, otro.id, otro.codigo, otro.zona, otro.fila, otro.pie, otro.altura, 'BAJA', sesion]);
    if (!(vigentes[kp] && vigentes[kp].codigo === codp)) filas.push([ahora, quien, idp, codp, zp, fp, pp, ap, 'ALTA', sesion]);
  } else if (accion === 'mover') {
    // (01/11) Varios palets a la vez a huecos concretos (oficina, «Mover entre
    // filas»). Todo o nada: si algún hueco de destino lo tiene un palet que NO se
    // mueve, se devuelve la lista de choques y no se toca nada (salvo forzar).
    var lst = payload.pales || [], mov = {}, destinos = {}, malos = [];
    lst.forEach(function(p){ mov[_ubicClave(p.id)] = true; });
    var ocup = {};
    Object.keys(vigentes).forEach(function(k){ if (!mov[k]) ocup[vigentes[k].codigo] = vigentes[k].id; });
    var nuevas = [];
    lst.forEach(function(p){
      var id = String(p.id || '').trim(), z = String(p.zona || '').trim().toUpperCase(), f = Number(p.fila) || 0, pi = Number(p.pie) || 0, a = Number(p.altura) || 0;
      if (!id || !/^C[MF]\d$/.test(z) || f < 1 || f > 17 || pi < 1 || a < 1) { malos.push(id || '?'); return; }
      var cod = _ubicCodigo(z, f, pi, a);
      if (destinos[cod]) { malos.push(cod + ' (repetido)'); return; }
      destinos[cod] = id;
      nuevas.push({id: id, z: z, f: f, p: pi, a: a, cod: cod});
    });
    if (malos.length) return _ubicRespuesta({ok: false, error: 'Datos no válidos: ' + malos.join(', ')});
    var choques = Object.keys(destinos).filter(function(cod){ return ocup[cod]; });
    if (choques.length && !payload.forzar) return _ubicRespuesta({ok: false, ocupados: choques.map(function(c){ return {codigo: c, id: ocup[c]}; })});
    choques.forEach(function(cod){ var u = vigentes[_ubicClave(ocup[cod])]; filas.push([ahora, quien, u.id, u.codigo, u.zona, u.fila, u.pie, u.altura, 'BAJA', sesion]); });
    nuevas.forEach(function(n){
      var kn = _ubicClave(n.id);
      if (vigentes[kn] && vigentes[kn].codigo === n.cod) return;
      filas.push([ahora, quien, n.id, n.cod, n.z, n.f, n.p, n.a, 'ALTA', sesion]);
    });
  } else if (accion === 'baja') {
    (payload.ids || []).forEach(function(id) {
      id = String(id || '').trim();
      var u = vigentes[_ubicClave(id)];
      if (u) filas.push([ahora, quien, u.id, u.codigo, u.zona, u.fila, u.pie, u.altura, 'BAJA', sesion]);
    });
  } else {
    return _ubicRespuesta({ok: false, error: 'Acción desconocida: ' + accion});
  }

  if (filas.length) {
    sh.getRange(sh.getLastRow() + 1, 1, filas.length, UBIC_COLS.length).setValues(filas);
  }
  return _ubicRespuesta({ok: true, accion: accion, filasEscritas: filas.length});
}

// (27/11, API 36) CUANDO UN PALET SALE DE LA CÁMARA, SU HUECO QUEDA LIBRE.
// Joaquín, 27/11: «cuando un palet sale de una cámara o sala, esa ubicación
// tiene que quedar vacía y libre para otro». Antes la ubicación se quedaba
// apuntada: la app la escondía (el palet ya no estaba en esa cámara), pero el
// servidor seguía dando el hueco por ocupado (CM4-F02-P6-A4 con un palet que ya
// había salido). Ahora, al guardar un registro con SALA DESTINO (movimiento,
// venta…), si el palet tiene ubicación en una cámara DISTINTA del destino, se
// apunta su BAJA (QUIEN «AUTO (salida)»). Si el registro es más viejo que la
// ubicación (llegó tarde, sin cobertura) no se toca: puede que ya lo hayan
// vuelto a meter. Nunca hace fallar el guardado del registro.
function _ubicFechaReg(v) {
  if (Object.prototype.toString.call(v) === '[object Date]') return v.getTime();
  var m = String(v || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})\D+(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (m) return new Date(+m[3], +m[2] - 1, +m[1], +m[4], +m[5], +(m[6] || 0)).getTime();
  var d = new Date(v); return isNaN(d.getTime()) ? 0 : d.getTime();
}
function _ubicSalaDeZona(zona) {
  if (/^CF/.test(zona)) return 'FRIO';
  if (/^CM/.test(zona)) return 'MADURACION';
  return '';
}
function _ubicBajaPorSalida(regs) {
  try {
    var mov = (regs || []).filter(function(r) { return r && String(r['SALA DESTINO'] || '').trim() && String(r['ID PALET'] || '').trim(); });
    if (!mov.length) return 0;
    var vig = _ubicacionesVigentes(), filas = [], ahora = new Date();
    mov.forEach(function(r) {
      var id = String(r['ID PALET']).replace(/^'/, '').trim(), k = _ubicClave(id), u = vig[k];
      if (!u) return;
      var sz = _ubicSalaDeZona(u.zona), dest = String(r['SALA DESTINO']).toUpperCase();
      if (!sz || dest.indexOf(sz) >= 0) return;               // sigue en esa cámara
      var fr = _ubicFechaReg(r['FECHA']);
      if (fr && u.fecha && fr < u.fecha) return;               // registro más viejo que la ubicación
      filas.push([ahora, 'AUTO (salida)', u.id, u.codigo, u.zona, u.fila, u.pie, u.altura, 'BAJA', 'SALIDA ' + String(r['ID'] || '')]);
      delete vig[k];
    });
    if (filas.length) {
      var sh = _hojaUbicaciones();
      sh.getRange(sh.getLastRow() + 1, 1, filas.length, UBIC_COLS.length).setValues(filas);
    }
    return filas.length;
  } catch (e) { return 0; }
}

// (06/12, API 40) Al ELIMINAR un registro que había quitado la ubicación de un palet
// (un movimiento a otra sala: BAJA «AUTO (salida)» con sesión «SALIDA <ID>»), el palet
// vuelve a su hueco si sigue libre y nadie lo ha ubicado después. Joaquín dio salida
// a Venta a un palet de la fila equivocada, borró el registro y el palet se quedó sin sitio.
function _ubicDeshacerSalida(idReg) {
  try {
    idReg = String(idReg || '').trim(); if (!idReg) return 0;
    var sh = _hojaUbicaciones(), n = sh.getLastRow(); if (n < 2) return 0;
    var datos = sh.getRange(2, 1, n - 1, UBIC_COLS.length).getValues(), ses = 'SALIDA ' + idReg, ult = {};
    datos.forEach(function(r) { var id = String(r[2] || '').trim(); if (id) ult[_ubicClave(id)] = r; });
    var vig = _ubicacionesVigentes(), ocup = {};
    Object.keys(vig).forEach(function(k) { ocup[vig[k].codigo] = 1; });
    var filas = [], ahora = new Date();
    Object.keys(ult).forEach(function(k) {
      var b = ult[k];
      if (String(b[8]) !== 'BAJA' || String(b[9] || '') !== ses || ocup[String(b[3])]) return;
      filas.push([ahora, 'AUTO (registro borrado)', String(b[2]), String(b[3]), String(b[4]), Number(b[5]), Number(b[6]), Number(b[7]), 'ALTA', 'DESHACER ' + idReg]);
      ocup[String(b[3])] = 1;
    });
    if (filas.length) sh.getRange(sh.getLastRow() + 1, 1, filas.length, UBIC_COLS.length).setValues(filas);
    return filas.length;
  } catch (e) { return 0; }
}

// (30/11, API 37) RECUPERAR palets dados de BAJA por el fallo de arriba.
// GET ?tipo=ubicRestaurar&horas=24[&aplicar=1][&zona=CF2&fila=14]
// Busca palets cuya ÚLTIMA fila es una BAJA hecha en la misma sesión que su ALTA
// (la BAJA «por no venir en la lista», no un «Quitar» a mano ni una salida de la
// cámara), en las últimas N horas. Sin aplicar=1 solo los enseña; con aplicar=1
// los vuelve a poner en su hueco si nadie lo ocupa ahora.
function ubicRestaurar(horas, aplicar, zonaF, filaF) {
  var sh = _hojaUbicaciones(), n = sh.getLastRow();
  if (n < 2) return {ok: true, candidatos: []};
  var datos = sh.getRange(2, 1, n - 1, UBIC_COLS.length).getValues();
  var lim = Date.now() - (Number(horas) || 24) * 3600 * 1000;
  var porK = {};
  datos.forEach(function(r, i) { var id = String(r[2] || '').trim(); if (!id) return; var k = _ubicClave(id); (porK[k] = porK[k] || []).push(r); });
  var vig = _ubicacionesVigentes(), ocup = {};
  Object.keys(vig).forEach(function(k) { ocup[vig[k].codigo] = vig[k].id; });
  var cand = [];
  // (06/12, API 40) También los que quitó un movimiento a otra sala cuyo registro ya
  // no existe (se eliminó por error antes de que el borrado devolviera el hueco).
  var idsReg = null;
  function _regExiste(id) {
    if (!idsReg) { idsReg = {}; try { var hs = SpreadsheetApp.openById(SHEET_ID).getSheetByName(SHEET_NAME), hd = hs.getRange(1, 1, 1, hs.getLastColumn()).getValues()[0], ci = hd.indexOf('ID');
      if (ci >= 0) hs.getRange(2, ci + 1, Math.max(1, hs.getLastRow() - 1), 1).getValues().forEach(function(v) { idsReg[String(v[0]).trim()] = 1; }); } catch (e) { return true; } }
    return !!idsReg[id];
  }
  Object.keys(porK).forEach(function(k) {
    var l = porK[k], b = l[l.length - 1], a = l[l.length - 2];
    if (!b || !a || String(b[8]) !== 'BAJA' || String(a[8]) !== 'ALTA') return;
    var fb = (b[0] instanceof Date) ? b[0].getTime() : 0; if (fb < lim) return;
    var ses = String(b[9] || ''), mS = /^SALIDA (.+)$/.exec(ses);
    if (mS) { if (_regExiste(mS[1].trim())) return; }
    else if (!ses || ses !== String(a[9] || '') || String(b[3]) !== String(a[3]) || /^AUTO/.test(String(b[1] || ''))) return;
    if (zonaF && String(b[4]) !== zonaF) return;
    if (filaF && Number(b[5]) !== Number(filaF)) return;
    cand.push({id: String(b[2]), codigo: String(b[3]), zona: String(b[4]), fila: Number(b[5]), pie: Number(b[6]), altura: Number(b[7]), quien: String(a[1] || ''), libre: !ocup[String(b[3])]});
  });
  var hechos = 0;
  if (aplicar) {
    var filas = [], ahora = new Date();
    cand.forEach(function(c) { if (!c.libre) return; filas.push([ahora, 'RECUPERADO', c.id, c.codigo, c.zona, c.fila, c.pie, c.altura, 'ALTA', 'RECUP' + ahora.getTime()]); ocup[c.codigo] = c.id; });
    if (filas.length) sh.getRange(sh.getLastRow() + 1, 1, filas.length, UBIC_COLS.length).setValues(filas);
    hechos = filas.length;
  }
  // Para saber qué pasó: todas las BAJAS del periodo (quién, sesión, hueco)
  var bajas = [];
  datos.forEach(function(r) { if (String(r[8]) !== 'BAJA') return; var f = (r[0] instanceof Date) ? r[0].getTime() : 0; if (f < lim) return;
    if (zonaF && String(r[4]) !== zonaF) return; if (filaF && Number(r[5]) !== Number(filaF)) return;
    bajas.push({fecha: Utilities.formatDate(r[0], 'Europe/Madrid', 'd/M H:mm:ss'), quien: String(r[1] || ''), id: String(r[2] || ''), codigo: String(r[3] || ''), sesion: String(r[9] || '')}); });
  return {ok: true, aplicado: !!aplicar, recuperados: hechos, candidatos: cand, bajas: bajas};
}

function _ubicRespuesta(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
