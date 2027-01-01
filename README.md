# Despensa 2.0 — inventario doméstico de emergencia
Aplicación Android, Expo/React Native. El inventario vive en SQLite local y no necesita Internet. Contiene artículos, lotes, movimientos, familia de recursos, localización, peso neto/escurrido, volumen, kcal según etiqueta, conservación, fechas (caducidad/consumo preferente) y objetivos de autonomía configurables. El escáner funciona localmente; Open Food Facts es una búsqueda opcional que no impide dar de alta manualmente.

## Prueba e intercambio
1. Instala el APK firmado de prueba en dos Android. No desinstales una app con datos sin exportarlos primero. La v2 usa una base separada `despensa-v2.db`, vacía al instalar por primera vez.
2. Ajustes: configura ocupantes, consumos diarios y objetivo. Los valores iniciales son hipótesis editables; no implican necesidades nutricionales personalizadas.
3. Crea un artículo, añade uno o más lotes, registra movimientos. Revisa autonomía y avisos.
4. Activa modo avión, cierra y vuelve a abrir la app. Debes poder consultar, escanear (sin consulta externa), añadir, consumir y calcular autonomía.
5. Exporta JSON en Ajustes; comparte por Quick Share, Bluetooth o Drive. Importa en el otro móvil. Consume cantidades distintas de un lote ya compartido en ambos; vuelve a intercambiar e importar. Verifica suma de movimientos. Reimportar el mismo archivo no duplica.
6. CSV para consulta con hojas de cálculo (no es un formato de restauración). JSON es la copia completa, contiene información privada, no lo publiques.
7. Si se consume más stock del mismo lote simultáneamente del que había, se conserva el historial y se marca un conflicto; corregir el lote tras recuento físico. Los cambios concurrentes de metadatos de un artículo o perfil usan la última marca temporal y el ID como desempate; mantén relojes sincronizados. Evita editar los mismos metadatos simultáneamente. Cambiar formato/peso de un artículo afecta al cálculo de todos sus lotes; crea un artículo separado para otro formato.

## Desarrollo
- Node 24, Expo SDK 54. `npm ci --legacy-peer-deps`, `npm test`, `npm run typecheck`, `npx expo install --check`, `npx expo export --platform android`. Para cámara/SQLite/SecureStore/archivos, instala un APK de prueba o development build. Web no es objetivo ni está validado.
- `lib/ledger.ts`: validación, unión idempotente y proyección del registro de eventos, cálculo de autonomía.
- `lib/store.ts`: transacciones SQLite, UUID y persistencia.
- `lib/files.ts`: intercambio JSON y exportación CSV.
- `lib/sync.ts`: sincronización online opcional, claves en SecureStore.
- `apps-script/Code.gs`: backend v2 separado; instalar/configurar en hoja privada nueva, ver API.md. No se conecta a la antigua hoja v1. El secreto anterior de v1 estaba incrustado en el historial público; revocar/desactivar el despliegue antiguo. La rama nueva no incluye credenciales.
- La sincronización automática opcional se intenta en primer plano cada minuto y al volver a la app. La última sincronización válida se muestra en Ajustes; si falla, no se pierden cambios locales. Los eventos se conservan; no hay borrado destructivo. Mantén archivos de respaldo fuera del móvil.
- La autonomía excluye lotes con fecha vencida y conservación fría/desconocida. Los lotes sin fecha quedan señalados. No afirma que los alimentos sean seguros ni que la dieta sea completa. El agua no potable nunca cuenta como potable. El app no controla la potabilización.
- No se migra el antiguo inventario de prueba. Despensa v2 parte vacía sin tocar los datos v1.

## Alcance de la versión de prueba
Sincronización por archivo diseñada para Android. Sincronización de Google Sheets requiere desplegar el nuevo script y proporcionar clave/URL nueva. La base local no incluye cifrado específico; usa el bloqueo/cifrado del dispositivo; no almacenes historias clínicas ni secretos en el inventario. La validación en móviles reales y la revisión de dependencias son obligatorias antes de distribución estable. El repositorio público solo contiene código y datos de prueba ficticios.
