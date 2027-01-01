import {useEffect} from 'react';
import {AppState} from 'react-native';
import {readSyncSettings,syncNow} from '../lib/sync';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { colores } from '../lib/theme';

export default function RootLayout() {
  useEffect(()=>{
    const tick=async()=>{if(AppState.currentState!=='active')return;try{const cfg=await readSyncSettings();if(cfg.auto&&cfg.url&&cfg.key)await syncNow(cfg);}catch{/* Local inventory always remains available. */}};
    const onState=AppState.addEventListener('change',s=>{if(s==='active')void tick();});
    const timer=setInterval(()=>void tick(),60000);void tick();
    return ()=>{clearInterval(timer);onState.remove();};
  },[]);
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colores.primario },
          headerTintColor: '#fff',
          headerTitleStyle: { fontWeight: '700' },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="agregar"
          options={{ title: 'Añadir a la despensa', presentation: 'modal' }}
        />
      </Stack>
    </GestureHandlerRootView>
  );
}
