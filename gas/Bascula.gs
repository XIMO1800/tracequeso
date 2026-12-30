// ══════════════════════════════════════════════════════════════════════════
// LO QUE PREGUNTAN LAS BÁSCULAS DE EXPEDICIONES  (29/12/2026, API 63)
// ──────────────────────────────────────────────────────────────────────────
// Joaquín, 29/12: el operario toca su nombre en la báscula, y los nombres salen
// solos de aquí: los que tienen marcada ACCESO EXPEDICIONES, tengan el rol que tengan.
//
// Solo nombres: ni PIN, ni rol, ni permisos.
//
// CADA BÁSCULA SE CONECTA CON UN NÚMERO (30/12, API 65). La báscula inventa su clave
// y aquí solo llega su huella (SHA-256): la clave no se guarda ni viaja al pedir permiso.
//   1. La báscula manda «alta» y enseña el número que recibe. Vale 10 minutos.
//   2. Joaquín lo teclea en su móvil («mirar»), ve qué báscula es y dice que sí («conectar»).
//   3. Se guarda la huella de esa báscula (BASCULA_HUELLA_1 = la NUEVA, _2 = la ANTIGUA) y
//      la clave anterior deja de valer. Le llega un correo, por si no ha sido él.
// Para desconectar una: borrar su huella de las propiedades del script.
//
// QUIÉN DICE QUE SÍ: hacen falta la llave de Joaquín (Acceso.gs) y la clave de las fotos.
// Solo la llave no basta: su PIN ha estado a la vista, y con el PIN cualquiera saca una.
//
// Las altas pendientes van sueltas en la caché, que las borra sola: no hay tope que un
// extraño pueda llenar para dejar fuera a la báscula. Un alta sin confirmar no da nada.
//
// POST { _SHEET:'BASCULA', accion, ... }
//   alta        mesa ('1'|'2'), huella            → { ok, numero, minutos }   repetible: mismo número
//   mirar       llave, fotos, numero              → { ok, mesa }
//   conectar    llave, fotos, numero, mesa        → { ok, mesa }
//   operarios   clave                             → { ok, data:[nombre] }     en el orden de la hoja
// Si no: { ok:false, motivo, error }. Motivos: 'clave', 'numero', 'permiso', 'espera', 'dato', 'error'.
//
// OJO: antes de la API 63 el servidor no conoce 'BASCULA' y apuntaría una fila en
// REGISTRO TOTAL: no volver a una versión anterior con las básculas ya preguntando.
// ══════════════════════════════════════════════════════════════════════════
var BASCULA_NOMBRES = { '1': 'NUEVA', '2': 'ANTIGUA' };
var BASCULA_MINUTOS = 10;

function gestionarBascula(p) {
  var r;
  try { r = _basculaResponder(p || {}); }
  catch (e) { r = _basculaMal('error', 'El servidor no ha podido hacerlo. Inténtalo otra vez.'); }
  r.apiVer = API_VERSION;
  return ContentService.createTextOutput(JSON.stringify(r)).setMimeType(ContentService.MimeType.JSON);
}

function _basculaMal(motivo, error) { return { ok: false, motivo: motivo, error: error }; }

function _basculaResponder(p) {
  if (p.accion === 'alta') return _basculaAlta(p);
  if (p.accion === 'mirar' || p.accion === 'conectar') return _basculaConectar(p);
  if (!_basculaClaveVale(p.clave)) return _basculaMal('clave', 'Esta báscula no está conectada.');
  if (p.accion === 'operarios') {
    var l = leerOperarios();
    // Una hoja que no se ha podido leer no es una lista vacía: la báscula se queda con la que tenía.
    if (!l.length) return _basculaMal('error', 'No se ha podido leer la lista de operarios.');
    return { ok: true, data: l.filter(function(u) { return u.expediciones; }).map(function(u) { return u.n; }) };
  }
  return _basculaMal('dato', 'Petición desconocida.');
}

function _basculaClaveVale(clave) {
  clave = String(clave || '');
  if (clave.length < 32) return false;
  var h = _basculaHuella(clave), props = PropertiesService.getScriptProperties();
  return Object.keys(BASCULA_NOMBRES).some(function(m) { return props.getProperty('BASCULA_HUELLA_' + m) === h; });
}

function _basculaHuella(t) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, t, Utilities.Charset.UTF_8)
    .map(function(b) { return ('0' + ((b + 256) % 256).toString(16)).slice(-2); }).join('');
}

function _basculaAlta(p) {
  var mesa = String(p.mesa || ''), huella = String(p.huella || '').toLowerCase();
  if (!BASCULA_NOMBRES.hasOwnProperty(mesa) || !/^[0-9a-f]{64}$/.test(huella)) return _basculaMal('dato', 'Falta la báscula o su huella.');
  var cache = CacheService.getScriptCache(), suya = 'BASC_H_' + mesa + huella, seg = BASCULA_MINUTOS * 60;
  var numero = cache.get(suya);
  if (!numero || cache.get('BASC_N_' + numero) !== mesa + huella) {
    for (var i = 0; i < 20; i++) {
      // De un UUID y no de Math.random(), para que no se pueda adivinar el siguiente.
      numero = String(100000 + parseInt(Utilities.getUuid().replace(/-/g, '').slice(0, 8), 16) % 900000);
      if (!cache.get('BASC_N_' + numero)) break;
      numero = '';
    }
    if (!numero) return _basculaMal('espera', 'Inténtalo otra vez en un momento.');
  }
  cache.put('BASC_N_' + numero, mesa + huella, seg);
  cache.put(suya, numero, seg);
  return { ok: true, numero: numero, minutos: BASCULA_MINUTOS };
}

function _basculaConectar(p) {
  var props = PropertiesService.getScriptProperties(), fotos = props.getProperty('FOTOS_CLAVE');
  if (!fotos || String(p.fotos || '') !== fotos) return _basculaMal('permiso', 'Este móvil no está conectado con las fotos. Hazlo desde tu móvil.');
  var lista = leerOperarios();
  if (!lista.length) return _basculaMal('error', 'No se ha podido comprobar quién eres. Inténtalo otra vez.');
  var v = _accesoDeLlave(lista, p.llave);
  if (!v.ok || _normTxt(v.u.n) !== 'JOAQUIN') return _basculaMal('permiso', 'Solo lo puede hacer Joaquín. Sal y vuelve a entrar con tu código.');

  var cache = CacheService.getScriptCache(), k = 'BASC_N_' + String(p.numero || '').replace(/\D/g, ''), a = cache.get(k);
  if (!a) return _basculaMal('numero', 'Ese número no es, o ya ha caducado. Mira el que sale ahora en la báscula.');
  var mesa = a.charAt(0);
  if (p.accion === 'mirar') return { ok: true, mesa: mesa };
  if (String(p.mesa || '') !== mesa) return _basculaMal('dato', 'La báscula no coincide. Empieza otra vez.');
  props.setProperty('BASCULA_HUELLA_' + mesa, a.slice(1));
  cache.remove(k); cache.remove('BASC_H_' + a);
  try {
    MailApp.sendEmail(_basculaCorreo(), 'TraceQueso: báscula ' + BASCULA_NOMBRES[mesa] + ' conectada',
      'Se ha conectado la báscula ' + BASCULA_NOMBRES[mesa] + ' con TraceQueso desde tu móvil. Ya coge sola los nombres.\n\n'
      + 'Si has sido tú, no hay que hacer nada. Si no has sido tú, dilo en el proyecto TraceQueso.');
  } catch (e) {}
  return { ok: true, mesa: mesa };
}

// (API 64) Joaquín no tiene en el móvil el correo de quesoselhidalgo. La dirección a la que van los avisos de las básculas está en la
// hoja LISTADO OPERARIOS, que es privada: columna CORREO CLAVES, en la fila de JOAQUIN. No se escribe aquí (este
// archivo es público), no sale en ninguna respuesta y no se puede cambiar desde fuera. Si falta, al de siempre.
function _basculaCorreo() {
  try {
    var d = SpreadsheetApp.openById(SHEET_ID).getSheetByName(SHEET_OPERARIOS).getDataRange().getValues();
    var cab = d[0].map(_normTxt), n = cab.indexOf('NOMBRE'), c = cab.indexOf('CORREO CLAVES');
    var f = n < 0 || c < 0 ? null : d.slice(1).filter(function(r) { return _normTxt(r[n]) === 'JOAQUIN'; })[0];
    var correo = f ? String(f[c] || '').trim() : '';
    if (/^[^\s@,;<>]+@[^\s@,;<>]+\.[a-z]{2,}$/i.test(correo)) return correo;
  } catch (e) {}
  return CORREO_AVISO_TIERNOS;
}
