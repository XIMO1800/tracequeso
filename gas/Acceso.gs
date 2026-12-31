// ══════════════════════════════════════════════════════════════════════════
// ACCESO: EL PIN SE COMPRUEBA AQUÍ, EN EL SERVIDOR  (26/12/2026, API 53)
// ──────────────────────────────────────────────────────────────────────────
// Hasta ahora «tipo=operarios» entrega la lista con los PIN y cada aparato
// comprueba el suyo. Esto es el paso 1 para dejar de hacerlo: el aparato manda
// nombre y PIN, y el servidor contesta si vale, los permisos de ESA persona y
// una llave para ese aparato. Ninguna respuesta de este archivo lleva un PIN.
//
// «tipo=operarios» está cerrada desde la API 66 (ver ACCESO_LISTA_ABIERTA).
//
// POST { _SHEET:'ACCESO', accion, ... }
//   entrar   nombre, pin, aparato → { ok, usuario, llave }
//   revisar  llave                → { ok, usuario }         ¿sigue valiendo?
//   equipo   llave                → { ok, data:[{n, rol}] } nombres y roles
//   candado  llave, pin           → { ok, usuario }         ¿de quién es este PIN?
//   nombres                       → { ok, data:[nombre] }   para el desplegable
// Si no vale: { ok:false, motivo, error }. Motivos: 'pin' (nombre o PIN mal),
// 'espera' (demasiados fallos, con minutos), 'ocupado' (reintentar), 'fuera' (ya
// no está en la hoja), 'cambiado' (su PIN es otro) y 'llave' (llave no válida).
//
// La llave va firmada con un secreto que solo está en las propiedades del
// script. Deja de valer sola si se quita a la persona de LISTADO OPERARIOS o se
// le cambia el PIN. Para anular todas a la vez: borrar ACCESO_SECRETO.
//
// OJO: no volver a una versión anterior a la API 53 cuando los móviles ya usen
// esto. El servidor viejo no conoce 'ACCESO' y apuntaría una fila en REGISTRO TOTAL.
// ══════════════════════════════════════════════════════════════════════════
// (API 66) INTERRUPTOR de la lista antigua con los PIN. Para volver a abrirla: true.
var ACCESO_LISTA_ABIERTA = false;
var ACCESO_FALLOS       = 5;    // fallos seguidos antes de hacer esperar
var ACCESO_ESPERA_MIN   = 15;
var ACCESO_FALLOS_DIA   = 30;   // a partir de aquí la espera es de una hora y se avisa a Joaquín
var ACCESO_ESPERA_LARGA = 60;

function gestionarAcceso(p) {
  var r;
  try { r = _accesoResponder(p || {}); }
  catch (e) { r = { ok: false, motivo: 'ocupado', error: 'No se ha podido comprobar. Inténtalo otra vez.' }; }
  r.apiVer = API_VERSION;
  return ContentService.createTextOutput(JSON.stringify(r)).setMimeType(ContentService.MimeType.JSON);
}

function _accesoResponder(p) {
  var lista = leerOperarios();
  if (!lista.length) return { ok: false, motivo: 'ocupado', error: 'No se ha podido leer la lista de operarios.' };

  if (p.accion === 'nombres') return { ok: true, data: lista.map(function(u) { return u.n; }) };

  if (p.accion === 'entrar') {
    var u = _accesoBuscar(lista, p.nombre);
    if (!u) return _accesoMal();
    var malo = _accesoIntento(u.n, function() { return _accesoPinVale(u, p.pin); });
    if (malo) return malo;
    return { ok: true, usuario: _accesoSinPin(u), llave: _accesoLlave(u, p.aparato) };
  }

  // Lo demás, solo con llave.
  var v = _accesoDeLlave(lista, p.llave);
  if (!v.ok) return v;
  if (p.accion === 'revisar') return { ok: true, usuario: _accesoSinPin(v.u) };
  if (p.accion === 'equipo')  return { ok: true, data: lista.map(function(x) { return { n: x.n, rol: x.rol }; }) };
  if (p.accion === 'candado') {
    var de = null;
    var mal = _accesoIntento('CANDADO ' + v.u.n, function() {
      de = lista.filter(function(x) { return _accesoPinVale(x, p.pin); })[0] || null;
      return !!de;
    });
    return mal || { ok: true, usuario: { n: de.n, rol: de.rol } };
  }
  return { ok: false, motivo: 'llave', error: 'Petición desconocida.' };
}

function _accesoMal() { return { ok: false, motivo: 'pin', error: 'Nombre o PIN incorrecto.' }; }

function _accesoNombre(n) { return String(n || '').trim().toUpperCase(); }

function _accesoBuscar(lista, nombre) {
  var k = _accesoNombre(nombre);
  return k ? (lista.filter(function(u) { return _accesoNombre(u.n) === k; })[0] || null) : null;
}

// Una casilla de PIN vacía en la hoja no deja entrar a nadie.
function _accesoPinVale(u, pin) {
  pin = String(pin === undefined || pin === null ? '' : pin).trim();
  return pin !== '' && String(u.pin) === pin;
}

function _accesoSinPin(u) {
  var o = {};
  Object.keys(u).forEach(function(k) { if (k !== 'pin') o[k] = u[k]; });
  return o;
}

// ── LÍMITE DE INTENTOS ──
// Comprobar y contar van dentro del candado: sin él, muchos intentos a la vez se
// saltarían el límite. Por eso, si no se consigue el candado, no se comprueba.
// Devuelve null si ha acertado, o la respuesta de error.
function _accesoIntento(quien, acierta) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return { ok: false, motivo: 'ocupado', error: 'El servidor está ocupado. Inténtalo otra vez.' };
  var avisar = 0, res = null;
  try {
    var props = PropertiesService.getScriptProperties(), k = 'ACCESO_F_' + _accesoNombre(quien);
    var ahora = Date.now(), hoy = Utilities.formatDate(new Date(ahora), 'Europe/Madrid', 'yyyy-MM-dd');
    var antes = props.getProperty(k), f = null;
    try { f = JSON.parse(antes || 'null'); } catch (e) {}
    f = f || { n: 0, hasta: 0, dia: hoy, total: 0 };
    if (f.dia !== hoy) { f.dia = hoy; f.total = 0; }
    if (f.hasta > ahora) {
      var min = Math.ceil((f.hasta - ahora) / 60000);
      return { ok: false, motivo: 'espera', minutos: min, error: 'Demasiados intentos. Espera ' + min + ' min.' };
    }
    if (acierta()) {
      f.n = 0; f.hasta = 0;       // los fallos del día se conservan: acertar no los perdona
    } else {
      f.n++; f.total++;
      if (f.n >= ACCESO_FALLOS) {
        f.n = 0;
        f.hasta = ahora + (f.total >= ACCESO_FALLOS_DIA ? ACCESO_ESPERA_LARGA : ACCESO_ESPERA_MIN) * 60000;
      }
      if (f.total === ACCESO_FALLOS_DIA) avisar = f.total;
      res = _accesoMal();
    }
    if (antes || res) props.setProperty(k, JSON.stringify(f));
  } finally { lock.releaseLock(); }
  if (avisar) {
    try {
      MailApp.sendEmail(CORREO_AVISO_TIERNOS, 'TraceQueso: muchos PIN fallidos (' + quien + ')',
        'Hoy se ha fallado ' + avisar + ' veces el PIN de «' + quien + '».\n\n'
        + 'Si no ha sido esa persona, alguien puede estar probando PIN. TraceQueso ya le hace esperar una hora cada '
        + ACCESO_FALLOS + ' fallos.');
    } catch (e) {}
  }
  return res;
}

// ── LLAVES ──
function _accesoSecreto() {
  var props = PropertiesService.getScriptProperties(), s = props.getProperty('ACCESO_SECRETO');
  if (s) return s;
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw new Error('ocupado');
  try {
    s = props.getProperty('ACCESO_SECRETO');
    if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); props.setProperty('ACCESO_SECRETO', s); }
  } finally { lock.releaseLock(); }
  return s;
}

function _accesoFirma(txt) {
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(txt, _accesoSecreto(), Utilities.Charset.UTF_8));
}

// Cambia si cambia el PIN; sin el secreto no sirve para averiguarlo.
function _accesoHuella(u) { return _accesoFirma('PIN|' + _accesoNombre(u.n) + '|' + u.pin).slice(0, 16); }

function _accesoLlave(u, aparato) {
  var datos = Utilities.base64EncodeWebSafe(JSON.stringify({
    n: u.n, h: _accesoHuella(u), a: String(aparato || '').slice(0, 60), t: Date.now()
  }), Utilities.Charset.UTF_8);
  return datos + '.' + _accesoFirma('LLAVE|' + datos);
}

function _accesoDeLlave(lista, llave) {
  var mala = { ok: false, motivo: 'llave', error: 'Hay que volver a entrar con el PIN.' };
  var t = String(llave || '').split('.');
  if (t.length !== 2 || _accesoFirma('LLAVE|' + t[0]) !== t[1]) return mala;
  var d;
  try { d = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(t[0])).getDataAsString('UTF-8')); } catch (e) { return mala; }
  var u = _accesoBuscar(lista, d.n);
  if (!u) return { ok: false, motivo: 'fuera', error: 'Usuario dado de baja.' };
  if (!u.pin || _accesoHuella(u) !== d.h) return { ok: false, motivo: 'cambiado', error: 'Tu PIN ha cambiado: entra con el nuevo.' };
  return { ok: true, u: u };
}

// ── CUÁNTO SE USA TODAVÍA LA LISTA ANTIGUA  (28/12/2026, API 57) ──
// Solo un número por día y la hora de la última vez: ni nombres ni aparatos. Sirve
// para saber si quedan móviles sin la v739 antes de cerrar «tipo=operarios».
// Es aproximado: dos peticiones a la vez pueden contar como una. Un móvil viejo
// abierto pregunta cada 5 minutos, así que el número no es el de móviles.
// Se consulta con ?tipo=usoLista. Quitarlo todo cuando la lista esté cerrada.
function _accesoContarLista() {
  try {
    var props = PropertiesService.getScriptProperties(), ahora = new Date();
    var u = JSON.parse(props.getProperty('ACCESO_USO_LISTA') || '{}');
    var dia = Utilities.formatDate(ahora, 'Europe/Madrid', 'yyyy-MM-dd');
    u[dia] = { n: ((u[dia] && u[dia].n) || 0) + 1, ult: Utilities.formatDate(ahora, 'Europe/Madrid', 'HH:mm') };
    Object.keys(u).sort().slice(0, -14).forEach(function(k) { delete u[k]; });
    props.setProperty('ACCESO_USO_LISTA', JSON.stringify(u));
  } catch (e) {}   // contar nunca puede impedir que alguien entre
}

function accesoUsoLista() {
  var u = {};
  try { u = JSON.parse(PropertiesService.getScriptProperties().getProperty('ACCESO_USO_LISTA') || '{}'); } catch (e) {}
  var dias = Object.keys(u).sort().reverse();
  return 'Veces que se ha pedido la lista antigua de operarios\n\n' + (dias.length
    ? dias.map(function(d) { return d.split('-').reverse().join('/') + ': ' + u[d].n + ' (la última a las ' + u[d].ult + ')'; }).join('\n')
    : 'Ninguna desde que se cuenta (28/12/2026).');
}
