import {useCallback,useState} from 'react';
import {ScrollView,Text,View} from 'react-native';
import {useFocusEffect,useRouter} from 'expo-router';
import {calculate,State} from '../../lib/ledger';
import {readState} from '../../lib/store';
import {Button,errorText,ui} from '../../lib/ui';
const fmt=(n:number|null)=>n===null?'Sin configurar':n.toLocaleString('es-ES',{maximumFractionDigits:1});
export default function Autonomia(){
 const [s,setS]=useState<State|null>(null),[err,setErr]=useState('');const router=useRouter();
 useFocusEffect(useCallback(()=>{let live=true;readState().then(x=>{if(live){setS(x);setErr('');}}).catch(e=>{if(live){setS(null);setErr(errorText(e));}});return ()=>{live=false;};},[]));
 const c=s?calculate(s):null;
 return <ScrollView style={ui.screen} contentContainerStyle={ui.body}>
 <Text style={ui.title}>Autonomía estimada</Text>
 {err&&<Text style={ui.danger}>{err}</Text>}
 {s&&c&&<>
 <Text style={ui.small}>{s.profile.adults} adultos · {s.profile.dogs} perros · {s.profile.cats} gatos · objetivo {s.profile.targetDays} días</Text>
 <View style={ui.card}><Text style={ui.label}>Agua potable</Text><Text style={ui.title}>{fmt(c.potable)} L · {fmt(c.waterDays)} días</Text><Text style={ui.small}>Consumo previsto con margen: {fmt(c.waterDay)} L/día. Faltan {fmt(c.waterGap)} L para el objetivo.</Text></View>
 <View style={ui.card}><Text style={ui.label}>Agua para usos no potables</Text><Text style={ui.title}>{fmt(c.nonpotable)} L · {fmt(c.hygieneDays)} días</Text></View>
 <View style={ui.card}><Text style={ui.label}>Alimentos humanos</Text><Text style={ui.title}>{fmt(c.kcal)} kcal · {fmt(c.foodDays)} días</Text><Text style={ui.small}>Estimación energética parcial; no garantiza una dieta equilibrada. Usa requisitos individualizados.</Text></View>
 <View style={ui.card}><Text style={ui.label}>Alimento perros</Text><Text style={ui.title}>{fmt(c.dogG/1000)} kg · {fmt(c.dogDays)} días</Text><Text style={ui.label}>Alimento gato</Text><Text style={ui.title}>{fmt(c.catG/1000)} kg · {fmt(c.catDays)} días</Text></View>
 <View style={ui.card}><Text style={ui.label}>Calidad del cálculo</Text><Text style={ui.text}>{c.unknown} lotes sin datos necesarios · {c.excluded} lotes excluidos por fecha o conservación · {c.unverifiedDates} lotes sin fecha.</Text><Text style={ui.small}>No se presupone que una reserva vencida, refrigerada o de conservación desconocida sea utilizable durante un apagón.</Text></View>
 <Button title="Configurar hogar, consumos y objetivo" onPress={()=>router.push('/ajustes')}/>
 </>}
 </ScrollView>;
}
