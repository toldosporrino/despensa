import {useCallback,useState} from 'react';
import {Alert,ScrollView,Text,View,Switch} from 'react-native';
import {useFocusEffect} from 'expo-router';
import {DEFAULT_PROFILE,Profile} from '../../lib/ledger';
import {readState,saveProfile} from '../../lib/store';
import {chooseInventory,shareInventory,shareCsv} from '../../lib/files';
import {readSyncSettings,saveSyncSettings,syncNow,lastSync} from '../../lib/sync';
import {Button,Field,decimal,errorText,ui} from '../../lib/ui';

const fields: Array<[keyof Profile,string]>=[
 ['adults','Adultos'],['dogs','Perros'],['cats','Gatos'],['waterAdult','Agua por adulto (L/día)'],['waterDogs','Agua de todos los perros (L/día)'],['waterCats','Agua de todos los gatos (L/día)'],['cooking','Agua para cocinar (L/día)'],['hygiene','Agua no potable prevista (L/día)'],['kcalAdult','Energía por adulto (kcal/día; ajustable)'],['dogFoodG','Comida diaria de todos los perros (g)'],['catFoodG','Comida diaria de todos los gatos (g)'],['targetDays','Objetivo de autonomía (días)'],['margin','Margen de reserva (%)']
];
type Draft=Record<keyof Profile,string>;
const draft=(p:Profile)=>Object.fromEntries(fields.map(([k])=>[k,String(p[k])])) as Draft;
export default function Ajustes(){
 const [p,setP]=useState<Draft>(draft(DEFAULT_PROFILE)),[url,setUrl]=useState(''),[key,setKey]=useState(''),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[status,setStatus]=useState(''),[auto,setAuto]=useState(false),[last,setLast]=useState('');
 useFocusEffect(useCallback(()=>{let live=true;Promise.all([readState(),readSyncSettings(),lastSync()]).then(([s,c,l])=>{if(live){setP(draft(s.profile));setUrl(c.url);setKey(c.key);setAuto(c.auto);setLast(l);setReady(true);}}).catch(e=>{if(live)setStatus(errorText(e));});return ()=>{live=false;};},[]));
 const run=async(fn:()=>Promise<void>)=>{if(busy)return;setBusy(true);try{await fn();}catch(e){Alert.alert('Error',errorText(e));}finally{setBusy(false);}};
 const save=()=>run(async()=>{const v=Object.fromEntries(fields.map(([k])=>[k,decimal(p[k])])) as Profile;if(!Number.isInteger(v.adults)||!Number.isInteger(v.dogs)||!Number.isInteger(v.cats)||v.targetDays<=0||v.margin>100)throw new Error('Revisa ocupantes, objetivo y margen.');if(v.adults&&(!v.kcalAdult||!v.waterAdult))throw new Error('Indica agua y energía diarias de los adultos.');if(v.dogs&&!v.waterDogs||v.cats&&!v.waterCats)throw new Error('Indica el consumo de agua de las mascotas.');await saveProfile(v);setStatus('Perfil guardado en el dispositivo.');});
 const importFile=()=>run(async()=>{const chosen=await chooseInventory();if(!chosen)return;Alert.alert('Importar movimientos',`${chosen.count} movimientos. Se combinarán con los locales, sin sobrescribirlos. Comparte únicamente ficheros de tu propio hogar.`,[{text:'Cancelar',style:'cancel'},{text:'Importar',onPress:()=>{void run(async()=>{const n=await chosen.apply();const s=await readState();setP(draft(s.profile));setStatus(`${n} movimientos nuevos importados. ${s.conflicts.length} conflictos.`);});}}]);});
 return <ScrollView style={ui.screen} contentContainerStyle={ui.body}>
 <Text style={ui.title}>Hogar y autonomía</Text>
 {!ready&&<Text style={ui.small}>Cargando ajustes…</Text>}
 {fields.map(([k,label])=><Field key={k} label={label} value={p[k]} keyboardType="decimal-pad" onChangeText={v=>setP(old=>({...old,[k]:v}))}/>)}
 <Text style={ui.small}>Los consumos son hipótesis de planificación editables, no recomendaciones médicas. Los consumos de mascotas corresponden al conjunto de cada especie.</Text>
 <Button title="Guardar configuración del hogar" onPress={save} disabled={!ready||busy}/>
 <View style={ui.card}><Text style={ui.title}>Intercambio y respaldo sin Internet</Text><Text style={ui.small}>Exporta todo el historial a un JSON. Envía el archivo por Quick Share, Bluetooth o guárdalo en Drive. En el otro dispositivo, selecciona Importar. El archivo puede contener información privada.</Text>
 <Button title="Exportar y compartir archivo" disabled={busy} onPress={()=>run(shareInventory)}/><Button title="Importar archivo y combinar" secondary disabled={busy} onPress={importFile}/><Button title="Exportar inventario CSV (Excel)" secondary disabled={busy} onPress={()=>run(shareCsv)}/></View>
 <View style={ui.card}><Text style={ui.title}>Sincronización online opcional</Text><Text style={ui.small}>Necesita un backend v2 privado y una clave nueva, proporcionada por el administrador. No uses la clave de la versión antigua. Sin conexión, sigue funcionando el inventario local.</Text>
 <Field label="URL HTTPS de Apps Script /exec" value={url} onChangeText={setUrl} autoCapitalize="none" autoCorrect={false}/>
 <Field label="Clave de sincronización" value={key} onChangeText={setKey} secureTextEntry autoCapitalize="none" autoCorrect={false}/>
 <View style={ui.row}><Text style={ui.label}>Sincronizar automáticamente con la app abierta</Text><Switch value={auto} onValueChange={setAuto}/></View>
 {last&&<Text style={ui.small}>Última sincronización correcta: {new Date(last).toLocaleString('es-ES')}</Text>}
 <Button title="Guardar configuración" secondary disabled={busy} onPress={()=>run(async()=>{await saveSyncSettings({url:url.trim(),key:key.trim(),auto});setStatus('Configuración guardada de forma local.');})}/>
 <Button title="Sincronizar ahora" disabled={busy||!url||!key} onPress={()=>run(async()=>{const config={url:url.trim(),key:key.trim(),auto};await saveSyncSettings(config);const n=await syncNow(config);const s=await readState();setP(draft(s.profile));setLast(await lastSync());setStatus(`Sincronizado: ${n} movimientos nuevos · ${s.conflicts.length} conflictos · ${new Date().toLocaleString('es-ES')}`);})}/>
 </View>
 {!!status&&<Text style={ui.text}>{status}</Text>}
 <Text style={ui.small}>Despensa 2.0 · SQLite local · historial de movimientos · sin dependencia obligatoria de Internet.</Text>
 </ScrollView>;
}
