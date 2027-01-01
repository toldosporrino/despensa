import * as SQLite from 'expo-sqlite';
import * as Crypto from 'expo-crypto';
import { Bundle, Event, Lot, Product, Profile, makeBundle, mergeEvents, parseBundle, project } from './ledger';

let dbPromise:ReturnType<typeof SQLite.openDatabaseAsync>|undefined;
async function db(){
  if(!dbPromise)dbPromise=(async()=>{const d=await SQLite.openDatabaseAsync('despensa-v2.db');await d.execAsync('PRAGMA journal_mode = WAL; CREATE TABLE IF NOT EXISTS events (id TEXT PRIMARY KEY NOT NULL, payload TEXT NOT NULL);');return d;})().catch(e=>{dbPromise=undefined;throw e;});
  return dbPromise;
}
let queue:Promise<unknown>=Promise.resolve();
function serialized<T>(fn:()=>Promise<T>):Promise<T>{const run=queue.then(fn,fn);queue=run.catch(()=>{});return run;}
async function readRaw(d:SQLite.SQLiteDatabase){const rows=await d.getAllAsync<{payload:string}>('SELECT payload FROM events');return rows.map(r=>JSON.parse(r.payload) as Event);}
export function readEvents(){return serialized(async()=>readRaw(await db()));}
export async function readState(){return project(await readEvents());}
export function importEvents(incoming:Event[]){
  return serialized(async()=>{
    const d=await db();let added=0;
    await d.withExclusiveTransactionAsync(async tx=>{
      const existing=await readRaw(tx);const merged=mergeEvents(existing,incoming);const ids=new Set(existing.map(e=>e.id));
      for(const e of merged)if(!ids.has(e.id)){await tx.runAsync('INSERT INTO events(id,payload) VALUES (?,?)',e.id,JSON.stringify(e));added++;}
    });
    return added;
  });
}
function eventBase(){return {id:Crypto.randomUUID(),at:new Date().toISOString()};}
export async function saveProductLot(product:Product,quantity:number,date:string,dateType:Lot['dateType']){
  const base=eventBase(), lotBase=eventBase();
  return serialized(async()=>{
    const d=await db();await d.withExclusiveTransactionAsync(async tx=>{
      const existing=await readRaw(tx);const previous=project(existing).products.find(p=>p.id===product.id);
      const events:Event[]=[{...lotBase,kind:'lot',value:{id:lotBase.id,productId:product.id,quantity,date,dateType,created:lotBase.at}}];
      if(!previous||JSON.stringify(previous)!==JSON.stringify(product))events.unshift({...base,kind:'product',value:product});
      mergeEvents(existing,events);for(const e of events)await tx.runAsync('INSERT INTO events(id,payload) VALUES (?,?)',e.id,JSON.stringify(e));
    });
  });
}
export function newProductId(barcode:string){return barcode?'b:'+barcode:Crypto.randomUUID();}
export async function adjustLot(lotId:string,delta:number,note:string){
  return serialized(async()=>{
    const d=await db();
    await d.withExclusiveTransactionAsync(async tx=>{
      const existing=await readRaw(tx);const lot=project(existing).lots.find(l=>l.id===lotId);
      if(!lot)throw new Error('Lote no encontrado.');
      if(delta<0&&lot.stock+delta < -0.0000001)throw new Error('No hay existencias suficientes.');
      const e:Event={...eventBase(),kind:'delta',lotId,delta,note};
      mergeEvents(existing,[e]);
      await tx.runAsync('INSERT INTO events(id,payload) VALUES (?,?)',e.id,JSON.stringify(e));
    });
  });
}
export async function saveProfile(value:Profile){return importEvents([{...eventBase(),kind:'profile',value}]);}
export async function exportBundle():Promise<Bundle>{return makeBundle(await readEvents());}
export async function importBundle(raw:string){return importEvents(parseBundle(raw).events);}
export async function saveProduct(product:Product){return importEvents([{...eventBase(),kind:'product',value:product}]);}
