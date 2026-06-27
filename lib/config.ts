// Configuración de la app: URL del backend (Apps Script), clave y ajustes locales.
// La URL y la clave traen un valor por defecto, pero se pueden cambiar desde
// la pantalla de Ajustes (se guardan en el dispositivo con AsyncStorage).

import AsyncStorage from '@react-native-async-storage/async-storage';

// --- valores por defecto (los del despliegue actual) ---
export const DEFAULT_API_URL =
  'https://script.google.com/macros/s/AKfycbwPlRYTGTlJIi_4TpS79TF9kZIliIrwZ-nRApoPkzUjN5DYsr-K_f_H1Q4sinKcT8-OKQ/exec';
export const DEFAULT_API_KEY = 'd3sp_7f3a9c2e8b1d4f60a5c7e9d2b8a1f4c6';
export const DEFAULT_DIAS_AVISO = 7;

const K_URL = 'cfg.apiUrl';
const K_KEY = 'cfg.apiKey';
const K_DIAS = 'cfg.diasAviso';

export type Ajustes = {
  apiUrl: string;
  apiKey: string;
  diasAviso: number;
};

export async function leerAjustes(): Promise<Ajustes> {
  const [url, key, dias] = await Promise.all([
    AsyncStorage.getItem(K_URL),
    AsyncStorage.getItem(K_KEY),
    AsyncStorage.getItem(K_DIAS),
  ]);
  return {
    apiUrl: url || DEFAULT_API_URL,
    apiKey: key || DEFAULT_API_KEY,
    diasAviso: dias ? parseInt(dias, 10) : DEFAULT_DIAS_AVISO,
  };
}

export async function guardarAjustes(a: Ajustes): Promise<void> {
  await Promise.all([
    AsyncStorage.setItem(K_URL, a.apiUrl),
    AsyncStorage.setItem(K_KEY, a.apiKey),
    AsyncStorage.setItem(K_DIAS, String(a.diasAviso)),
  ]);
}
