// Tipos compartidos de la app Despensa.

export type Lote = {
  id: string;
  barcode: string;
  caducidad: string;     // yyyy-MM-dd (o '')
  cantidad: number;
  fecha_alta: string;    // yyyy-MM-dd
  consumido: string;     // 'NO' | 'SI'
};

// Fila cruda de la pestaña 'productos' (lo que devuelve action=producto).
export type Producto = {
  barcode: string;
  nombre: string;
  marca: string;
  foto: string;
  stock_minimo: number | string;
  unidad: string;
  familia: string;
};

export type ProductoDespensa = {
  barcode: string;
  nombre: string;
  marca: string;
  foto: string;
  unidad: string;
  familia: string;
  stock_minimo: number;
  stock: number;
  lotes: Lote[];
};

export type AvisoCaduca = {
  id: string;
  barcode: string;
  nombre: string;
  caducidad: string;
  cantidad: number;
  dias_restantes: number;
};

export type AvisoStock = {
  barcode: string;
  nombre: string;
  stock: number;
  stock_minimo: number;
};

export type Avisos = {
  dias: number;
  caducan: AvisoCaduca[];
  stock_bajo: AvisoStock[];
};

// Datos que se mandan al crear un lote (y de paso crear el producto si es nuevo).
export type NuevoLote = {
  barcode: string;
  nombre?: string;
  marca?: string;
  foto?: string;
  familia?: string;
  unidad?: string;
  caducidad?: string;
  cantidad?: number;
  stock_minimo?: number;
};
