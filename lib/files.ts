import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import {exportBundle,importBundle} from './store';
import {parseBundle} from './ledger';
export async function shareInventory(){
  if(!FileSystem.cacheDirectory||!(await Sharing.isAvailableAsync()))throw new Error('Compartir no está disponible en este dispositivo.');
  const uri=FileSystem.cacheDirectory+'despensa-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';
  await FileSystem.writeAsStringAsync(uri,JSON.stringify(await exportBundle(),null,2));
  await Sharing.shareAsync(uri,{mimeType:'application/json',dialogTitle:'Compartir inventario Despensa'});
}
export async function chooseInventory(){
  const result=await DocumentPicker.getDocumentAsync({type:['application/json','text/plain','application/octet-stream'],copyToCacheDirectory:true});
  if(result.canceled)return null;
  const asset=result.assets[0];if(asset.size&&asset.size>15_000_000)throw new Error('Archivo demasiado grande.');
  const raw=await FileSystem.readAsStringAsync(asset.uri);
  const bundle=parseBundle(raw);
  return {count:bundle.events.length,apply:()=>importBundle(raw)};
}
export async function shareCsv(){
  if(!FileSystem.cacheDirectory||!(await Sharing.isAvailableAsync()))throw new Error('Compartir no está disponible.');
  const {project}=await import('./ledger');
  const state=project((await exportBundle()).events);
  const escape=(v:unknown)=>{let t=String(v??'');if(/^[=+@\-\t\r]/.test(t))t="'"+t;return '"'+t.replace(/"/g,'""')+'"';};
  const rows=[['Artículo','Categoría','Código','Ubicación','Lote','Fecha','Tipo de fecha','Cantidad','Unidad','Peso neto g/unidad','Peso escurrido g/unidad','Litros/unidad','kcal/100 g','Base energía','Conservación']];
  for(const l of state.lots){const p=state.products.find(p=>p.id===l.productId);if(!p)continue;rows.push([p.nombre,p.category,p.barcode,p.location,l.id,l.date,l.dateType,String(l.stock),p.unit,String(p.netG??''),String(p.drainedG??''),String(p.liters??''),String(p.kcal100??''),p.nutritionBasis,p.storage]);}
  const uri=FileSystem.cacheDirectory+'despensa-inventario-'+Date.now()+'.csv';
  await FileSystem.writeAsStringAsync(uri,'\uFEFF'+rows.map(r=>r.map(escape).join(';')).join('\r\n'));
  await Sharing.shareAsync(uri,{mimeType:'text/csv',dialogTitle:'Exportar inventario para hoja de cálculo'});
}
