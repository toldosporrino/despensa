// Consulta a Open Food Facts para autorrellenar nombre/marca/foto a partir del
// código de barras, y sugerir una familia mapeando sus categorías a las nuestras.

export type InfoProducto = {
  nombre: string;
  marca: string;
  foto: string;
  familiaSugerida?: string;
};

// Mapa palabra-clave (en categorías OFF) -> familia de la despensa.
// Se evalúa en orden; la primera coincidencia gana.
const MAPA_FAMILIAS: Array<[RegExp, string]> = [
  [/dairy|milk|cheese|yogurt|yoghurt|egg|leche|queso|yogur|huevo|lacteo|lácteo/i, 'Lácteos y huevos'],
  [/beverage|drink|water|juice|soda|bebida|agua|zumo|refresco|cerveza|vino|beer|wine/i, 'Bebidas'],
  [/pasta|rice|legume|cereal|flour|arroz|harina|legumbre|pasta/i, 'Despensa/Secos'],
  [/canned|conserv|tinned/i, 'Conservas'],
  [/oil|sauce|aceite|salsa|vinegar|vinagre|condiment/i, 'Aceite y salsas'],
  [/breakfast|biscuit|cookie|chocolate|cereal|jam|desayuno|galleta|mermelada|dulce|candy|sweet/i, 'Desayuno y dulces'],
  [/snack|chips|crisp|aperitivo|patatas fritas/i, 'Snacks'],
  [/frozen|congelad/i, 'Congelados'],
  [/fruit|vegetable|fresh|fruta|verdura|hortaliza/i, 'Frescos (fruta/verdura)'],
  [/meat|fish|seafood|carne|pescado|marisco|pollo|cerdo|ternera/i, 'Carne y pescado'],
  [/hygiene|cleaning|detergent|soap|higiene|limpieza|detergente|jabon|jabón/i, 'Higiene y limpieza'],
  [/pet|dog|cat|mascota|perro|gato/i, 'Mascotas'],
];

function sugerirFamilia(categorias: string): string | undefined {
  if (!categorias) return undefined;
  for (const [re, fam] of MAPA_FAMILIAS) {
    if (re.test(categorias)) return fam;
  }
  return undefined;
}

export async function buscarEnOFF(barcode: string): Promise<InfoProducto | null> {
  try {
    const campos = 'product_name,product_name_es,brands,image_url,categories,categories_tags';
    const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(
      barcode,
    )}.json?fields=${campos}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(url, { headers: { 'User-Agent': 'DespensaApp/2.0 (toldosporrino)' }, signal: controller.signal }).finally(() => clearTimeout(timer));
    if (!res.ok) return null;
    const json = await res.json();
    if (!json || json.status !== 1 || !json.product) return null;

    const p = json.product;
    const nombre: string = p.product_name_es || p.product_name || '';
    const marca: string = (p.brands || '').split(',')[0].trim();
    const foto: string = p.image_url || '';
    const cats: string = `${p.categories || ''} ${(p.categories_tags || []).join(' ')}`;

    return {
      nombre,
      marca,
      foto,
      familiaSugerida: sugerirFamilia(cats),
    };
  } catch {
    return null;
  }
}
