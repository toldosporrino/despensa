// Cliente del backend (Apps Script). Lee la URL/clave de los ajustes guardados.

import { leerAjustes } from './config';
import { Avisos, NuevoLote, Producto, ProductoDespensa } from './types';

type RespOK<T> = { ok: true; data: T };
type RespErr = { ok: false; error: string };

async function base() {
  const a = await leerAjustes();
  return { url: a.apiUrl, key: a.apiKey };
}

// --- GET: ?action=...&key=... ---
async function get<T>(action: string, params: Record<string, string> = {}): Promise<T> {
  const { url, key } = await base();
  const qs = new URLSearchParams({ action, key, ...params }).toString();
  const res = await fetch(`${url}?${qs}`, { method: 'GET' });
  const json = (await res.json()) as RespOK<T> | RespErr;
  if (!('ok' in json) || !json.ok) {
    throw new Error((json as RespErr).error || 'error_desconocido');
  }
  return json.data;
}

// --- POST: body JSON (sin Content-Type explícito para evitar preflight CORS en web) ---
async function post<T = any>(body: Record<string, any>): Promise<T> {
  const { url, key } = await base();
  const res = await fetch(url, {
    method: 'POST',
    body: JSON.stringify({ ...body, key }),
  });
  const json = await res.json();
  if (!json || json.ok === false) {
    throw new Error((json && json.error) || 'error_desconocido');
  }
  return json as T;
}

// ---------- Lecturas ----------
export function getDespensa() {
  return get<ProductoDespensa[]>('despensa');
}

export function getFamilias() {
  return get<string[]>('familias');
}

export function getAvisos(dias: number) {
  return get<Avisos>('avisos', { dias: String(dias) });
}

export function getProducto(barcode: string) {
  return get<Producto | null>('producto', { barcode });
}

// ---------- Escrituras ----------
export function addLote(lote: NuevoLote) {
  return post({ action: 'add_lote', ...lote });
}

export function consumir(id: string, cantidad?: number) {
  return post({ action: 'consumir', id, ...(cantidad != null ? { cantidad } : {}) });
}

export function setStockMinimo(barcode: string, stock_minimo: number) {
  return post({ action: 'set_stock_minimo', barcode, stock_minimo });
}
