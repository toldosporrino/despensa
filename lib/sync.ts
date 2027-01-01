import * as SecureStore from 'expo-secure-store';
import {exportBundle,importBundle} from './store';
import AsyncStorage from '@react-native-async-storage/async-storage';
export type SyncSettings={url:string;key:string;auto:boolean};
export async function readSyncSettings():Promise<SyncSettings>{return {url:(await SecureStore.getItemAsync('despensa.sync.url'))||'',key:(await SecureStore.getItemAsync('despensa.sync.key'))||'',auto:(await AsyncStorage.getItem('despensa.sync.auto'))==='1'};}
export async function saveSyncSettings(s:SyncSettings){if(s.url&&!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(s.url))throw new Error('Introduce una URL HTTPS /exec de Apps Script.');await SecureStore.setItemAsync('despensa.sync.url',s.url);await SecureStore.setItemAsync('despensa.sync.key',s.key);await AsyncStorage.setItem('despensa.sync.auto',s.auto?'1':'0');}
let inFlight:Promise<number>|undefined;
export async function lastSync(){return (await AsyncStorage.getItem('despensa.sync.last'))||'';}
export function syncNow(s:SyncSettings){
  if(inFlight)return inFlight;
  inFlight=performSync(s).finally(()=>{inFlight=undefined;});return inFlight;
}
async function performSync(s:SyncSettings){
  if(!s.url||s.key.length<32)throw new Error('Configura primero la sincronización.');
  if(!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(s.url))throw new Error('URL no válida.');
  const b=await exportBundle();const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),30000);
  try{
    const r=await fetch(s.url,{method:'POST',body:JSON.stringify({action:'sync',key:s.key,bundle:b}),signal:controller.signal});
    if(!r.ok)throw new Error('Error HTTP '+r.status);
    const answer=await r.json();if(!answer.ok)throw new Error('Sincronización rechazada. Comprueba configuración y permisos.');
    const n=await importBundle(JSON.stringify(answer.bundle));await AsyncStorage.setItem('despensa.sync.last',new Date().toISOString());return n;
  }finally{clearTimeout(timeout);}
}
