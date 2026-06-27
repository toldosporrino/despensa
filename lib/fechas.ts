// Utilidades de fechas para caducidades (todo en yyyy-MM-dd).

export function hoyISO(): string {
  return toISO(new Date());
}

export function toISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}

// Suma meses/años a hoy y devuelve yyyy-MM-dd (para los botones rápidos).
export function desdeHoy({ meses = 0, anios = 0 }: { meses?: number; anios?: number }): string {
  const d = new Date();
  d.setMonth(d.getMonth() + meses);
  d.setFullYear(d.getFullYear() + anios);
  return toISO(d);
}

// Días que faltan para una caducidad (negativo = ya caducó).
export function diasRestantes(iso: string): number | null {
  if (!iso) return null;
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const cad = new Date(+m[1], +m[2] - 1, +m[3]);
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  return Math.round((cad.getTime() - hoy.getTime()) / 86400000);
}

// Formato bonito dd/mm/aaaa.
export function formatoCorto(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return iso || '—';
  return `${m[3]}/${m[2]}/${m[1]}`;
}

// Color semáforo según días restantes.
export function colorCaducidad(dias: number | null): string {
  if (dias == null) return '#9aa0a6';     // sin fecha
  if (dias < 0) return '#c5221f';          // caducado (rojo fuerte)
  if (dias <= 7) return '#e8710a';         // muy pronto (naranja)
  if (dias <= 30) return '#f9ab00';        // pronto (ámbar)
  return '#188038';                        // ok (verde)
}
