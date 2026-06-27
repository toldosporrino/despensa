import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import {
  Alert,
  Linking,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { colores } from '../../lib/theme';

export default function EscanearScreen() {
  const router = useRouter();
  const [permiso, pedirPermiso] = useCameraPermissions();
  const [activo, setActivo] = useState(true);
  const [manual, setManual] = useState('');
  const bloqueado = useRef(false);

  // Reactivar el escáner cada vez que se vuelve a la pestaña.
  useFocusEffect(
    useCallback(() => {
      bloqueado.current = false;
      setActivo(true);
      return () => setActivo(false);
    }, []),
  );

  const onScan = (barcode: string) => {
    if (bloqueado.current) return;
    bloqueado.current = true;
    setActivo(false);
    router.push({ pathname: '/agregar', params: { barcode } });
  };

  const irManual = () => {
    const code = manual.trim();
    if (!code) return;
    setManual('');
    router.push({ pathname: '/agregar', params: { barcode: code } });
  };

  // --- permisos ---
  if (!permiso) {
    return <View style={styles.fondo} />;
  }
  if (!permiso.granted) {
    return (
      <View style={[styles.fondo, styles.centro]}>
        <Ionicons name="camera-outline" size={48} color="#fff" />
        <Text style={styles.aviso}>Necesito permiso para usar la cámara y escanear.</Text>
        <TouchableOpacity
          style={styles.boton}
          onPress={async () => {
            const r = await pedirPermiso();
            if (!r.granted && !r.canAskAgain) Linking.openSettings();
          }}
        >
          <Text style={styles.botonTxt}>Conceder permiso</Text>
        </TouchableOpacity>
        <ManualBox value={manual} onChange={setManual} onSubmit={irManual} />
      </View>
    );
  }

  return (
    <View style={styles.fondo}>
      {activo && (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          barcodeScannerSettings={{
            barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'qr', 'code39'],
          }}
          onBarcodeScanned={({ data }) => onScan(data)}
        />
      )}
      <View style={styles.overlay} pointerEvents="box-none">
        <View style={styles.marco} />
        <Text style={styles.instr}>Apunta al código de barras</Text>
        <ManualBox value={manual} onChange={setManual} onSubmit={irManual} oscuro />
      </View>
    </View>
  );
}

function ManualBox({
  value,
  onChange,
  onSubmit,
  oscuro,
}: {
  value: string;
  onChange: (s: string) => void;
  onSubmit: () => void;
  oscuro?: boolean;
}) {
  return (
    <View style={[styles.manualBox, oscuro && { backgroundColor: 'rgba(0,0,0,0.55)' }]}>
      <Text style={styles.manualLabel}>¿No lee? Introduce el código a mano:</Text>
      <View style={styles.manualFila}>
        <TextInput
          style={styles.manualInput}
          value={value}
          onChangeText={onChange}
          keyboardType="number-pad"
          placeholder="Ej. 8410014510020"
          placeholderTextColor="#9aa0a6"
          onSubmitEditing={onSubmit}
        />
        <TouchableOpacity style={styles.manualBtn} onPress={onSubmit}>
          <Ionicons name="arrow-forward" size={20} color="#fff" />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: '#000' },
  centro: { alignItems: 'center', justifyContent: 'center', padding: 24, gap: 14 },
  aviso: { color: '#fff', textAlign: 'center', fontSize: 15 },
  boton: { backgroundColor: colores.primario, paddingVertical: 10, paddingHorizontal: 20, borderRadius: 24 },
  botonTxt: { color: '#fff', fontWeight: '700' },
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  marco: {
    width: 250,
    height: 160,
    borderWidth: 3,
    borderColor: '#fff',
    borderRadius: 16,
    backgroundColor: 'transparent',
  },
  instr: { color: '#fff', marginTop: 16, fontSize: 15, fontWeight: '600' },
  manualBox: {
    position: 'absolute',
    bottom: 24,
    left: 16,
    right: 16,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: 12,
    padding: 12,
  },
  manualLabel: { fontSize: 13, color: colores.textoSuave, marginBottom: 6 },
  manualFila: { flexDirection: 'row', gap: 8 },
  manualInput: {
    flex: 1,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 16,
    color: colores.texto,
  },
  manualBtn: {
    width: 44,
    backgroundColor: colores.primario,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
