import React from 'react';
import {StyleSheet, Text, TextInput, TextInputProps, TouchableOpacity, View} from 'react-native';
import {colores} from './theme';
export const ui=StyleSheet.create({
  screen:{flex:1,backgroundColor:colores.fondo}, body:{padding:16,paddingBottom:40,gap:12},card:{backgroundColor:'#fff',borderColor:colores.borde,borderWidth:1,borderRadius:12,padding:14,gap:8},
  title:{fontSize:20,fontWeight:'800',color:colores.texto}, label:{fontSize:14,fontWeight:'700',color:colores.texto}, text:{fontSize:15,color:colores.texto}, small:{fontSize:13,color:colores.textoSuave}, danger:{fontSize:14,color:colores.peligro},
  input:{backgroundColor:'#fff',borderWidth:1,borderColor:colores.borde,borderRadius:9,padding:11,fontSize:16,color:colores.texto},
  row:{flexDirection:'row',alignItems:'center',gap:10,flexWrap:'wrap'},button:{backgroundColor:colores.primario,padding:12,borderRadius:9,alignItems:'center'},buttonText:{color:'#fff',fontWeight:'700',fontSize:15},
  chip:{borderWidth:1,borderColor:colores.borde,borderRadius:8,padding:9,backgroundColor:'#fff'}, chipOn:{backgroundColor:'#def0df',borderColor:colores.primario}
});
export function Field({label,...props}:TextInputProps&{label:string}){return <View style={{gap:5}}><Text style={ui.label}>{label}</Text><TextInput style={ui.input} {...props}/></View>;}
export function Button({title,onPress,disabled=false,secondary=false}:{title:string;onPress:()=>void;disabled?:boolean;secondary?:boolean}){return <TouchableOpacity accessibilityRole="button" disabled={disabled} onPress={onPress} style={[ui.button,secondary&&{backgroundColor:'#e4eee5'},disabled&&{opacity:.5}]}><Text style={[ui.buttonText,secondary&&{color:colores.primarioOsc}]}>{title}</Text></TouchableOpacity>;}
export function Choices<T extends string>({items,value,onChange}:{items:readonly T[];value:T;onChange:(v:T)=>void}){return <View style={ui.row}>{items.map(i=><TouchableOpacity key={i} style={[ui.chip,i===value&&ui.chipOn]} onPress={()=>onChange(i)}><Text style={ui.text}>{i}</Text></TouchableOpacity>)}</View>;}
export function decimal(s:string,optional=false):number|null {const v=s.trim().replace(',','.');if(optional&&!v)return null;if(!/^\d+(?:\.\d+)?$/.test(v)||!Number.isFinite(Number(v)))throw new Error('Introduce un número válido.');return Number(v);}
export function errorText(e:unknown){return e instanceof Error?e.message:String(e);}
