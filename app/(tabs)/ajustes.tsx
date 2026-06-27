import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  Alert,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { getDespensa } from '../../lib/api';
import { Ajustes, guardarAjustes, leerAjustes } from '../../lib/config';
import { colores } from '../../lib/theme';

const URL_HOJA =
  'https://docs.google.com/spreadsheets/d/16tLdNjvDHgQnCiVdMeHAjjHzOoBEVndrH2IYnlvQqkI/edit';

export default function AjustesScreen() {
  const [a, setA] = useState<Ajustes | null>(null);
  const [probando, setProbando] = useState(false);

  useFocusEffect(
    useCallback(() => {
      leerAjustes().then(setA);
    }, []),
  );

  if (!a) return <View style={{ flex: 1, backgroundColor: colores.fondo }} />;

  const set = (k: keyof Ajustes, v: any) => setA({ ...a, [k]: v });

  const guardar = async () => {
    await guardarAjustes(a);
    Alert.alert('Guardado', 'Los ajustes se han guardado.');
  };

  const probar = async () => {
    setProbando(true);
    try {
      await guardarAjustes(a); // usar lo que hay en pantalla
      const d = await getDespensa();
      Alert.alert('Conexión OK', `El backend responde. Productos en despensa: ${d.length}.`);
    } catch (e: any) {
      Alert.alert('Falló la conexión', e?.message || 'Revisa la URL y la clave.');
    } finally {
      setProbando(false);
    }
  };

  return (
    <ScrollView style={styles.fondo} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <Text style={styles.label}>Avisar de caducidad con antelación (días)</Text>
      <TextInput
        style={styles.input}
        value={String(a.diasAviso)}
        onChangeText={(t) => set('diasAviso', parseInt(t || '0', 10) || 0)}
        keyboardType="number-pad"
      />

      <Text style={styles.seccion}>Conexión (avanzado)</Text>

      <Text style={styles.label}>URL del backend (Apps Script /exec)</Text>
      <TextInput
        style={styles.input}
        value={a.apiUrl}
        onChangeText={(t) => set('apiUrl', t)}
        autoCapitalize="none"
        autoCorrect={false}
        multiline
      />

      <Text style={styles.label}>Clave (API key)</Text>
      <TextInput
        style={styles.input}
        value={a.apiKey}
        onChangeText={(t) => set('apiKey', t)}
        autoCapitalize="none"
        autoCorrect={false}
      />

      <View style={styles.fila}>
        <TouchableOpacity style={[styles.boton, styles.botonSec]} onPress={probar} disabled={probando}>
          <Ionicons name="pulse-outline" size={18} color={colores.primario} />
          <Text style={[styles.botonTxt, { color: colores.primario }]}>
            {probando ? 'Probando…' : 'Probar conexión'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.boton} onPress={guardar}>
          <Ionicons name="save-outline" size={18} color="#fff" />
          <Text style={styles.botonTxt}>Guardar</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity style={styles.enlace} onPress={() => Linking.openURL(URL_HOJA)}>
        <Ionicons name="open-outline" size={18} color={colores.textoSuave} />
        <Text style={styles.enlaceTxt}>Abrir la hoja de cálculo (editar familias, ver datos)</Text>
      </TouchableOpacity>

      <Text style={styles.nota}>
        Despensa v1.0 · Datos en Google Sheets vía Apps Script · Productos identificados con Open Food Facts.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: colores.fondo },
  seccion: { fontSize: 13, fontWeight: '800', color: colores.textoSuave, textTransform: 'uppercase', marginTop: 22, marginBottom: 4 },
  label: { fontSize: 13, fontWeight: '700', color: colores.textoSuave, marginTop: 14, marginBottom: 6 },
  input: {
    backgroundColor: colores.tarjeta,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: colores.texto,
  },
  fila: { flexDirection: 'row', gap: 10, marginTop: 18 },
  boton: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    backgroundColor: colores.primario,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botonSec: { backgroundColor: '#e8f0e9' },
  botonTxt: { color: '#fff', fontWeight: '800' },
  enlace: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    marginTop: 24,
    padding: 12,
    backgroundColor: colores.tarjeta,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colores.borde,
  },
  enlaceTxt: { color: colores.textoSuave, fontSize: 14, flex: 1 },
  nota: { color: '#9aa0a6', fontSize: 12, marginTop: 24, textAlign: 'center' },
});
