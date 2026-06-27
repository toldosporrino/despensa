import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  RefreshControl,
  SectionList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { consumir, getDespensa } from '../../lib/api';
import { colorCaducidad, diasRestantes, formatoCorto } from '../../lib/fechas';
import { colores } from '../../lib/theme';
import { ProductoDespensa } from '../../lib/types';

type Seccion = { title: string; data: ProductoDespensa[] };

export default function DespensaScreen() {
  const router = useRouter();
  const [secciones, setSecciones] = useState<Seccion[]>([]);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const productos = await getDespensa();
      // agrupar por familia
      const porFamilia: Record<string, ProductoDespensa[]> = {};
      for (const p of productos) {
        const f = p.familia || 'Otros';
        (porFamilia[f] = porFamilia[f] || []).push(p);
      }
      const secs: Seccion[] = Object.keys(porFamilia)
        .sort((a, b) => a.localeCompare(b))
        .map((f) => ({
          title: f,
          data: porFamilia[f].sort((a, b) => a.nombre.localeCompare(b.nombre)),
        }));
      setSecciones(secs);
    } catch (e: any) {
      Alert.alert('Error', 'No se pudo cargar la despensa.\n' + (e?.message || ''));
    } finally {
      setCargando(false);
      setRefrescando(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      cargar();
    }, [cargar]),
  );

  const onConsumir = (p: ProductoDespensa) => {
    const lote = p.lotes[0]; // el de caducidad más próxima
    if (!lote) return;
    Alert.alert('Consumir', `¿Gastar 1 de "${p.nombre}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Sí',
        onPress: async () => {
          try {
            await consumir(lote.id, 1);
            cargar();
          } catch (e: any) {
            Alert.alert('Error', e?.message || 'No se pudo consumir.');
          }
        },
      },
    ]);
  };

  if (cargando) {
    return (
      <View style={styles.centro}>
        <ActivityIndicator size="large" color={colores.primario} />
      </View>
    );
  }

  return (
    <SectionList
      style={{ backgroundColor: colores.fondo }}
      contentContainerStyle={{ padding: 12, paddingBottom: 40 }}
      sections={secciones}
      keyExtractor={(item) => item.barcode}
      refreshControl={
        <RefreshControl
          refreshing={refrescando}
          onRefresh={() => {
            setRefrescando(true);
            cargar();
          }}
        />
      }
      renderSectionHeader={({ section }) => (
        <Text style={styles.familia}>{section.title}</Text>
      )}
      renderItem={({ item }) => <ProductoFila p={item} onConsumir={() => onConsumir(item)} />}
      ListEmptyComponent={
        <View style={styles.centro}>
          <Ionicons name="file-tray-outline" size={48} color={colores.textoSuave} />
          <Text style={styles.vacio}>Tu despensa está vacía.</Text>
          <TouchableOpacity style={styles.botonEscanear} onPress={() => router.push('/escanear')}>
            <Ionicons name="barcode-outline" size={18} color="#fff" />
            <Text style={styles.botonEscanearTxt}>Escanear un producto</Text>
          </TouchableOpacity>
        </View>
      }
    />
  );
}

function ProductoFila({ p, onConsumir }: { p: ProductoDespensa; onConsumir: () => void }) {
  const lote = p.lotes[0];
  const dias = lote ? diasRestantes(lote.caducidad) : null;
  const bajoStock = p.stock_minimo > 0 && p.stock < p.stock_minimo;

  return (
    <View style={styles.tarjeta}>
      {p.foto ? (
        <Image source={{ uri: p.foto }} style={styles.foto} />
      ) : (
        <View style={[styles.foto, styles.fotoVacia]}>
          <Ionicons name="cube-outline" size={22} color={colores.textoSuave} />
        </View>
      )}

      <View style={{ flex: 1 }}>
        <Text style={styles.nombre} numberOfLines={1}>
          {p.nombre || p.barcode}
        </Text>
        {!!p.marca && <Text style={styles.marca}>{p.marca}</Text>}
        {lote ? (
          <Text style={[styles.cad, { color: colorCaducidad(dias) }]}>
            Caduca {formatoCorto(lote.caducidad)}
            {dias != null && (dias < 0 ? ' · ¡caducado!' : ` · ${dias} d`)}
          </Text>
        ) : (
          <Text style={styles.cadSin}>Sin caducidad</Text>
        )}
      </View>

      <View style={styles.derecha}>
        <Text style={[styles.stock, bajoStock && { color: colores.peligro }]}>
          {p.stock}
          {p.unidad ? ` ${p.unidad}` : ''}
        </Text>
        {bajoStock && <Text style={styles.stockBajo}>stock bajo</Text>}
        <TouchableOpacity style={styles.menos} onPress={onConsumir} disabled={!lote}>
          <Ionicons name="remove" size={20} color={lote ? colores.primario : colores.borde} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30, gap: 10 },
  vacio: { color: colores.textoSuave, fontSize: 15 },
  botonEscanear: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: colores.primario,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 24,
    marginTop: 8,
  },
  botonEscanearTxt: { color: '#fff', fontWeight: '700' },
  familia: {
    fontSize: 13,
    fontWeight: '800',
    color: colores.textoSuave,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 14,
    marginBottom: 6,
    paddingHorizontal: 4,
  },
  tarjeta: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colores.tarjeta,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colores.borde,
    padding: 10,
    marginBottom: 8,
    gap: 12,
  },
  foto: { width: 48, height: 48, borderRadius: 8, backgroundColor: '#f0f1f3' },
  fotoVacia: { alignItems: 'center', justifyContent: 'center' },
  nombre: { fontSize: 16, fontWeight: '700', color: colores.texto },
  marca: { fontSize: 13, color: colores.textoSuave },
  cad: { fontSize: 13, fontWeight: '600', marginTop: 2 },
  cadSin: { fontSize: 13, color: '#9aa0a6', marginTop: 2 },
  derecha: { alignItems: 'flex-end', gap: 2 },
  stock: { fontSize: 16, fontWeight: '800', color: colores.texto },
  stockBajo: { fontSize: 11, color: colores.peligro, fontWeight: '700' },
  menos: {
    marginTop: 4,
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: colores.borde,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
