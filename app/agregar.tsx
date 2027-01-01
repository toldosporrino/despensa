import {useEffect,useState} from 'react';
import {Alert,ScrollView,Text,View} from 'react-native';
import {useLocalSearchParams,useRouter} from 'expo-router';
import {CATEGORIES,Category,Lot,Product,validDate} from '../lib/ledger';
import {newProductId,readState,saveProduct,saveProductLot} from '../lib/store';
import {buscarEnOFF} from '../lib/openfoodfacts';
import {Button,Choices,Field,decimal,errorText,ui} from '../lib/ui';

const newProduct=(barcode=''):Product=>({id:'',barcode,nombre:'',marca:'',category:'Otros',unit:'ud',netG:null,drainedG:null,liters:null,kcal100:null,nutritionBasis:'neto',storage:'desconocido',minimum:0,location:''});
export default function Agregar(){
 const router=useRouter();const params=useLocalSearchParams<{barcode?:string;productId?:string;edit?:string}>();
 const code=typeof params.barcode==='string'?params.barcode.trim():'';
 const [p,setP]=useState<Product>(newProduct(code));const [quantity,setQuantity]=useState('1');
 const [date,setDate]=useState('');const [dateType,setDateType]=useState<Lot['dateType']>('sin_fecha');
 const [net,setNet]=useState(''),[drained,setDrained]=useState(''),[liters,setLiters]=useState(''),[kcal,setKcal]=useState(''),[minimum,setMinimum]=useState('0');
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[searching,setSearching]=useState(false);
 const edit=params.edit==='1';
 function fill(v:Product){setP(v);setNet(v.netG===null?'':String(v.netG));setDrained(v.drainedG===null?'':String(v.drainedG));setLiters(v.liters===null?'':String(v.liters));setKcal(v.kcal100===null?'':String(v.kcal100));setMinimum(String(v.minimum));}
 useEffect(()=>{let mounted=true;readState().then(s=>{if(!mounted)return;const found=s.products.find(v=>params.productId?v.id===params.productId:code&&v.barcode===code);if(found)fill(found);else if(params.productId)throw new Error('Artículo no encontrado.');}).catch(e=>Alert.alert('Error',errorText(e))).finally(()=>{if(mounted)setLoading(false);});return ()=>{mounted=false;};},[code,params.productId]);
 const patch=<K extends keyof Product>(k:K,v:Product[K])=>setP(old=>({...old,[k]:v}));
 const lookup=async()=>{if(!p.barcode||searching)return;setSearching(true);try{const info=await buscarEnOFF(p.barcode);if(!info){Alert.alert('Sin coincidencia','Puedes completar los datos a mano.');return;}setP(old=>({...old,nombre:old.nombre||info.nombre,marca:old.marca||info.marca}));}finally{setSearching(false);}};
 const save=async()=>{
  if(busy)return;setBusy(true);
  try{
   if(!p.nombre.trim())throw new Error('Introduce un nombre.');
   const barcode=p.barcode.trim();if(barcode&&!/^[A-Za-z0-9_-]{1,100}$/.test(barcode))throw new Error('Código de barras no válido. Déjalo vacío si no tiene.');
   if(!p.unit.trim())throw new Error('Indica la unidad o formato.');
   const v:Product={...p,id:p.id||newProductId(barcode),barcode,nombre:p.nombre.trim(),netG:decimal(net,true),drainedG:decimal(drained,true),liters:decimal(liters,true),kcal100:decimal(kcal,true),minimum:decimal(minimum)!};
   if(v.netG!==null&&v.drainedG!==null&&v.drainedG>v.netG)throw new Error('El peso escurrido no puede superar al neto.');
   if(edit)await saveProduct(v);
   else{
    const q=decimal(quantity)!;if(q<=0)throw new Error('La cantidad debe ser positiva.');
    if(dateType!=='sin_fecha'&&!validDate(date))throw new Error('Fecha inválida. Usa AAAA-MM-DD.');
    await saveProductLot(v,q,dateType==='sin_fecha'?'':date,dateType);
   }
   router.back();
  }catch(e){Alert.alert('No se guardó',errorText(e));}finally{setBusy(false);}
 };
 if(loading)return <View style={[ui.screen,ui.body]}><Text>Cargando inventario local…</Text></View>;
 return <ScrollView style={ui.screen} contentContainerStyle={ui.body} keyboardShouldPersistTaps="handled">
  <Text style={ui.title}>{edit?'Editar artículo':'Añadir existencias'}</Text>
  <Field label="Código de barras (opcional)" value={p.barcode} editable={!p.id} onChangeText={v=>patch('barcode',v)} autoCapitalize="none"/>
  {!!p.barcode&&!edit&&<Button title={searching?'Consultando…':'Buscar en Open Food Facts (Internet)'} disabled={searching} secondary onPress={lookup}/>}
  <Field label="Nombre" value={p.nombre} onChangeText={v=>patch('nombre',v)} maxLength={200}/>
  <Field label="Marca" value={p.marca} onChangeText={v=>patch('marca',v)} maxLength={200}/>
  <Text style={ui.label}>Categoría</Text><Choices items={CATEGORIES} value={p.category} onChange={v=>patch('category',v as Category)}/>
  <Field label="Formato (bote, garrafa, bolsa, unidad…)" value={p.unit} onChangeText={v=>patch('unit',v)} maxLength={30}/>
  {!edit&&<Field label="Cantidad de envases/unidades" keyboardType="decimal-pad" value={quantity} onChangeText={setQuantity}/>}
  <View style={ui.card}>
   <Text style={ui.label}>Contenido por envase (no el total del lote)</Text>
   <Field label="Peso neto, g" keyboardType="decimal-pad" value={net} onChangeText={setNet}/>
   <Field label="Peso escurrido, g" keyboardType="decimal-pad" value={drained} onChangeText={setDrained}/>
   <Field label="Volumen, litros" keyboardType="decimal-pad" value={liters} onChangeText={setLiters}/>
   <Field label="Energía según etiqueta, kcal/100 g" keyboardType="decimal-pad" value={kcal} onChangeText={setKcal}/>
   <Text style={ui.label}>Base de energía (según etiqueta)</Text><Choices items={['neto','escurrido']} value={p.nutritionBasis} onChange={v=>patch('nutritionBasis',v)}/>
   <Text style={ui.label}>Conservación</Text><Choices items={['ambiente','frio','desconocido']} value={p.storage} onChange={v=>patch('storage',v)}/>
   <Text style={ui.small}>La autonomía sin electricidad excluye los artículos que requieren frío o cuya conservación se desconoce.</Text>
  </View>
  {!edit&&<View style={ui.card}><Text style={ui.label}>Tipo de fecha del lote</Text><Choices items={['caducidad','preferente','sin_fecha']} value={dateType} onChange={setDateType}/>{dateType!=='sin_fecha'&&<Field label="Fecha de la etiqueta, AAAA-MM-DD" placeholder="2028-12-31" value={date} onChangeText={setDate} keyboardType="numbers-and-punctuation"/>}</View>}
  <Field label="Ubicación (ej. estante A)" value={p.location} onChangeText={v=>patch('location',v)} maxLength={200}/>
  <Field label="Stock mínimo, unidades" keyboardType="decimal-pad" value={minimum} onChangeText={setMinimum}/>
  <Button title={busy?'Guardando…':edit?'Guardar artículo':'Guardar lote'} disabled={busy} onPress={save}/>
 </ScrollView>;
}
