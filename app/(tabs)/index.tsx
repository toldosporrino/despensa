import {useCallback,useState} from 'react';
import {Alert,ScrollView,Text,View,RefreshControl} from 'react-native';
import {useFocusEffect,useRouter} from 'expo-router';
import {State,StockLot,todayISO} from '../../lib/ledger';
import {adjustLot,readState} from '../../lib/store';
import {Button,Field,decimal,errorText,ui} from '../../lib/ui';

export default function Inventario(){
 const router=useRouter();const [state,setState]=useState<State|null>(null),[error,setError]=useState(''),[refreshing,setRefreshing]=useState(false),[search,setSearch]=useState(''),[busy,setBusy]=useState(false);
 const [active,setActive]=useState<StockLot|null>(null),[delta,setDelta]=useState('1'),[note,setNote]=useState('Consumo'),[direction,setDirection]=useState(-1);
 const load=useCallback(async()=>{try{setState(await readState());setError('');}catch(e){setError(errorText(e));}finally{setRefreshing(false);}},[]);
 useFocusEffect(useCallback(()=>{void load();},[load]));
 const adjust=async()=>{if(!active||busy)return;setBusy(true);try{const q=decimal(delta)!;if(q<=0)throw new Error('Cantidad positiva requerida.');await adjustLot(active.id,q*direction,note.trim()||'Ajuste');setActive(null);await load();}catch(e){Alert.alert('No se guardó',errorText(e));}finally{setBusy(false);}};
 const select=(lot:StockLot,d:number)=>{setActive(lot);setDirection(d);setDelta('1');setNote(d<0?'Consumo':'Corrección de inventario');};
 const products=state?.products.filter(p=>[p.nombre,p.category,p.barcode,p.location].join(' ').toLocaleLowerCase().includes(search.toLocaleLowerCase()))||[];
 return <ScrollView style={ui.screen} contentContainerStyle={ui.body} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={()=>{setRefreshing(true);void load();}}/>}>
  <Text style={ui.title}>Inventario de emergencia</Text>
  <Text style={ui.small}>Base local · disponible sin Internet</Text>
  {!!error&&<Text style={ui.danger}>No se pudo leer el inventario: {error}</Text>}
  <Button title="Añadir artículo sin código" onPress={()=>router.push('/agregar')}/>
  <Button title="Escanear código de barras" secondary onPress={()=>router.push('/escanear')}/>
  <Field label="Buscar artículo, categoría o ubicación" value={search} onChangeText={setSearch}/>
  {!!state?.conflicts.length&&<View style={ui.card}><Text style={ui.danger}>Conflictos de inventario: {state.conflicts.length}</Text>{state.conflicts.map((c,i)=><Text key={i} style={ui.small}>{c}</Text>)}</View>}
  {active&&<View style={ui.card}><Text style={ui.label}>{direction<0?'Consumir / descontar':'Añadir corrección'} · {active.date||'sin fecha'}</Text><Field label="Cantidad" keyboardType="decimal-pad" value={delta} onChangeText={setDelta}/><Field label="Motivo" value={note} onChangeText={setNote}/><Button title="Confirmar movimiento" disabled={busy} onPress={adjust}/><Button title="Cancelar" secondary onPress={()=>setActive(null)}/></View>}
  {!state&&!error&&<Text style={ui.small}>Cargando…</Text>}
  {state&&products.length===0&&<Text style={ui.small}>{search?'Sin coincidencias.':'Inventario vacío. Añade tu primer artículo.'}</Text>}
  {products.map(p=>{
    const lots=state!.lots.filter(l=>l.productId===p.id).sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999')||a.created.localeCompare(b.created));
    const stock=lots.reduce((s,l)=>s+Math.max(0,l.stock),0);
    return <View style={ui.card} key={p.id}><Text style={ui.label}>{p.nombre}</Text><Text style={ui.small}>{p.category}{p.location?' · '+p.location:''}</Text>
      <Text style={ui.title}>{stock.toLocaleString('es-ES')} {p.unit}</Text>
      {p.minimum>stock&&<Text style={ui.danger}>Por debajo del mínimo: {p.minimum}</Text>}
      <View style={ui.row}><Button title="Añadir lote" secondary onPress={()=>router.push({pathname:'/agregar',params:{productId:p.id}})}/><Button title="Editar" secondary onPress={()=>router.push({pathname:'/agregar',params:{productId:p.id,edit:'1'}})}/></View>
      {lots.filter(l=>l.stock!==0).map(l=><View key={l.id} style={{borderTopWidth:1,borderColor:'#ddd',paddingTop:8,gap:5}}>
        <Text style={l.stock<0||l.date&&l.date<todayISO()?ui.danger:ui.text}>{l.stock} {p.unit} · {l.dateType==='sin_fecha'?'sin fecha':l.dateType+' '+l.date}</Text>
        <View style={ui.row}>{l.stock>0&&<Button title="Consumir" secondary onPress={()=>select(l,-1)}/>}<Button title="Corregir +" secondary onPress={()=>select(l,1)}/></View>
      </View>)}
    </View>;
  })}
 </ScrollView>;
}
