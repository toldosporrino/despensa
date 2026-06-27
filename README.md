# Despensa

App Android (Expo / React Native) para controlar la despensa de casa: escaneas el
código de barras al comprar, metes caducidad y cantidad, y la app avisa de lo que
**caduca pronto** y del **stock bajo**. Los datos viven en **Google Sheets** (vía
Apps Script) y los nombres de producto se autorrellenan con **Open Food Facts**.

## Arquitectura

```
despensa/
├── app/                      # Pantallas (expo-router)
│   ├── _layout.tsx           # Stack raíz (+ modal "agregar")
│   ├── agregar.tsx           # Formulario de alta de lote
│   └── (tabs)/
│       ├── _layout.tsx       # Pestañas
│       ├── index.tsx         # Despensa (agrupada por familia)
│       ├── escanear.tsx      # Cámara + lectura de barras
│       ├── avisos.tsx        # Caduca pronto + stock bajo
│       └── ajustes.tsx       # Días de aviso + conexión + enlace a la hoja
├── lib/
│   ├── api.ts                # Cliente del backend (Apps Script)
│   ├── config.ts             # URL/clave/ajustes (AsyncStorage)
│   ├── openfoodfacts.ts      # Lookup por barras + sugerencia de familia
│   ├── fechas.ts             # Utilidades de caducidad/colores
│   ├── theme.ts              # Paleta
│   └── types.ts              # Tipos
└── apps-script/              # Backend (Google Apps Script) — ver API.md
    ├── Code.gs
    └── API.md
```

El backend (hoja + Apps Script) ya está creado y desplegado. Modelo:
- **productos**: barcode, nombre, marca, foto, stock_minimo, unidad, familia
- **lotes**: id, barcode, caducidad, cantidad, fecha_alta, consumido
- **familias**: lista editable a mano

## Puesta en marcha (desarrollo)

```bash
cd despensa
npm install --legacy-peer-deps
# alinea las versiones nativas con el SDK de Expo (importante):
npx expo install expo-camera
npx expo start            # abre con Expo Go o development build en el móvil
# o directamente en un dispositivo/emulador Android conectado:
npx expo start --android
```

> El escaneo de barras necesita cámara real: usa un **móvil** (Expo Go o build),
> no el navegador.

## Configuración

La URL del backend y la clave vienen por defecto en `lib/config.ts`, y se pueden
cambiar en la pantalla **Ajustes** sin recompilar. Para empezar de cero los datos,
ejecuta `limpiarTodo()` en el editor de Apps Script.
