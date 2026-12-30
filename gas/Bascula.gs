// ══════════════════════════════════════════════════════════════════════════
// LO QUE PREGUNTAN LAS BÁSCULAS DE EXPEDICIONES  (29/12/2026, API 63)
// ──────────────────────────────────────────────────────────────────────────
// Joaquín, 29/12: el operario toca su nombre en la báscula, y los nombres salen
// solos de aquí: los que tienen marcada ACCESO EXPEDICIONES, tengan el rol que tengan.
//
// Solo nombres: ni PIN, ni rol, ni permisos. Cada báscula lleva su clave, en las
// propiedades del script (BASCULA_CLAVE_1 = la NUEVA, _2 = la ANTIGUA). Solo salen
// por correo a Joaquín: nunca en el repositorio ni en una respuesta. Para cambiar
// una: borrarla de las propiedades y volver a pedirlas.
//
// POST { _SHEET:'BASCULA', accion, ... }
//   pedir                → { ok }                    manda las claves por correo (sin clave)
//   operarios   clave    → { ok, data:[nombre] }     en el orden de la hoja
// Si no: { ok:false, motivo, error }. Motivos: 'clave', 'espera', 'dato', 'error'.
//
// OJO: antes de la API 63 el servidor no conoce 'BASCULA' y apuntaría una fila en
// REGISTRO TOTAL: no volver a una versión anterior con las básculas ya preguntando.
// ══════════════════════════════════════════════════════════════════════════
var BASCULA_PROPS = ['BASCULA_CLAVE_1', 'BASCULA_CLAVE_2'];

function gestionarBascula(p) {
  var r;
  try { r = _basculaResponder(p || {}); }
  catch (e) { r = _basculaMal('error', 'El servidor no ha podido hacerlo. Inténtalo otra vez.'); }
  r.apiVer = API_VERSION;
  return ContentService.createTextOutput(JSON.stringify(r)).setMimeType(ContentService.MimeType.JSON);
}

function _basculaMal(motivo, error) { return { ok: false, motivo: motivo, error: error }; }

function _basculaResponder(p) {
  if (p.accion === 'pedir') return _basculaMandarClaves();
  var props = PropertiesService.getScriptProperties(), clave = String(p.clave || '');
  if (!clave || !BASCULA_PROPS.some(function(k) { return props.getProperty(k) === clave; })) return _basculaMal('clave', 'La clave de la báscula no vale.');
  if (p.accion === 'operarios') {
    var l = leerOperarios();
    // Una hoja que no se ha podido leer no es una lista vacía: la báscula se queda con la que tenía.
    if (!l.length) return _basculaMal('error', 'No se ha podido leer la lista de operarios.');
    return { ok: true, data: l.filter(function(u) { return u.expediciones; }).map(function(u) { return u.n; }) };
  }
  return _basculaMal('dato', 'Petición desconocida.');
}

// (API 64) Joaquín no tiene en el móvil el correo de quesoselhidalgo. La dirección a la que van las claves está en la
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

// Lo puede pedir cualquiera, pero solo le llega a Joaquín, y como mucho cada 5 minutos.
function _basculaMandarClaves() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return _basculaMal('espera', 'El servidor está ocupado. Inténtalo otra vez.');
  var claves;
  try {
    var props = PropertiesService.getScriptProperties(), ahora = Date.now();
    if (ahora - Number(props.getProperty('BASCULA_CORREO') || 0) < 5 * 60000) return _basculaMal('espera', 'Ya se han mandado hace un momento. Mira tu correo.');
    claves = BASCULA_PROPS.map(function(k) {
      var c = props.getProperty(k);
      if (!c) { c = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''); props.setProperty(k, c); }
      return c;
    });
    props.setProperty('BASCULA_CORREO', String(ahora));
  } finally { lock.releaseLock(); }
  MailApp.sendEmail(_basculaCorreo(), 'TraceQueso: claves de las básculas para los nombres',
    'Con esto cada báscula coge sola los nombres marcados en ACCESO EXPEDICIONES.\n\n'
    + 'Báscula NUEVA:\n' + claves[0] + '\n\n'
    + 'Báscula ANTIGUA:\n' + claves[1] + '\n\n'
    + 'Cada clave va solo en su báscula. No las reenvíes ni las pegues en ningún chat.');
  return { ok: true };
}
