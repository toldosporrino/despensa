/**
 * Despensa v2 — sincronización opcional por unión de movimientos.
 * Instalar en una hoja nueva y privada. No ejecutar sobre el backend v1.
 * Script Properties: SPREADSHEET_ID y SYNC_KEY (clave nueva, larga y aleatoria).
 * El cliente nunca trae una clave incorporada. La API solo acepta POST.
 */
var TAB = 'movimientos_v2';
var MAX_EVENTS = 50000;
var MAX_REQUEST = 15000000;
function setupV2() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('SPREADSHEET_ID');
  var key = props.getProperty('SYNC_KEY');
  if (!id || !key || key.length < 32) throw new Error('Configura SPREADSHEET_ID y SYNC_KEY (32 caracteres mínimo).');
  var ss = SpreadsheetApp.openById(id);
  var sh = ss.getSheetByName(TAB);
  if (!sh) { sh = ss.insertSheet(TAB); sh.getRange(1,1,1,2).setValues([['id','json']]); sh.setFrozenRows(1); }
}
function doPost(e) {
  try {
    var raw = e && e.postData && e.postData.contents;
    if (!raw || raw.length > MAX_REQUEST) return response_({ok:false,error:'invalid_request'});
    var body = JSON.parse(raw);
    var props = PropertiesService.getScriptProperties(), key = props.getProperty('SYNC_KEY');
    if (!key || key.length < 32 || body.key !== key || body.action !== 'sync') return response_({ok:false,error:'unauthorized'});
    var bundle = body.bundle;
    if (!bundle || bundle.format !== 'despensa-ledger' || bundle.version !== 1 || !Array.isArray(bundle.events) || bundle.events.length > MAX_EVENTS) return response_({ok:false,error:'invalid_bundle'});
    var lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      var sh = SpreadsheetApp.openById(props.getProperty('SPREADSHEET_ID')).getSheetByName(TAB);
      if (!sh) return response_({ok:false,error:'not_configured'});
      var n = sh.getLastRow(), old = n > 1 ? sh.getRange(2,1,n-1,2).getValues() : [], map = Object.create(null);
      old.forEach(function(r){ map[String(r[0])] = JSON.parse(r[1]); });
      var additions = [];
      for (var i=0;i<bundle.events.length;i++){
        var ev=bundle.events[i];
        if (!validate_(ev)) return response_({ok:false,error:'invalid_event'});
        if (map[ev.id]) {
          if (canonical_(map[ev.id]) !== canonical_(ev)) return response_({ok:false,error:'conflicting_id'});
        } else {map[ev.id]=ev;additions.push([ev.id,JSON.stringify(ev)]);}
      }
      var events=Object.keys(map).map(function(id){return map[id];});
      if(events.length>MAX_EVENTS || JSON.stringify(events).length>MAX_REQUEST-1000) return response_({ok:false,error:'inventory_limit'});
      if(additions.length){
        var needed=n+additions.length-sh.getMaxRows();
        if(needed>0)sh.insertRowsAfter(sh.getMaxRows(),needed);
        var range=sh.getRange(n+1,1,additions.length,2);
        range.setNumberFormat('@');
        range.setValues(additions);
        SpreadsheetApp.flush();
      }
      return response_({ok:true,bundle:{format:'despensa-ledger',version:1,events:events}});
    }finally{lock.releaseLock();}
  }catch(err){return response_({ok:false,error:'server_error'});}
}
function canonical_(v){
  if(v===null||typeof v!=='object')return JSON.stringify(v);
  if(Array.isArray(v))return '['+v.map(canonical_).join(',')+']';
  return '{'+Object.keys(v).sort().map(function(k){return JSON.stringify(k)+':'+canonical_(v[k]);}).join(',')+'}';
}
function id_(x){return typeof x==='string'&&/^[a-zA-Z0-9:_-]{1,120}$/.test(x);}
function str_(x,max){return typeof x==='string'&&x.length<=max;}
function num_(x,min,max){return typeof x==='number'&&isFinite(x)&&x>=min&&x<=max;}
function optional_(x){return x===null||num_(x,0,1e9);}
function time_(x){return typeof x==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(x)&&!isNaN(Date.parse(x))&&new Date(x).toISOString()===x;}
function date_(x){return typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&!isNaN(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;}
function validate_(e){
  if(!e||!id_(e.id)||!time_(e.at)||JSON.stringify(e).length>12000)return false;
  var p=e.value;
  if(e.kind==='product')return !!p&&id_(p.id)&&str_(p.barcode,120)&&str_(p.nombre,200)&&p.nombre.trim().length>0&&str_(p.marca,200)&&['Agua potable','Agua no potable','Alimentación humana','Alimentación perros','Alimentación gato','Energía y combustible','Higiene','Salud','Herramientas y equipo','Comunicaciones','Otros'].indexOf(p.category)>=0&&str_(p.unit,30)&&p.unit.trim().length>0&&optional_(p.netG)&&optional_(p.drainedG)&&optional_(p.liters)&&optional_(p.kcal100)&&(p.drainedG===null||p.netG===null||p.drainedG<=p.netG)&&['neto','escurrido'].indexOf(p.nutritionBasis)>=0&&['ambiente','frio','desconocido'].indexOf(p.storage)>=0&&num_(p.minimum,0,1e9)&&str_(p.location,200);
  if(e.kind==='lot')return !!p&&id_(p.id)&&id_(p.productId)&&num_(p.quantity,0.000001,1e9)&&time_(p.created)&&['caducidad','preferente','sin_fecha'].indexOf(p.dateType)>=0&&(p.dateType==='sin_fecha'?p.date==='':date_(p.date));
  if(e.kind==='delta')return id_(e.lotId)&&typeof e.delta==='number'&&num_(Math.abs(e.delta),0.000001,1e9)&&str_(e.note,200);
  if(e.kind==='profile')return !!p&&['adults','dogs','cats','waterAdult','waterDogs','waterCats','cooking','hygiene','kcalAdult','dogFoodG','catFoodG','targetDays','margin'].every(function(k){return num_(p[k],0,1e6);})&&p.adults%1===0&&p.dogs%1===0&&p.cats%1===0&&p.targetDays>0&&p.margin<=100;
  return false;
}
function response_(x){return ContentService.createTextOutput(JSON.stringify(x)).setMimeType(ContentService.MimeType.JSON);}
