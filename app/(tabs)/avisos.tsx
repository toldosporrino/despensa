import {useCallback,useState} from 'react';
import {ScrollView,Text,View} from 'react-native';
import {useFocusEffect} from 'expo-router';
import {State,todayISO} from '../../lib/ledger';
import {readState} from '../../lib/store';
import {ui,errorText} from '../../lib/ui';
export default function Avisos(){
 const [s,setS]=useState<State|null>(null),[err,setErr]=useState('');
 useFocusEffect(useCallback(()=>{let live=true;readState().then(x=>{if(live){setS(x);setErr('');}}).catch(e=>{if(live){setS(null);setErr(errorText(e));}});return ()=>{live=false;};},[]));
 const today=todayISO(),limit=new Date(today+'T00:00:00Z');limit.setUTCDate(limit.getUTCDate()+30);
 const dateLimit=limit.toISOString().slice(0,10);
 const dates=s?.lots.filter(l=>l.stock>0&&l.date&&l.date<=dateLimit).sort((a,b)=>a.date.localeCompare(b.date))||[];
 const low=s?.products.filter(p=>p.minimum>s.lots.filter(l=>l.productId===p.id).reduce((a,l)=>a+Math.max(0,l.stock),0))||[];
 return <ScrollView style={ui.screen} contentContainerStyle={ui.body}><Text style={ui.title}>Avisos de rotación</Text>
 {err?<Text style={ui.danger}>No se pudieron leer los avisos: {err}</Text>:!s?<Text>Cargando…</Text>:<>
  {s.conflicts.map((c,i)=><Text key={i} style={ui.danger}>{c}</Text>)}
  <Text style={ui.label}>Fechas vencidas o en los próximos 30 días</Text>
  {dates.map(l=><View key={l.id} style={ui.card}><Text style={ui.label}>{s.products.find(p=>p.id===l.productId)?.nombre||l.productId}</Text><Text style={l.date<today?ui.danger:ui.text}>{l.dateType} · {l.date} · {l.stock} unidades</Text></View>)}
  {!dates.length&&<Text style={ui.small}>No hay fechas registradas en ese intervalo.</Text>}
  <Text style={ui.label}>Stock inferior al mínimo</Text>
  {low.map(p=><View key={p.id} style={ui.card}><Text style={ui.label}>{p.nombre}</Text><Text>Objetivo mínimo: {p.minimum} {p.unit}</Text></View>)}
  {!low.length&&<Text style={ui.small}>No hay artículos por debajo de un mínimo configurado.</Text>}
  <Text style={ui.small}>Lotes activos sin fecha: {s.lots.filter(l=>l.stock>0&&!l.date).length}. Revisa la etiqueta. No confundas consumo preferente con caducidad.</Text>
 </>}
 </ScrollView>;
}
