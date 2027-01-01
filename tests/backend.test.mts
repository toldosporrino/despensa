import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {makeBundle,DEFAULT_PROFILE,type Event} from '../lib/ledger.ts';
const code=readFileSync(new URL('../apps-script/Code.gs',import.meta.url),'utf8');
test('Apps Script: autentica, une movimientos, no duplica, no altera si inválido',()=>{
  let rows:unknown[][]=[['id','json']];
  let writes=0;
  const sh={getLastRow:()=>rows.length,getMaxRows:()=>1000,insertRowsAfter:()=>{},getRange:(start:number,_col:number,count:number)=>({
    getValues:()=>rows.slice(start-1,start-1+count),setNumberFormat:()=>{},setValues:(values:unknown[][])=>{writes++;rows=rows.concat(values);}
  })};
  const key='test-only-synthetic-key-000000000000';
  const ctx=vm.createContext({PropertiesService:{getScriptProperties:()=>({getProperty:(k:string)=>k==='SYNC_KEY'?key:'mock-sheet'})},SpreadsheetApp:{openById:()=>({getSheetByName:()=>sh}),flush:()=>{}},LockService:{getScriptLock:()=>({waitLock:()=>{},releaseLock:()=>{}})},ContentService:{MimeType:{JSON:'json'},createTextOutput:(v:string)=>({setMimeType:()=>v})}});
  vm.runInContext(code,ctx);
  const event:Event={id:'a',at:'2027-01-01T10:00:00.000Z',kind:'profile',value:DEFAULT_PROFILE};
  const request=(k:string,events:Event[])=>JSON.parse(ctx.doPost({postData:{contents:JSON.stringify({action:'sync',key:k,bundle:makeBundle(events)})}}));
  assert.equal(request('wrong',[event]).ok,false);
  assert.equal(writes,0);
  assert.equal(request(key,[event]).ok,true);
  assert.equal(request(key,[event]).bundle.events.length,1);
  assert.equal(writes,1);
  assert.equal(request(key,[{...event,at:'2027-01-02T10:00:00.000Z'}]).ok,false);
  assert.equal(writes,1);
});
