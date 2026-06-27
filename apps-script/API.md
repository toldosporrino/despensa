# Despensa — API (Apps Script)

Backend sobre Google Sheets "Despensa". Todas las llamadas requieren `?key=API_KEY`.
URL base = la URL `/exec` de la implementación como app web.

## Autenticación
- `key` en query (`?key=...`) o en el body JSON. Si no coincide → `{ok:false, error:"unauthorized"}`.

## Lecturas (GET)
| Acción | Ejemplo | Devuelve |
|---|---|---|
| `productos` | `?action=productos&key=...` | todos los productos |
| `lotes` | `?action=lotes&key=...` (`&incluir_consumidos=1` opcional) | lotes activos |
| `producto` | `?action=producto&barcode=84100...&key=...` | 1 producto o null |
| `familias` | `?action=familias&key=...` | lista de nombres de familia |
| `despensa` | `?action=despensa&key=...` | productos con `familia`, `stock` total y sus `lotes` |
| `avisos` | `?action=avisos&dias=7&key=...` | `{caducan:[...], stock_bajo:[...]}` |

## Escrituras (POST, body JSON)
Incluir siempre `key` y `action` en el body.

### add_lote
Crea un lote. Si el `barcode` no existe como producto, lo crea (autoaprendizaje).
```json
{ "action":"add_lote", "key":"...", "barcode":"3017620422003",
  "caducidad":"2026-12-31", "cantidad":2,
  "nombre":"Nutella", "marca":"Ferrero", "foto":"https://...",
  "unidad":"bote", "familia":"Desayuno y dulces", "stock_minimo":1 }
```
→ `{ ok:true, lote:{...}, producto_creado:true|false }`

### upsert_producto
Crea o actualiza un producto (solo toca los campos enviados).
```json
{ "action":"upsert_producto", "key":"...", "barcode":"...", "nombre":"...", "stock_minimo":2 }
```

### consumir
Resta cantidad a un lote; si llega a 0 lo marca `consumido=SI`. Sin `cantidad` = consumir entero.
```json
{ "action":"consumir", "key":"...", "id":"L1750936...", "cantidad":1 }
```

### set_stock_minimo
```json
{ "action":"set_stock_minimo", "key":"...", "barcode":"...", "stock_minimo":3 }
```

## Hojas
- `productos`: barcode, nombre, marca, foto, stock_minimo, unidad, familia
- `lotes`: id, barcode, caducidad, cantidad, fecha_alta, consumido
  - stock de un producto = suma de `cantidad` de sus lotes con `consumido != SI`
- `familias`: familia (lista editable a mano; la app la usa para agrupar y para el selector)
