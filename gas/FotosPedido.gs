// ══════════════════════════════════════════════════════════════════════════
// FOTOS DE LOS PEDIDOS DE EXPEDICIONES  (28/12/2026, API 54)
// ──────────────────────────────────────────────────────────────────────────
// Joaquín, 28/12: al hacer la primera caja se le hace una foto (etiqueta de la
// caja, queso con su lote, nutricional) y se ve al abrir el pedido en la
// oficina, en lugar de guardar la etiqueta de papel. En pruebas, solo él.
//
// Las fotos llevan el nombre del cliente, así que TODO va con una clave propia,
// también mirar. No sirve el PIN, porque «tipo=operarios» todavía los entrega.
// La clave se crea aquí la primera vez, se guarda en las propiedades del script
// (FOTOS_CLAVE) y solo sale por correo: a Joaquín y, si él lo manda, a Irene. Nunca en el repositorio ni en
// una respuesta. Para cambiarla: borrar FOTOS_CLAVE y volver a pedirla.
//
// Se guardan en «Fotos expediciones», carpeta privada del Drive, con el nombre
//   pedido-<número>-l<artículo o línea>-<AAAAMMDD-HHMMSS>-<id>.jpg
// El nombre lleva todos los datos: no se toca ninguna hoja, ni hace falta candado.
//
// POST { _SHEET:'FOTO_PEDIDO', accion, clave, ... }
//   pedir                                       → manda la clave por correo (sin clave)
//   probar                                      → { ok }
//   mandar                                      → { ok }   manda a Irene el enlace de la oficina (API 55)
//   subir    pedido, linea, cuando, id, operario, b64, revisa → { ok, id }   repetible sin duplicar; revisa: el móvil va a pedir la revisión (API 62)
//   listar                                      → { ok, data:[{id, nombre, quien, bytes, rev?}] }
//   leer     id                                 → { ok, b64 }
//   corregir id, pedido, linea                  → { ok, nombre }
//   quitar   id, o los mismos datos con que se subió (pedido, linea, cuando, u) → { ok }   a la papelera de Drive (30 días)
//   revision id, rev                            → { ok, rev }   lo que ha dicho la IA de esa foto (API 58)
//   revisado id, t, quien, nota | quita         → { ok, rev }   alguien de la oficina ha mirado la foto; t = 0 si la IA no la ha visto (API 58 y 61)
// Si no: { ok:false, motivo, error }. Motivos: 'clave', 'espera', 'dato', 'error'.
//
// OJO: no volver a una versión anterior a la API 54 con el móvil v740 o posterior:
// el servidor viejo no conoce 'FOTO_PEDIDO' y apuntaría una fila en REGISTRO TOTAL.
// ══════════════════════════════════════════════════════════════════════════
// Joaquín, 28/12: el enlace de la oficina, también para Irene (lo usan ella y Belén).
// El destinatario está fijo aquí y nunca se puede poner desde fuera.
var FOTOS_CORREO_OFICINA = 'irene@quesoselhidalgo.com';
var FOTOS_DIAS      = 120;               // lo que se enseña en la lista; las fotos no se borran
var FOTOS_MAX_BYTES = 20 * 1024 * 1024;
var FOTOS_WEB       = 'https://ximo1800.github.io/tracequeso/';
var FOTOS_NOMBRE    = /^pedido-([\w.]+)-l(\w*)-(\d{8}-\d{6})-(\w+)\.jpg$/;

function gestionarFotoPedido(p) {
  var r;
  try { r = _fotosResponder(p || {}); }
  catch (e) { r = { ok: false, motivo: 'error', error: 'El servidor no ha podido hacerlo: ' + String(e && e.message || e) }; }
  r.apiVer = API_VERSION;
  return ContentService.createTextOutput(JSON.stringify(r)).setMimeType(ContentService.MimeType.JSON);
}

function _fotosMal(motivo, error) { return { ok: false, motivo: motivo, error: error }; }

function _fotosResponder(p) {
  if (p.accion === 'pedir') return _fotosMandarClave();

  var clave = PropertiesService.getScriptProperties().getProperty('FOTOS_CLAVE');
  if (!clave || String(p.clave || '') !== clave) return _fotosMal('clave', 'La clave de las fotos no vale.');

  if (p.accion === 'probar')   return { ok: true };
  if (p.accion === 'mandar')   return _fotosMandarOficina(clave);
  if (p.accion === 'subir')    return _fotosSubir(p);
  if (p.accion === 'listar')   return _fotosListar();
  if (p.accion === 'leer')     { var f = _fotosFichero(p.id); return f ? { ok: true, b64: Utilities.base64Encode(f.getBlob().getBytes()) } : _fotosMal('dato', 'Esa foto ya no está.'); }
  if (p.accion === 'corregir') return _fotosCorregir(p);
  if (p.accion === 'quitar')   return _fotosQuitar(p);
  if (p.accion === 'revision') return _fotosRevision(p);
  if (p.accion === 'revisado') return _fotosRevisado(p);
  return _fotosMal('dato', 'Petición desconocida.');
}

// Lo puede pedir cualquiera, pero solo le llega a Joaquín, y como mucho cada 5 minutos.
function _fotosMandarClave() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return _fotosMal('espera', 'El servidor está ocupado. Inténtalo otra vez.');
  var clave;
  try {
    var props = PropertiesService.getScriptProperties(), ahora = Date.now();
    if (ahora - Number(props.getProperty('FOTOS_CORREO') || 0) < 5 * 60000) return _fotosMal('espera', 'Ya se ha mandado hace un momento. Mira tu correo.');
    clave = props.getProperty('FOTOS_CLAVE');
    if (!clave) { clave = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''); props.setProperty('FOTOS_CLAVE', clave); }
    props.setProperty('FOTOS_CORREO', String(ahora));
  } finally { lock.releaseLock(); }
  MailApp.sendEmail(CORREO_AVISO_TIERNOS, 'TraceQueso: enlace para las fotos de los pedidos',
    'Abre el enlace una sola vez en cada aparato.\n\n'
    + 'En el móvil:\n' + FOTOS_WEB + '#fotos=' + clave + '\n\n'
    + 'En el ordenador de la oficina:\n' + FOTOS_WEB + 'oficina.html#fotos=' + clave + '\n\n'
    + 'En el ordenador puede salir un aviso de que entres desde TraceQueso: es normal, ya ha quedado conectado.\n\n'
    + 'Si la aplicación no se conecta sola, copia el enlace y pégalo donde lo pide.\n\n'
    + 'Quien tenga este enlace puede ver las fotos: no lo reenvíes.');
  return { ok: true };
}

// Solo desde un aparato que ya tiene la clave.
function _fotosMandarOficina(clave) {
  var props = PropertiesService.getScriptProperties(), ahora = Date.now();
  if (ahora - Number(props.getProperty('FOTOS_CORREO_OFI') || 0) < 2 * 60000) return _fotosMal('espera', 'Ya se ha mandado hace un momento.');
  MailApp.sendEmail(FOTOS_CORREO_OFICINA, 'TraceQueso: abre este enlace para ver las fotos de los pedidos',
    'Hola, Irene:\n\n'
    + 'Abre este enlace en tu ordenador, con el mismo navegador en el que usas TraceQueso:\n\n'
    + FOTOS_WEB + 'oficina.html#fotos=' + clave + '\n\n'
    + 'Tiene que salir «Fotos conectadas». Solo hay que hacerlo una vez en cada ordenador: Belén, en el suyo.\n\n'
    + 'Si se abre en otro navegador, copia el enlace y pégalo en el de TraceQueso.\n\n'
    + 'No lo reenvíes fuera de la oficina: quien lo tenga puede ver las fotos.\n\n'
    + 'Lo manda Joaquín desde TraceQueso.');
  props.setProperty('FOTOS_CORREO_OFI', String(ahora));
  return { ok: true };
}

function _fotosCarpeta() {
  var props = PropertiesService.getScriptProperties(), id = props.getProperty('FOTOS_CARPETA');
  if (id) return id;
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw new Error('ocupado, inténtalo otra vez');
  try {
    id = props.getProperty('FOTOS_CARPETA');
    if (!id) { id = DriveApp.createFolder('Fotos expediciones').getId(); props.setProperty('FOTOS_CARPETA', id); }
  } finally { lock.releaseLock(); }
  return id;
}

// Solo ficheros de esa carpeta: con el ID de otro fichero del Drive no se entrega ni se toca nada.
function _fotosFichero(id) {
  id = String(id || '');
  if (!/^[A-Za-z0-9_-]{10,}$/.test(id)) return null;
  var f, carpeta = _fotosCarpeta();
  try { f = DriveApp.getFileById(id); } catch (e) { return null; }
  if (f.isTrashed()) return null;
  var padres = f.getParents();
  while (padres.hasNext()) if (padres.next().getId() === carpeta) return f;
  return null;
}

function _fotosNombre(pedido, linea, cuando, id) {
  var n = 'pedido-' + String(pedido || '').trim() + '-l' + String(linea || '').trim() + '-' + cuando + '-' + id + '.jpg';
  return n.length <= 120 && FOTOS_NOMBRE.test(n) ? n : '';
}

function _fotosSubir(p) {
  var nombre = _fotosNombre(p.pedido, p.linea, p.cuando, p.id);
  if (!nombre) return _fotosMal('dato', 'El número de pedido o el artículo no valen.');
  var b64 = String(p.b64 || '');
  if (b64.slice(0, 3) !== '/9j') return _fotosMal('dato', 'Eso no es una foto.');
  if (b64.length * 0.75 > FOTOS_MAX_BYTES) return _fotosMal('dato', 'La foto pesa demasiado.');
  var carpeta = _fotosCarpeta();
  // El móvil repite el envío si no le llega la respuesta: la misma foto no se guarda dos veces.
  var ya = _fotosPorNombre(carpeta, nombre);
  if (ya.length) return { ok: true, id: ya[0].id };
  var f = DriveApp.getFolderById(carpeta).createFile(Utilities.newBlob(Utilities.base64Decode(b64), 'image/jpeg', nombre));
  var quien = String(p.operario || '').replace(/#/g, '').trim().slice(0, 40);
  // (API 62) Si el móvil va a pedir la revisión, consta desde ya que falta: el resultado puede tardar en llegar o no llegar nunca.
  var falta = p.revisa ? FOTOS_REV + JSON.stringify({ e: 'PENDIENTE', falla: '', t: 1, de: String(p.pedido).trim() + '-l' + String(p.linea || '').trim(), pide: '', mira: [] }) : '';
  if (quien || falta) { try { f.setDescription((quien + ' ' + falta).trim()); } catch (e) {} }
  return { ok: true, id: f.getId() };
}

function _fotosPorNombre(carpeta, nombre) {
  return Drive.Files.list({ q: "'" + carpeta + "' in parents and trashed = false and name = '" + nombre + "'", fields: 'files(id)' }).files || [];
}

// El móvil puede no saber el id de Drive (se subió, pero no le llegó la respuesta): entonces va por el nombre.
// Si ya no está, también vale: se puede repetir sin peligro.
function _fotosQuitar(p) {
  // (API 61) Una que NO COINCIDÍA es parte del historial de la línea (Joaquín, 29/12): desde el móvil no se quita, solo desde su oficina.
  var tira = function(g) { var v = _fotosDesc(g.getDescription()).rev; if (p.jefe || !v || !(v.av || v.e === 'NO COINCIDE')) g.setTrashed(true); };
  var f = _fotosFichero(p.id);
  if (f) tira(f);
  var nombre = p.u ? _fotosNombre(p.pedido, p.linea, p.cuando, p.u) : '';
  if (nombre) _fotosPorNombre(_fotosCarpeta(), nombre).forEach(function(x) { var g = _fotosFichero(x.id); if (g) tira(g); });
  return { ok: true };
}

function _fotosListar() {
  var desde = new Date(Date.now() - FOTOS_DIAS * 864e5).toISOString(), o = [], pag = null, r;
  do {
    r = Drive.Files.list({
      q: "'" + _fotosCarpeta() + "' in parents and trashed = false and createdTime > '" + desde + "'",
      orderBy: 'createdTime desc', pageSize: 1000, pageToken: pag || undefined,
      fields: 'nextPageToken, files(id, name, description, size)'
    });
    (r.files || []).forEach(function(f) { if (FOTOS_NOMBRE.test(f.name)) {
      var d = _fotosDesc(f.description), x = { id: f.id, nombre: f.name, quien: d.quien, bytes: Number(f.size) || 0 };
      if (d.rev) x.rev = d.rev;
      o.push(x);
    } });
    pag = r.nextPageToken;
  } while (pag && o.length < 10000);
  return { ok: true, data: o };
}

function _fotosCorregir(p) {
  var f = _fotosFichero(p.id), m = f && FOTOS_NOMBRE.exec(f.getName());
  if (!m) return _fotosMal('dato', 'Esa foto ya no está.');
  var nombre = _fotosNombre(p.pedido, p.linea, m[3], m[4]);
  if (!nombre) return _fotosMal('dato', 'El número de pedido o el artículo no valen.');
  f.setName(nombre);
  return { ok: true, nombre: nombre };
}

// ── (API 58) Lo que ha dicho la IA de cada foto ──
// La revisión la hace el Apps Script de Expediciones y la piden el móvil o la oficina; aquí solo se guarda, en la
// descripción del fichero, detrás del nombre de quien hizo la foto: «<quién> #REV {…}». Así va siempre con SU foto,
// aunque se cambie de línea. «de» es dónde estaba al revisarla: si ya no está ahí, la oficina la da por SIN COMPROBAR.
var FOTOS_REV = '#REV ';
var FOTOS_REV_ESTADOS = ['BIEN', 'NO COINCIDE', 'FALTA VER', 'SIN COMPROBAR'];

function _fotosDesc(t) {
  t = String(t || '');
  var i = t.indexOf(FOTOS_REV), rev = null;
  if (i >= 0) { try { rev = JSON.parse(t.slice(i + FOTOS_REV.length)); } catch (e) {} t = t.slice(0, i); }
  return { quien: t.trim(), rev: rev };
}

// Cambia la revisión de una foto con candado, para que la IA y un «revisado» no se pisen.
function _fotosCambiaRev(id, cambia) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return _fotosMal('espera', 'El servidor está ocupado. Inténtalo otra vez.');
  try {
    var f = _fotosFichero(id);
    if (!f) return _fotosMal('dato', 'Esa foto ya no está.');
    var m = FOTOS_NOMBRE.exec(f.getName()), d = _fotosDesc(f.getDescription()), n = cambia(d.rev, m ? m[1] + '-l' + m[2] : '');
    if (n.error) return _fotosMal('dato', n.error);
    if (n.rev !== d.rev) f.setDescription((d.quien + ' ' + FOTOS_REV + JSON.stringify(n.rev)).trim());
    return { ok: true, rev: n.rev };
  } finally { lock.releaseLock(); }
}

function _fotosRevision(p) {
  var x = p.rev || {}, tx = function(v, n) { return String(v == null ? '' : v).slice(0, n); };
  if (FOTOS_REV_ESTADOS.indexOf(x.e) < 0 || !(Number(x.t) > 0)) return _fotosMal('dato', 'La revisión no se entiende.');
  var rev = { e: x.e, falla: tx(x.falla, 160), t: Number(x.t), de: tx(x.de, 60), pide: tx(x.pide, 80), nota: tx(x.nota, 200), ia: tx(x.ia, 20), usd: Number(x.usd) || 0, av: Number(x.av) || 0,
    mira: (Array.isArray(x.mira) ? x.mira : []).slice(0, 12).map(function(m) { m = m || {}; return { que: tx(m.que, 40), r: tx(m.r, 20), queso: tx(m.queso, 60), caja: tx(m.caja, 60) }; }) };
  return _fotosCambiaRev(p.id, function(ya) {
    if (ya && ya.e === 'PENDIENTE') { if (ya.vis && rev.e === 'BIEN') rev.vis = ya.vis; return { rev: rev }; }   // todavía no había nada
    if (ya && ya.t >= rev.t) return { rev: ya };                                        // repetida, o más vieja que la que hay
    if (ya && rev.e === 'SIN COMPROBAR' && ya.e !== rev.e && ya.de === rev.de) return { rev: ya };   // un fallo no borra lo que ya se sabía
    if (ya && ya.de === rev.de) {
      if (ya.av) rev.av = ya.av;                                  // cuándo salió el primer aviso en el móvil: para saber qué se pesó después
      if (ya.vis && rev.e === 'BIEN') rev.vis = ya.vis;
      if (ya.prim || (ya.e !== rev.e && ya.e !== 'SIN COMPROBAR')) rev.prim = ya.prim || { e: ya.e, falla: ya.falla, t: ya.t };   // lo primero que dijo de esta foto
    }
    return { rev: rev };
  });
}

function _fotosRevisado(p) {
  return _fotosCambiaRev(p.id, function(ya, sitio) {
    if (!ya && Number(p.t) === 0 && !p.quita) ya = { e: 'SIN COMPROBAR', falla: 'La IA no la ha mirado.', t: 0, de: sitio, pide: '', mira: [] };
    if (!ya || ya.t !== Number(p.t)) return { error: 'La revisión de esa foto ha cambiado. Vuelve a mirarla.' };
    var n = JSON.parse(JSON.stringify(ya));
    if (p.quita) delete n.vis;
    else n.vis = { n: String(p.quien || '').slice(0, 80), t: Date.now(), nota: String(p.nota || '').slice(0, 160), de: sitio, mal: !!p.mal };   // mal: la IA se equivocó, para no contarlo como fallo del operario
    return { rev: n };
  });
}
