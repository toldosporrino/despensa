import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { addLote, getFamilias, getProducto } from '../lib/api';
import { desdeHoy, formatoCorto } from '../lib/fechas';
import { buscarEnOFF } from '../lib/openfoodfacts';
import { colores } from '../lib/theme';

// dd/mm/aaaa -> yyyy-mm-dd  (o '' si vacío/incompleto)
function aISO(txt: string): string {
  const m = txt.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return '';
  const dd = m[1].padStart(2, '0');
  const mm = m[2].padStart(2, '0');
  return `${m[3]}-${mm}-${dd}`;
}

export default function AgregarScreen() {
  const router = useRouter();
  const { barcode } = useLocalSearchParams<{ barcode: string }>();
  const code = String(barcode || '');

  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [origen, setOrigen] = useState<'sheet' | 'off' | 'nuevo'>('nuevo');

  const [nombre, setNombre] = useState('');
  const [marca, setMarca] = useState('');
  const [foto, setFoto] = useState('');
  const [familia, setFamilia] = useState('');
  const [unidad, setUnidad] = useState('ud');
  const [cantidad, setCantidad] = useState(1);
  const [stockMin, setStockMin] = useState('');
  const [cadTexto, setCadTexto] = useState('');

  const [familias, setFamilias] = useState<string[]>([]);
  const [pickerVisible, setPickerVisible] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [fams, prod] = await Promise.all([getFamilias(), getProducto(code)]);
        setFamilias(fams);
        if (prod) {
          // Ya conocido: prerellenar desde la hoja
          setOrigen('sheet');
          setNombre(prod.nombre || '');
          setMarca(prod.marca || '');
          setFoto(prod.foto || '');
          setFamilia(prod.familia || '');
          setUnidad(prod.unidad || 'ud');
          setStockMin(prod.stock_minimo ? String(prod.stock_minimo) : '');
        } else {
          // Nuevo: intentar Open Food Facts
          const off = await buscarEnOFF(code);
          if (off) {
            setOrigen('off');
            setNombre(off.nombre || '');
            setMarca(off.marca || '');
            setFoto(off.foto || '');
            if (off.familiaSugerida) setFamilia(off.familiaSugerida);
          } else {
            setOrigen('nuevo');
          }
        }
      } catch (e: any) {
        Alert.alert('Error', e?.message || 'No se pudieron cargar los datos.');
      } finally {
        setCargando(false);
      }
    })();
  }, [code]);

  const guardar = async () => {
    if (!nombre.trim()) {
      Alert.alert('Falta el nombre', 'Pon al menos un nombre para el producto.');
      return;
    }
    setGuardando(true);
    try {
      await addLote({
        barcode: code,
        nombre: nombre.trim(),
        marca: marca.trim(),
        foto,
        familia: familia || 'Otros',
        unidad: unidad.trim() || 'ud',
        cantidad,
        caducidad: aISO(cadTexto),
        stock_minimo: stockMin ? Number(stockMin) : 0,
      });
      router.back();
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'No se pudo guardar.');
      setGuardando(false);
    }
  };

  const etiquetaOrigen = useMemo(() => {
    if (origen === 'sheet') return 'Ya en tu despensa — añades otro lote';
    if (origen === 'off') return 'Datos de Open Food Facts (revísalos)';
    return 'Producto nuevo — rellénalo a mano';
  }, [origen]);

  if (cargando) {
    return (
      <View style={styles.centro}>
        <ActivityIndicator size="large" color={colores.primario} />
        <Text style={styles.cargandoTxt}>Buscando el producto…</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={styles.fondo} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <View style={styles.cabecera}>
          {foto ? (
            <Image source={{ uri: foto }} style={styles.foto} />
          ) : (
            <View style={[styles.foto, styles.fotoVacia]}>
              <Ionicons name="cube-outline" size={28} color={colores.textoSuave} />
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.barcode}>{code}</Text>
            <Text style={styles.origen}>{etiquetaOrigen}</Text>
          </View>
        </View>

        <Campo label="Nombre">
          <TextInput style={styles.input} value={nombre} onChangeText={setNombre} placeholder="Nombre del producto" />
        </Campo>

        <Campo label="Marca">
          <TextInput style={styles.input} value={marca} onChangeText={setMarca} placeholder="Marca (opcional)" />
        </Campo>

        <Campo label="Familia">
          <TouchableOpacity style={styles.selector} onPress={() => setPickerVisible(true)}>
            <Text style={[styles.selectorTxt, !familia && { color: '#9aa0a6' }]}>
              {familia || 'Elige una familia'}
            </Text>
            <Ionicons name="chevron-down" size={18} color={colores.textoSuave} />
          </TouchableOpacity>
        </Campo>

        <View style={styles.fila}>
          <Campo label="Cantidad" style={{ flex: 1 }}>
            <View style={styles.stepper}>
              <TouchableOpacity style={styles.stepBtn} onPress={() => setCantidad((c) => Math.max(1, c - 1))}>
                <Ionicons name="remove" size={20} color={colores.primario} />
              </TouchableOpacity>
              <Text style={styles.stepNum}>{cantidad}</Text>
              <TouchableOpacity style={styles.stepBtn} onPress={() => setCantidad((c) => c + 1)}>
                <Ionicons name="add" size={20} color={colores.primario} />
              </TouchableOpacity>
            </View>
          </Campo>
          <Campo label="Unidad" style={{ width: 110 }}>
            <TextInput style={styles.input} value={unidad} onChangeText={setUnidad} placeholder="ud / bote…" />
          </Campo>
        </View>

        <Campo label="Caducidad (dd/mm/aaaa)">
          <TextInput
            style={styles.input}
            value={cadTexto}
            onChangeText={setCadTexto}
            keyboardType="numbers-and-punctuation"
            placeholder="dd/mm/aaaa (vacío = sin fecha)"
          />
          <View style={styles.rapidos}>
            {[
              { t: '+1 mes', v: { meses: 1 } },
              { t: '+3 m', v: { meses: 3 } },
              { t: '+6 m', v: { meses: 6 } },
              { t: '+1 año', v: { anios: 1 } },
            ].map((b) => (
              <TouchableOpacity key={b.t} style={styles.chip} onPress={() => setCadTexto(formatoCorto(desdeHoy(b.v)))}>
                <Text style={styles.chipTxt}>{b.t}</Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity style={[styles.chip, styles.chipBorrar]} onPress={() => setCadTexto('')}>
              <Text style={[styles.chipTxt, { color: colores.textoSuave }]}>sin fecha</Text>
            </TouchableOpacity>
          </View>
        </Campo>

        <Campo label="Stock mínimo (aviso si baja de aquí)">
          <TextInput
            style={styles.input}
            value={stockMin}
            onChangeText={setStockMin}
            keyboardType="number-pad"
            placeholder="0 = sin aviso de stock"
          />
        </Campo>

        <TouchableOpacity style={styles.guardar} onPress={guardar} disabled={guardando}>
          {guardando ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <Ionicons name="checkmark" size={20} color="#fff" />
              <Text style={styles.guardarTxt}>Guardar en la despensa</Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>

      {/* Selector de familia */}
      <Modal visible={pickerVisible} transparent animationType="slide" onRequestClose={() => setPickerVisible(false)}>
        <TouchableOpacity style={styles.modalFondo} activeOpacity={1} onPress={() => setPickerVisible(false)}>
          <View style={styles.modalCaja}>
            <Text style={styles.modalTitulo}>Elige familia</Text>
            <FlatList
              data={familias}
              keyExtractor={(f) => f}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.modalItem}
                  onPress={() => {
                    setFamilia(item);
                    setPickerVisible(false);
                  }}
                >
                  <Text style={styles.modalItemTxt}>{item}</Text>
                  {familia === item && <Ionicons name="checkmark" size={20} color={colores.primario} />}
                </TouchableOpacity>
              )}
            />
          </View>
        </TouchableOpacity>
      </Modal>
    </KeyboardAvoidingView>
  );
}

function Campo({ label, children, style }: { label: string; children: React.ReactNode; style?: any }) {
  return (
    <View style={[styles.campo, style]}>
      <Text style={styles.label}>{label}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: colores.fondo },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: colores.fondo },
  cargandoTxt: { color: colores.textoSuave },
  cabecera: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
    backgroundColor: colores.tarjeta,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colores.borde,
    padding: 12,
    marginBottom: 14,
  },
  foto: { width: 60, height: 60, borderRadius: 8, backgroundColor: '#f0f1f3' },
  fotoVacia: { alignItems: 'center', justifyContent: 'center' },
  barcode: { fontSize: 15, fontWeight: '700', color: colores.texto },
  origen: { fontSize: 13, color: colores.textoSuave, marginTop: 2 },
  campo: { marginBottom: 14 },
  label: { fontSize: 13, fontWeight: '700', color: colores.textoSuave, marginBottom: 6 },
  input: {
    backgroundColor: colores.tarjeta,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: colores.texto,
  },
  selector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colores.tarjeta,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  selectorTxt: { fontSize: 16, color: colores.texto },
  fila: { flexDirection: 'row', gap: 12 },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colores.tarjeta,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  stepBtn: {
    width: 40,
    height: 40,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNum: { fontSize: 18, fontWeight: '800', color: colores.texto },
  rapidos: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  chip: {
    backgroundColor: '#e8f0e9',
    borderRadius: 16,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  chipBorrar: { backgroundColor: '#eceef0' },
  chipTxt: { color: colores.primarioOsc, fontWeight: '700', fontSize: 13 },
  guardar: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: colores.primario,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  guardarTxt: { color: '#fff', fontWeight: '800', fontSize: 16 },
  modalFondo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modalCaja: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: 16,
    maxHeight: '70%',
  },
  modalTitulo: { fontSize: 16, fontWeight: '800', color: colores.texto, marginBottom: 10 },
  modalItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colores.borde,
  },
  modalItemTxt: { fontSize: 16, color: colores.texto },
});
