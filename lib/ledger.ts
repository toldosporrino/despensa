export const CATEGORIES = ['Agua potable','Agua no potable','Alimentación humana','Alimentación perros','Alimentación gato','Energía y combustible','Higiene','Salud','Herramientas y equipo','Comunicaciones','Otros'] as const;
export type Category = typeof CATEGORIES[number];
export type Product = { id:string; barcode:string; nombre:string; marca:string; category:Category; unit:string; netG:number|null; drainedG:number|null; liters:number|null; kcal100:number|null; nutritionBasis:'neto'|'escurrido'; storage:'ambiente'|'frio'|'desconocido'; minimum:number; location:string };
export type Lot = { id:string; productId:string; quantity:number; date:string; dateType:'caducidad'|'preferente'|'sin_fecha'; created:string };
export type Profile = { adults:number; dogs:number; cats:number; waterAdult:number; waterDogs:number; waterCats:number; cooking:number; hygiene:number; kcalAdult:number; dogFoodG:number; catFoodG:number; targetDays:number; margin:number };
export const DEFAULT_PROFILE:Profile = { adults:2,dogs:0,cats:0,waterAdult:3,waterDogs:0,waterCats:0,cooking:2,hygiene:8,kcalAdult:2200,dogFoodG:0,catFoodG:0,targetDays:30,margin:15 };
export type Event = {id:string; at:string} & ({kind:'product'; value:Product}|{kind:'lot';value:Lot}|{kind:'delta';lotId:string;delta:number;note:string}|{kind:'profile';value:Profile});
export type Bundle = {format:'despensa-ledger';version:1;events:Event[]};
export type StockLot = Lot & {stock:number};
export type State = {products:Product[];lots:StockLot[];profile:Profile;conflicts:string[]};

const idOk=(v:unknown):v is string=>typeof v==='string' && /^[a-zA-Z0-9:_-]{1,120}$/.test(v);
const str=(v:unknown,max=200):v is string=>typeof v==='string'&&v.length<=max;
const num=(v:unknown,min=0,max=1e9):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const optional=(v:unknown)=>v===null||num(v);
export function validDate(v:unknown):v is string {
  if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;
  const d=new Date(v+'T00:00:00Z');return !isNaN(d.getTime())&&d.toISOString().slice(0,10)===v;
}
const timestamp=(v:unknown):v is string=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v)&&!isNaN(Date.parse(v))&&new Date(v).toISOString()===v;
export function validateEvent(e:unknown): e is Event {
  if(!e||typeof e!=='object'||JSON.stringify(e).length>12000)return false;
  const a=e as Event;
  if(!idOk(a.id)||!timestamp(a.at))return false;
  switch(a.kind){
    case 'product': {const p=a.value;return !!p&&idOk(p.id)&&str(p.barcode,120)&&str(p.nombre)&&p.nombre.trim().length>0&&str(p.marca)&&CATEGORIES.includes(p.category)&&str(p.unit,30)&&p.unit.trim().length>0&&optional(p.netG)&&optional(p.drainedG)&&optional(p.liters)&&optional(p.kcal100)&&(p.drainedG===null||p.netG===null||p.drainedG<=p.netG)&&['neto','escurrido'].includes(p.nutritionBasis)&&['ambiente','frio','desconocido'].includes(p.storage)&&num(p.minimum)&&str(p.location);}
    case 'lot':{const l=a.value;return !!l&&idOk(l.id)&&idOk(l.productId)&&num(l.quantity,0.000001)&&timestamp(l.created)&&['caducidad','preferente','sin_fecha'].includes(l.dateType)&&(l.dateType==='sin_fecha'?l.date==='':validDate(l.date));}
    case 'delta':return idOk(a.lotId)&&num(Math.abs(a.delta),0.000001)&&typeof a.delta==='number'&&str(a.note);
    case 'profile':{const p=a.value;return !!p&&Object.keys(DEFAULT_PROFILE).every(k=>num(p[k as keyof Profile],0,1e6))&&Number.isInteger(p.adults)&&Number.isInteger(p.dogs)&&Number.isInteger(p.cats)&&p.targetDays>0&&p.margin<=100;}
    default:return false;
  }
}
function canonical(value:unknown):string {if(value===null||typeof value!=='object')return JSON.stringify(value);if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';const ob=value as Record<string,unknown>;return '{'+Object.keys(ob).sort().map(k=>JSON.stringify(k)+':'+canonical(ob[k])).join(',')+'}';}
export function mergeEvents(existing:Event[],incoming:Event[]):Event[]{
  const m=new Map<string,Event>();
  for(const e of [...existing,...incoming]){
    if(!validateEvent(e))throw new Error('Movimiento inválido; no se ha importado nada.');
    const prev=m.get(e.id);
    if(prev&&canonical(prev)!==canonical(e))throw new Error('Identificador duplicado con datos distintos; importación rechazada.');
    m.set(e.id,e);
  }
  return [...m.values()].sort((a,b)=>a.at.localeCompare(b.at)||a.id.localeCompare(b.id));
}
export function parseBundle(raw:string):Bundle {
  if(raw.length>15_000_000)throw new Error('Archivo demasiado grande.');
  const b=JSON.parse(raw);
  if(!b||b.format!=='despensa-ledger'||b.version!==1||!Array.isArray(b.events)||b.events.length>50000)throw new Error('Formato de inventario no reconocido.');
  return {format:'despensa-ledger',version:1,events:mergeEvents([],b.events)};
}
export function makeBundle(events:Event[]):Bundle{return {format:'despensa-ledger',version:1,events};}
const round=(n:number)=>Math.round(n*1e6)/1e6;
export function project(events:Event[]):State {
  const ps=new Map<string,Product>(), ls=new Map<string,Lot>(), ds=new Map<string,number>(), conflicts:string[]=[];
  let profile={...DEFAULT_PROFILE};
  for(const e of mergeEvents([],events)){
    switch(e.kind){
      case 'product':ps.set(e.value.id,e.value);break;
      case 'lot':if(ls.has(e.value.id))conflicts.push('Lote repetido: '+e.value.id);else ls.set(e.value.id,e.value);break;
      case 'delta':ds.set(e.lotId,round((ds.get(e.lotId)||0)+e.delta));break;
      case 'profile':profile=e.value;break;
    }
  }
  for(const id of ds.keys())if(!ls.has(id))conflicts.push('Movimiento sin lote: '+id);
  const lots=[...ls.values()].map(l=>{
    const stock=round(l.quantity+(ds.get(l.id)||0));
    if(stock<0)conflicts.push('Stock negativo en lote '+l.id+' ('+stock+'); revisa y ajusta.');
    if(!ps.has(l.productId))conflicts.push('Lote sin artículo: '+l.id);
    return {...l,stock};
  });
  return {products:[...ps.values()].sort((a,b)=>a.nombre.localeCompare(b.nombre)),lots,profile,conflicts};
}
export function todayISO(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
export function calculate(state:State,today=todayISO()){
  let potable=0,nonpotable=0,kcal=0,dogG=0,catG=0,unknown=0,excluded=0,unverifiedDates=0;
  const products=new Map(state.products.map(p=>[p.id,p]));
  for(const l of state.lots){
    if(l.stock<=0)continue;
    const p=products.get(l.productId);if(!p)continue;
    if(!CATEGORIES.slice(0,5).includes(p.category))continue;
    if(l.date&&l.date<today||p.storage==='frio'){excluded++;continue;}
    if(p.storage==='desconocido'){excluded++;continue;}
    if(!l.date)unverifiedDates++;
    if(p.category==='Agua potable'||p.category==='Agua no potable'){
      if(p.liters===null){unknown++;continue;}
      if(p.category==='Agua potable')potable+=p.liters*l.stock;else nonpotable+=p.liters*l.stock;
    }else if(p.category==='Alimentación humana'){
      const g=p.nutritionBasis==='escurrido'?p.drainedG:p.netG;
      if(g===null||p.kcal100===null){unknown++;continue;}
      kcal+=g*p.kcal100*l.stock/100;
    }else{
      const g=p.netG;if(g===null){unknown++;continue;}
      if(p.category==='Alimentación perros')dogG+=g*l.stock;else catG+=g*l.stock;
    }
  }
  const p=state.profile, margin=1+p.margin/100;
  const waterDay=(p.adults*p.waterAdult+p.waterDogs+p.waterCats+p.cooking)*margin;
  const kcalDay=p.adults*p.kcalAdult*margin;
  const days=(stock:number,day:number)=>day>0?stock/day:null;
  return {potable,nonpotable,kcal,dogG,catG,unknown,excluded,unverifiedDates,waterDay,kcalDay,
    waterDays:days(potable,waterDay),hygieneDays:days(nonpotable,p.hygiene*margin),foodDays:days(kcal,kcalDay),
    dogDays:days(dogG,p.dogFoodG*margin),catDays:days(catG,p.catFoodG*margin),waterGap:Math.max(0,p.targetDays*waterDay-potable)};
}
