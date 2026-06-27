/**
 * DESPENSA — Apps Script (backend de lectura/escritura sobre Google Sheets)
 * ------------------------------------------------------------------------
 * Hoja: "Despensa"  (id 16tLdNjvDHgQnCiVdMeHAjjHzOoBEVndrH2IYnlvQqkI)
 *
 * PRIMER USO:
 *   1) Ejecuta una vez la función  setup()  -> crea las pestañas productos y lotes.
 *   2) Implementa como aplicación web (Implementar > Nueva implementación > App web):
 *        - Ejecutar como: Yo
 *        - Quién tiene acceso: Cualquier usuario
 *      Copia la URL /exec: es la que usará la app.
 *
 * SEGURIDAD: todas las llamadas deben incluir  ?key=API_KEY  (o key en el body).
 *   Cambia API_KEY por la tuya si quieres. NO la compartas.
 */

var API_KEY = 'd3sp_7f3a9c2e8b1d4f60a5c7e9d2b8a1f4c6';

var SHEET_PRODUCTOS = 'productos';
var SHEET_LOTES = 'lotes';
var SHEET_FAMILIAS = 'familias';

var COLS_PRODUCTOS = ['barcode', 'nombre', 'marca', 'foto', 'stock_minimo', 'unidad', 'familia'];
var COLS_LOTES = ['id', 'barcode', 'caducidad', 'cantidad', 'fecha_alta', 'consumido'];
var COLS_FAMILIAS = ['familia'];

// Familias por defecto (se siembran solo si la pestaña 'familias' está vacía).
// Edítalas a mano en la pestaña 'familias' cuando quieras; la app las lee de ahí.
var DEFAULT_FAMILIAS = [
  'Lácteos y huevos', 'Bebidas', 'Despensa/Secos', 'Conservas',
  'Aceite y salsas', 'Desayuno y dulces', 'Snacks', 'Congelados',
  'Frescos (fruta/verdura)', 'Carne y pescado', 'Higiene y limpieza',
  'Mascotas', 'Otros'
];

/* ====================================================================== */
/*  SETUP — crear pestañas y cabeceras (ejecutar UNA vez)                  */
/* ====================================================================== */
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  crearHoja_(ss, SHEET_PRODUCTOS, COLS_PRODUCTOS);
  crearHoja_(ss, SHEET_LOTES, COLS_LOTES);
  crearHoja_(ss, SHEET_FAMILIAS, COLS_FAMILIAS);
  seedFamilias_(ss);

  // Borra la pestaña por defecto "Hoja 1"/"Sheet1" si sigue vacía
  ['Hoja 1', 'Hoja1', 'Sheet1'].forEach(function (n) {
    var h = ss.getSheetByName(n);
    if (h && ss.getSheets().length > 1 && h.getLastRow() <= 1) ss.deleteSheet(h);
  });
  formatearColumnas();
  SpreadsheetApp.flush();
  return 'OK: pestañas productos, lotes y familias listas.';
}

/** Siembra las familias por defecto solo si la pestaña 'familias' no tiene datos. */
function seedFamilias_(ss) {
  var sh = ss.getSheetByName(SHEET_FAMILIAS);
  if (!sh || sh.getLastRow() > 1) return;   // ya tiene datos -> no tocar
  var filas = DEFAULT_FAMILIAS.map(function (f) { return [f]; });
  sh.getRange(2, 1, filas.length, 1).setValues(filas);
}

function crearHoja_(ss, nombre, cabeceras) {
  var sh = ss.getSheetByName(nombre);
  if (!sh) sh = ss.insertSheet(nombre);
  sh.getRange(1, 1, 1, cabeceras.length).setValues([cabeceras]).setFontWeight('bold');
  sh.setFrozenRows(1);
  sh.autoResizeColumns(1, cabeceras.length);
  return sh;
}

/**
 * Fuerza a TEXTO (formato '@') las columnas que no deben tratarse como números/fechas:
 * códigos de barras (para no perder ceros a la izquierda), ids y fechas en yyyy-MM-dd.
 * Es idempotente: se puede ejecutar las veces que haga falta.
 */
function formatearColumnas() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var p = ss.getSheetByName(SHEET_PRODUCTOS);
  if (p) p.getRange('A2:A').setNumberFormat('@');          // barcode
  var l = ss.getSheetByName(SHEET_LOTES);
  if (l) {
    l.getRange('A2:A').setNumberFormat('@');                // id
    l.getRange('B2:B').setNumberFormat('@');                // barcode
    l.getRange('C2:C').setNumberFormat('@');                // caducidad
    l.getRange('E2:E').setNumberFormat('@');                // fecha_alta
  }
  return 'OK: columnas barcode/id/fechas formateadas como texto.';
}

/* ====================================================================== */
/*  WEB API                                                                */
/* ====================================================================== */
function doGet(e) {
  return manejar_(e, false);
}
function doPost(e) {
  return manejar_(e, true);
}

function manejar_(e, esPost) {
  try {
    var params = (e && e.parameter) ? e.parameter : {};
    var body = {};
    if (esPost && e.postData && e.postData.contents) {
      try { body = JSON.parse(e.postData.contents); } catch (err) { body = {}; }
    }
    // La key puede venir en query (?key=) o en el body
    var key = params.key || body.key || '';
    if (key !== API_KEY) return json_({ ok: false, error: 'unauthorized' });

    var action = params.action || body.action || '';

    switch (action) {
      // --- lecturas ---
      case 'productos':   return json_({ ok: true, data: leerHoja_(SHEET_PRODUCTOS) });
      case 'lotes':       return json_({ ok: true, data: leerLotes_(params.incluir_consumidos === '1') });
      case 'producto':    return json_({ ok: true, data: buscarProducto_(params.barcode || body.barcode) });
      case 'familias':    return json_({ ok: true, data: leerFamilias_() });
      case 'despensa':    return json_({ ok: true, data: despensa_() });
      case 'avisos':      return json_({ ok: true, data: avisos_(parseInt(params.dias || body.dias || '7', 10)) });

      // --- escrituras ---
      case 'add_lote':         return json_(addLote_(body));
      case 'upsert_producto':  return json_(upsertProducto_(body));
      case 'consumir':         return json_(consumir_(body));
      case 'set_stock_minimo': return json_(setStockMinimo_(body));

      default:
        return json_({ ok: false, error: 'accion_desconocida', action: action });
    }
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

/* ====================================================================== */
/*  LECTURAS                                                               */
/* ====================================================================== */
function leerHoja_(nombre) {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(nombre);
  if (!sh || sh.getLastRow() < 2) return [];
  var rango = sh.getDataRange().getValues();
  var cabeceras = rango[0];
  var filas = [];
  for (var i = 1; i < rango.length; i++) {
    var obj = {};
    for (var c = 0; c < cabeceras.length; c++) {
      obj[cabeceras[c]] = normalizarCelda_(cabeceras[c], rango[i][c]);
    }
    filas.push(obj);
  }
  return filas;
}

function leerLotes_(incluirConsumidos) {
  var lotes = leerHoja_(SHEET_LOTES);
  if (incluirConsumidos) return lotes;
  return lotes.filter(function (l) { return String(l.consumido).toUpperCase() !== 'SI'; });
}

function buscarProducto_(barcode) {
  if (!barcode) return null;
  var p = leerHoja_(SHEET_PRODUCTOS).filter(function (x) {
    return String(x.barcode) === String(barcode);
  });
  return p.length ? p[0] : null;
}

/** Lista de familias (nombres) desde la pestaña 'familias'. */
function leerFamilias_() {
  return leerHoja_(SHEET_FAMILIAS)
    .map(function (r) { return r.familia; })
    .filter(function (f) { return String(f).trim() !== ''; });
}

/** Vista agrupada: cada producto con su stock total y sus lotes activos. */
function despensa_() {
  var productos = leerHoja_(SHEET_PRODUCTOS);
  var lotes = leerLotes_(false);
  return productos.map(function (p) {
    var suyos = lotes.filter(function (l) { return String(l.barcode) === String(p.barcode); })
      .sort(function (a, b) { return String(a.caducidad).localeCompare(String(b.caducidad)); });
    var stock = suyos.reduce(function (s, l) { return s + (Number(l.cantidad) || 0); }, 0);
    return {
      barcode: p.barcode,
      nombre: p.nombre,
      marca: p.marca,
      foto: p.foto,
      unidad: p.unidad,
      familia: p.familia || 'Otros',
      stock_minimo: Number(p.stock_minimo) || 0,
      stock: stock,
      lotes: suyos
    };
  });
}

/** Avisos: lotes que caducan en <= dias y productos por debajo del stock mínimo. */
function avisos_(dias) {
  if (!dias && dias !== 0) dias = 7;
  var hoy = new Date(); hoy.setHours(0, 0, 0, 0);
  var limite = new Date(hoy.getTime() + dias * 24 * 60 * 60 * 1000);

  var lotes = leerLotes_(false);
  var productos = leerHoja_(SHEET_PRODUCTOS);
  var nombrePorBarcode = {};
  productos.forEach(function (p) { nombrePorBarcode[String(p.barcode)] = p.nombre; });

  var caducan = lotes.filter(function (l) {
    var d = parsearFecha_(l.caducidad);
    return d && d <= limite;
  }).map(function (l) {
    var d = parsearFecha_(l.caducidad);
    return {
      id: l.id, barcode: l.barcode,
      nombre: nombrePorBarcode[String(l.barcode)] || l.barcode,
      caducidad: l.caducidad, cantidad: Number(l.cantidad) || 0,
      dias_restantes: Math.round((d - hoy) / (24 * 60 * 60 * 1000))
    };
  }).sort(function (a, b) { return a.dias_restantes - b.dias_restantes; });

  var stockPorBarcode = {};
  lotes.forEach(function (l) {
    var k = String(l.barcode);
    stockPorBarcode[k] = (stockPorBarcode[k] || 0) + (Number(l.cantidad) || 0);
  });
  var stockBajo = productos.filter(function (p) {
    var min = Number(p.stock_minimo) || 0;
    if (min <= 0) return false;
    return (stockPorBarcode[String(p.barcode)] || 0) < min;
  }).map(function (p) {
    return {
      barcode: p.barcode, nombre: p.nombre,
      stock: stockPorBarcode[String(p.barcode)] || 0,
      stock_minimo: Number(p.stock_minimo) || 0
    };
  });

  return { dias: dias, caducan: caducan, stock_bajo: stockBajo };
}

/* ====================================================================== */
/*  ESCRITURAS  (con bloqueo para evitar colisiones)                       */
/* ====================================================================== */
function addLote_(body) {
  return conLock_(function () {
    var barcode = String(body.barcode || '').trim();
    if (!barcode) return { ok: false, error: 'falta_barcode' };

    // Crea el producto si no existe (autoaprendizaje de la despensa)
    var prod = buscarProducto_(barcode);
    var creadoProducto = false;
    if (!prod) {
      upsertProducto_({
        barcode: barcode, nombre: body.nombre || '', marca: body.marca || '',
        foto: body.foto || '', stock_minimo: body.stock_minimo || 0,
        unidad: body.unidad || '', familia: body.familia || ''
      });
      creadoProducto = true;
    }

    var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_LOTES);
    var id = 'L' + new Date().getTime();
    var fila = {
      id: id,
      barcode: barcode,
      caducidad: body.caducidad || '',
      cantidad: Number(body.cantidad) || 1,
      fecha_alta: hoyISO_(),
      consumido: 'NO'
    };
    appendFila_(sh, COLS_LOTES, fila, ['id', 'barcode', 'caducidad', 'fecha_alta']);
    return { ok: true, lote: fila, producto_creado: creadoProducto };
  });
}

function upsertProducto_(body) {
  return conLock_(function () {
    var barcode = String(body.barcode || '').trim();
    if (!barcode) return { ok: false, error: 'falta_barcode' };

    var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_PRODUCTOS);
    var valores = sh.getDataRange().getValues();
    var idxBarcode = COLS_PRODUCTOS.indexOf('barcode');
    var filaEncontrada = -1;
    for (var i = 1; i < valores.length; i++) {
      if (String(valores[i][idxBarcode]) === barcode) { filaEncontrada = i; break; }
    }

    var nuevo = {
      barcode: barcode,
      nombre: body.nombre, marca: body.marca, foto: body.foto,
      stock_minimo: body.stock_minimo, unidad: body.unidad, familia: body.familia
    };

    if (filaEncontrada === -1) {
      // alta
      appendFila_(sh, COLS_PRODUCTOS, nuevo, ['barcode']);
      return { ok: true, accion: 'creado', barcode: barcode };
    } else {
      // actualización: solo cambia los campos enviados (no borra los no enviados)
      var rowNum = filaEncontrada + 1;
      COLS_PRODUCTOS.forEach(function (c, col) {
        if (c === 'barcode') return;
        if (nuevo[c] !== undefined && nuevo[c] !== null && nuevo[c] !== '') {
          sh.getRange(rowNum, col + 1).setValue(nuevo[c]);
        }
      });
      return { ok: true, accion: 'actualizado', barcode: barcode };
    }
  });
}

/** Consumir un lote: resta cantidad; si llega a 0 se marca como consumido. */
function consumir_(body) {
  return conLock_(function () {
    var id = String(body.id || '').trim();
    if (!id) return { ok: false, error: 'falta_id' };

    var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_LOTES);
    var valores = sh.getDataRange().getValues();
    var idxId = COLS_LOTES.indexOf('id');
    var idxCant = COLS_LOTES.indexOf('cantidad');
    var idxCons = COLS_LOTES.indexOf('consumido');

    for (var i = 1; i < valores.length; i++) {
      if (String(valores[i][idxId]) === id) {
        var rowNum = i + 1;
        var actual = Number(valores[i][idxCant]) || 0;
        var resta = (body.cantidad === undefined || body.cantidad === null)
          ? actual                      // sin cantidad -> consumir entero
          : Number(body.cantidad);
        var nueva = Math.max(0, actual - resta);
        sh.getRange(rowNum, idxCant + 1).setValue(nueva);
        if (nueva <= 0) sh.getRange(rowNum, idxCons + 1).setValue('SI');
        return { ok: true, id: id, cantidad: nueva, consumido: nueva <= 0 };
      }
    }
    return { ok: false, error: 'lote_no_encontrado', id: id };
  });
}

function setStockMinimo_(body) {
  return upsertProducto_({ barcode: body.barcode, stock_minimo: body.stock_minimo });
}

/* ====================================================================== */
/*  UTILIDADES                                                             */
/* ====================================================================== */
function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Añade una fila respetando el tipo: las columnas en colsTexto se guardan como
 * TEXTO (formato '@' + String) para no perder ceros a la izquierda ni convertir
 * códigos de barras a número. El resto se guarda tal cual (números siguen números).
 * Debe llamarse dentro de un lock (usa getLastRow tras calcular la fila nueva).
 */
function appendFila_(sh, cols, obj, colsTexto) {
  var row = sh.getLastRow() + 1;
  // 1) marca como texto las celdas que lo necesiten ANTES de escribir
  colsTexto.forEach(function (c) {
    var i = cols.indexOf(c);
    if (i >= 0) sh.getRange(row, i + 1).setNumberFormat('@');
  });
  // 2) escribe la fila, forzando String en las columnas de texto
  var valores = cols.map(function (c) {
    var v = (obj[c] === undefined || obj[c] === null) ? '' : obj[c];
    return (colsTexto.indexOf(c) >= 0) ? String(v) : v;
  });
  sh.getRange(row, 1, 1, cols.length).setValues([valores]);
  return row;
}

/**
 * UTILIDAD DE EDITOR (no API): borra todas las filas de datos dejando las
 * cabeceras, y reaplica el formato de texto. Útil para empezar de cero.
 */
function limpiarTodo() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  [SHEET_PRODUCTOS, SHEET_LOTES].forEach(function (n) {
    var sh = ss.getSheetByName(n);
    if (sh && sh.getLastRow() > 1) sh.deleteRows(2, sh.getLastRow() - 1);
  });
  formatearColumnas();
  SpreadsheetApp.flush();
  return 'OK: datos borrados, cabeceras intactas.';
}

function conLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return fn(); }
  finally { lock.releaseLock(); }
}

function hoyISO_() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
}

/** Devuelve un Date (a medianoche) a partir de un valor de celda fecha/string, o null. */
function parsearFecha_(v) {
  if (!v) return null;
  if (Object.prototype.toString.call(v) === '[object Date]') {
    var d0 = new Date(v.getTime()); d0.setHours(0, 0, 0, 0); return d0;
  }
  var s = String(v).trim();
  var m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);          // yyyy-mm-dd
  if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
  m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})/);            // dd/mm/yyyy
  if (m) return new Date(+m[3], +m[2] - 1, +m[1]);
  var d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

/** Normaliza celdas: las fechas (caducidad/fecha_alta) salen como yyyy-MM-dd. */
function normalizarCelda_(cabecera, valor) {
  if (valor === null || valor === undefined) return '';
  if ((cabecera === 'caducidad' || cabecera === 'fecha_alta') &&
      Object.prototype.toString.call(valor) === '[object Date]') {
    return Utilities.formatDate(valor, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  }
  return valor;
}
