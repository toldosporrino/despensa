import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { getAvisos } from '../../lib/api';
import { leerAjustes } from '../../lib/config';
import { colorCaducidad, formatoCorto } from '../../lib/fechas';
import { colores } from '../../lib/theme';
import { Avisos } from '../../lib/types';

export default function AvisosScreen() {
  const [avisos, setAvisos] = useState<Avisos | null>(null);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const { diasAviso } = await leerAjustes();
      setAvisos(await getAvisos(diasAviso));
    } catch {
      setAvisos(null);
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

  if (cargando) {
    return (
      <View style={styles.centro}>
        <ActivityIndicator size="large" color={colores.primario} />
      </View>
    );
  }

  const caducan = avisos?.caducan || [];
  const stockBajo = avisos?.stock_bajo || [];
  const sinNada = caducan.length === 0 && stockBajo.length === 0;

  return (
    <ScrollView
      style={{ backgroundColor: colores.fondo }}
      contentContainerStyle={{ padding: 12, paddingBottom: 40 }}
      refreshControl={
        <RefreshControl
          refreshing={refrescando}
          onRefresh={() => {
            setRefrescando(true);
            cargar();
          }}
        />
      }
    >
      {sinNada && (
        <View style={styles.centro}>
          <Ionicons name="checkmark-circle-outline" size={48} color={colores.primario} />
          <Text style={styles.ok}>Todo en orden. Nada caduca pronto ni hay stock bajo.</Text>
        </View>
      )}

      {caducan.length > 0 && (
        <>
          <Text style={styles.titulo}>
            <Ionicons name="time-outline" size={16} /> Caducan pronto ({avisos?.dias} días)
          </Text>
          {caducan.map((c) => (
            <View key={c.id} style={styles.tarjeta}>
              <View style={[styles.punto, { backgroundColor: colorCaducidad(c.dias_restantes) }]} />
              <View style={{ flex: 1 }}>
                <Text style={styles.nombre}>{c.nombre}</Text>
                <Text style={styles.sub}>
                  Caduca {formatoCorto(c.caducidad)} · {c.cantidad} ud
                </Text>
              </View>
              <Text style={[styles.dias, { color: colorCaducidad(c.dias_restantes) }]}>
                {c.dias_restantes < 0 ? '¡caducado!' : `${c.dias_restantes} d`}
              </Text>
            </View>
          ))}
        </>
      )}

      {stockBajo.length > 0 && (
        <>
          <Text style={[styles.titulo, { marginTop: 18 }]}>
            <Ionicons name="trending-down-outline" size={16} /> Stock bajo
          </Text>
          {stockBajo.map((s) => (
            <View key={s.barcode} style={styles.tarjeta}>
              <View style={[styles.punto, { backgroundColor: colores.peligro }]} />
              <View style={{ flex: 1 }}>
                <Text style={styles.nombre}>{s.nombre}</Text>
                <Text style={styles.sub}>
                  Quedan {s.stock} (mínimo {s.stock_minimo})
                </Text>
              </View>
              <Ionicons name="cart-outline" size={22} color={colores.peligro} />
            </View>
          ))}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30, gap: 10 },
  ok: { color: colores.textoSuave, textAlign: 'center', fontSize: 15 },
  titulo: { fontSize: 14, fontWeight: '800', color: colores.texto, marginBottom: 8 },
  tarjeta: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colores.tarjeta,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colores.borde,
    padding: 12,
    marginBottom: 8,
    gap: 12,
  },
  punto: { width: 10, height: 10, borderRadius: 5 },
  nombre: { fontSize: 16, fontWeight: '700', color: colores.texto },
  sub: { fontSize: 13, color: colores.textoSuave, marginTop: 2 },
  dias: { fontSize: 15, fontWeight: '800' },
});
