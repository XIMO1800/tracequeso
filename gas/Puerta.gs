// ══════════════════════════════════════════════════════════════════════════
// LA PUERTA: QUIÉN PUEDE ESCRIBIR Y LEER EN ESTE SERVIDOR  (API 68)
// ──────────────────────────────────────────────────────────────────────────
// Paso 5 del plan de los PIN (Joaquín, 26/12/2026). La dirección de este servidor
// es pública: hasta ahora quien la supiera podía leer, apuntar, corregir y borrar.
//
// Cada petición de las apps lleva las llaves que hay en el aparato (Acceso.gs):
//   POST  _LLAVES: [llave, …]      GET  &llaves=llave,llave
// Vale con que UNA sea buena: así, lo apuntado sin cobertura por alguien que luego
// cambia de PIN sale en cuanto entra cualquiera en ese móvil.
// Las básculas no llevan llave de persona: mandan su propia clave en _BASCULA (la de
// Bascula.gs) y con ella solo pueden apuntar, corregir y borrar ventas parciales, y mandar el correo de
// pedido terminado (AVISO_PEDIDO, API 69). Lo que entra con ella se cuenta por báscula.
//
// INTERRUPTORES, uno por cada cosa:
//   'contar'  deja pasar a todos y apunta cuántas peticiones llegan sin identificar
//   'exigir'  las rechaza
// Pasar a 'exigir' solo cuando ?tipo=usoPuerta lleve días a cero. Volver atrás: 'contar'.
//
// Rechazo: { ok:false, puerta:1, motivo, error }, y siempre empezando así, porque las
// apps miran el principio de la respuesta y lo tratan como un envío que no ha llegado:
// lo pendiente se queda en el móvil. Motivos: 'identificar' u 'ocupado' (reintentar).
//
// Tienen su propia clave y no pasan por aquí: ACCESO, BASCULA, FOTO_PEDIDO y SCADA_XPS.
// ══════════════════════════════════════════════════════════════════════════
var PUERTA_ESCRIBIR = 'contar';
var PUERTA_LEER     = 'contar';
var PUERTA_APARTE   = ['ACCESO', 'BASCULA', 'FOTO_PEDIDO', 'SCADA_XPS'];
var PUERTA_MEMORIA  = 300;   // segundos que se recuerda una llave buena: una baja tarda eso como mucho

// null si puede pasar; si no, la respuesta de rechazo.
function puertaEscribir(p) {
  var llaves = p['_LLAVES'], bascula = p['_BASCULA'];
  delete p['_LLAVES']; delete p['_BASCULA'];
  if (PUERTA_APARTE.indexOf(p['_SHEET']) >= 0) return null;
  return _puerta(PUERTA_ESCRIBIR, 'E', function() { return _puertaQueEscribe(p); }, function() {
    if (bascula && _basculaClaveVale(bascula)) {
      var si = _puertaDeBascula(p);
      if (si) _puertaContar('B', _puertaMesa(bascula) + ' ' + _puertaQueEscribe(p), false);
      return si;
    }
    return _puertaAlguna(llaves);
  }, bascula || (llaves && llaves.length));
}

function puertaLeer(q) {
  var tipo = q.tipo || '';
  if (tipo === 'usoPuerta' || tipo === 'usoLista' || tipo === 'operarios') return null;   // solo números, o ya cerrada
  var llaves = String(q.llaves || '').split(',').filter(Boolean);
  var r = _puerta(PUERTA_LEER, 'L', function() { return tipo || 'registros'; }, function() { return _puertaAlguna(llaves); }, llaves.length);
  if (!r || !/^[\w$.]{1,60}$/.test(q.callback || '')) return r;
  return ContentService.createTextOutput(q.callback + '(' + r.getContent() + ')').setMimeType(ContentService.MimeType.JAVASCRIPT);
}

function _puerta(modo, clase, que, vale, traia) {
  var si = false, fallo = false;
  try { si = vale(); } catch (e) { fallo = true; }
  if (si) return null;
  if (!fallo) _puertaContar(clase, que(), !!traia);
  if (modo !== 'exigir') return null;
  return ContentService.createTextOutput(JSON.stringify({
    ok: false, puerta: 1, motivo: fallo ? 'ocupado' : 'identificar',
    error: fallo ? 'El servidor está ocupado. Inténtalo otra vez.' : 'Hay que entrar en TraceQueso con el PIN.', apiVer: API_VERSION
  })).setMimeType(ContentService.MimeType.JSON);
}

function _puertaAlguna(llaves) {
  if (!Array.isArray(llaves)) return false;
  llaves = llaves.slice(0, 5).map(String).filter(function(l) { return l.length < 1000; });
  if (!llaves.length) return false;
  var cache = CacheService.getScriptCache(), claves = llaves.map(function(l) { return 'PU_' + _basculaHuella(l); });
  if (claves.some(function(k) { return cache.get(k); })) return true;
  var lista = leerOperarios();
  // Si la hoja no se deja leer no es que nadie valga: que lo intente otra vez.
  if (!lista.length) throw new Error('sin lista');
  return llaves.some(function(l, i) {
    if (!_accesoDeLlave(lista, l).ok) return false;
    cache.put(claves[i], '1', PUERTA_MEMORIA);
    return true;
  });
}

// Con la clave de una báscula: apuntar ventas parciales, y tocar solo las que ya lo son.
function _puertaDeBascula(p) {
  var parcial = function(r) { return !!r && !r['_SHEET'] && String(r['SECCIÓN'] || '').trim().toUpperCase() === 'VENTA PARCIAL'; };
  if (p['_SHEET'] === 'AVISO_PEDIDO') return true;
  if (p['_SHEET'] === 'LOTE') return Array.isArray(p.registros) && p.registros.every(parcial);
  if (p['_SHEET']) return false;
  if (!p['_DELETE'] && !p['_UPDATE']) return parcial(p);
  if (p['SECCIÓN'] !== undefined && !parcial(p)) return false;
  var sh = SpreadsheetApp.openById(SHEET_ID).getSheetByName(SHEET_NAME);
  var cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  var fila = _filaPorValor(sh, cab.indexOf('ID'), String(p['ID'] || '').trim());
  if (fila < 2) return true;   // ya no está: no hay nada que tocar
  return String(sh.getRange(fila, cab.indexOf('SECCIÓN') + 1).getValue() || '').trim().toUpperCase() === 'VENTA PARCIAL';
}

function _puertaMesa(clave) {
  var props = PropertiesService.getScriptProperties(), h = _basculaHuella(String(clave));
  return Object.keys(BASCULA_NOMBRES).filter(function(m) { return props.getProperty('BASCULA_HUELLA_' + m) === h; }).map(function(m) { return BASCULA_NOMBRES[m]; })[0] || '';
}

// ── CUÁNTO LLEGA SIN IDENTIFICAR ──
// Solo números: ni nombres ni datos. Aproximado (dos a la vez pueden contar como una).
function _puertaQueEscribe(p) {
  if (p['_SHEET']) return String(p['_SHEET']);
  return p['_DELETE'] ? 'borrar registro' : p['_UPDATE'] ? 'corregir registro' : 'registro ' + String(p['SECCIÓN'] || '');
}

function _puertaContar(clase, que, traia) {
  try {
    var props = PropertiesService.getScriptProperties(), ahora = new Date();
    var k = 'PUERTA_' + Utilities.formatDate(ahora, 'Europe/Madrid', 'yyyy-MM-dd'), antes = props.getProperty(k);
    var d = JSON.parse(antes || '{}');
    // El nombre lo escribe quien llama: nada raro, y un máximo de clases distintas al día.
    var q = clase + '|' + que.replace(/[^\wÀ-ÿº ]/g, '').trim().slice(0, 30) + (traia ? '|mala' : '');
    if (!d[q] && Object.keys(d).length >= 60) q = clase + '|otras';
    d[q] = [((d[q] && d[q][0]) || 0) + 1, Utilities.formatDate(ahora, 'Europe/Madrid', 'HH:mm')];
    props.setProperty(k, JSON.stringify(d));
    if (!antes) Object.keys(props.getProperties()).filter(function(x) { return /^PUERTA_\d/.test(x); }).sort().slice(0, -14)
      .forEach(function(x) { props.deleteProperty(x); });
  } catch (e) {}   // contar nunca puede impedir un registro
}

function puertaUso() {
  var todo = PropertiesService.getScriptProperties().getProperties();
  var dias = Object.keys(todo).filter(function(k) { return /^PUERTA_\d/.test(k); }).sort().reverse();
  var modo = function(m) { return m === 'exigir' ? 'se exige identificarse' : 'de momento solo se cuenta'; };
  var t = 'Peticiones que llegan sin identificarse\n\nEscribir: ' + modo(PUERTA_ESCRIBIR) + '\nLeer: ' + modo(PUERTA_LEER) + '\n';
  if (!dias.length) return t + '\nNinguna.';
  dias.forEach(function(k) {
    var d = JSON.parse(todo[k]);
    t += '\n' + k.slice(7).split('-').reverse().join('/') + '\n';
    ['E', 'L', 'B'].forEach(function(c) {
      var l = Object.keys(d).filter(function(q) { return q.charAt(0) === c; }).sort(function(a, b) { return d[b][0] - d[a][0]; });
      t += (c === 'E' ? '  Escribir: ' : c === 'L' ? '  Leer: ' : '  Básculas, ya identificadas: ') + l.reduce(function(s, q) { return s + d[q][0]; }, 0) + '\n';
      l.forEach(function(q) {
        var x = q.split('|');
        t += '    ' + x[1] + ': ' + d[q][0] + (x[2] ? ' (con una llave que ya no vale)' : '') + ', la última a las ' + d[q][1] + '\n';
      });
    });
  });
  return t;
}
