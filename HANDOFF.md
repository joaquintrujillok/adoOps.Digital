# Handoff — Colún · IA en acción — 2026-12-07

Rama `feat/colun` (worktree `~/Proyectos/adoOps.Digital-colun`, cortada de `origin/main` 8bb9e3c). Encargo completo en
`_insumos/colun/PROMPT_colun_dashboard.md` (fuera del repo, en el checkout principal `~/Proyectos/adoOps.Digital/_insumos/`).

## Estado

| Parte | Estado | Plazo |
|---|---|---|
| Seed + Parte 1 · tablero de línea base | Hecho y verificado en navegador con sesión real (escritorio y 375 px), **sin commit ni deploy** | hoy, 07-dic |
| Parte 2 · formulario de salida `/colun/salida` | Pendiente | publicado antes del mié 09-dic |
| Parte 3 · vista de contraste | Pendiente | antes del lun 14-dic |

Presentación de Nelson a Colún: martes 15-dic, 10:00.

## Rutas (Parte 1)

Todas bajo la sesión de Dashboard360 (proxy + `requireSession()` en cada página y acción), módulo `colun` encendido solo en la cuenta `adoops`.

- `/dashboard360/colun` — resumen (tarjetas, niveles, logro por dimensión, casos vs ejercicios)
- `/dashboard360/colun/gerencias` — tabla y barras; "Sin clasificar" aparte
- `/dashboard360/colun/bloques` — Recomendado / Requiere refuerzo y ranking de brechas
- `/dashboard360/colun/adopcion` — preguntas 5–11 y 25, cruce autonomía vs puntaje
- `/dashboard360/colun/matriz` — 2×2 con conteo, acción, lista al hacer clic (`?c=`), ★ referentes, umbrales editables
- `/dashboard360/colun/personas` — búsqueda, orden, CSV (`/api/dashboard360/colun/export`)
- `/dashboard360/colun/personas/[id]` — ficha individual (incluye texto de los ejercicios 22–24)
- `/dashboard360/colun/oportunidades` — 122 tareas declaradas, filtro por cuadrante

Filtros globales en la URL: `gerencia`, `nivel`, `tardios=no` (excluye los 37 que respondieron desde el 11-nov).
Diseño: marca de colun.cl (Montserrat, rojo #EC4F51, verdes #40520F / #9CBC43, píldoras) en `app/dashboard360/(app)/colun/colun.css`,
redefiniendo los tokens `--d360-*` dentro de `.colun-root`. Logo oficial: `public/colun/logo-colun.png`, recortado de colun.cl/imagenes/sitio/op.jpg con fondo transparente.

## Modelo de datos

`db/colun.ts` (reexportado en `db/schema.ts`):
- `colun_participantes`: 221 filas; columnas indexadas (correo único, gerencia) + `datos` jsonb con el registro del insumo + `ejercicios` jsonb (texto de 22–24 desde el CSV crudo). **Sin RUT.**
- `colun_config`: `matriz` (`umbralCompetencia`, `oportunidad`) y `preliminar` (bool). Se editan desde el tablero.

Lógica: `lib/colun/modelo.ts` (tipos, textos, reglas), `lib/colun/agregados.ts` (cálculos puros), `lib/colun/datos.ts` (lecturas tolerantes a fallos, prefijo `[colun]`), `lib/colun/pagina.ts` (sesión + filtros), `lib/colun/personas.ts` (tabla y CSV).

## Cómo cargar

Las tablas se crean con un setup idempotente, **no con `db:migrate`**: el historial de drizzle no conoce las tablas de Pulso, GIA ni las columnas `cuenta` de `venta_*`, y `db:generate` producía una migración que intentaba recrearlas. Se descartó.

```bash
node scripts/colun-setup.mjs
node scripts/colun-seed.mjs ../adoOps.Digital/_insumos/colun "<ruta al CSV crudo de Google Forms>" --dry
node scripts/colun-seed.mjs ../adoOps.Digital/_insumos/colun "<ruta al CSV crudo de Google Forms>"
```

El CSV crudo viene en `~/Downloads/assesmentcolun.zip` (zip dentro de zip; usar `ditto -x -k`, `unzip` falla con el nombre). El seed es idempotente por correo. **Hay una sola base: esto escribe en producción.** Ya corrido el 07-12-2026: 221 filas, 37 tardías, 221 con texto de ejercicios.

## Verificación

```bash
COLUN_INSUMOS=../adoOps.Digital/_insumos/colun npm run test:colun
```

`tests/colun-cifras.test.ts` comprueba las cifras de control del encargo (n, promedio 59,1, mediana 61, niveles, dimensiones, componentes, bloques, cuadrantes, referentes 45, uso diario 27 %, gerencias, 37 tardíos, 122 tareas) contra el JSON y contra la base, con las mismas funciones que pinta la pantalla. 2/2 en verde el 07-12. `tsc`, `eslint` y `next build` ok.

`tsx` quedó declarado como devDependency (ya estaba instalado como transitiva) para correr el test con `node:test`.

## Decisiones

- Tablero dentro de Dashboard360 (sesión y cuenta existentes) en vez de un login nuevo. Si la contraparte de Colún necesita entrar sola, crear una cuenta que vea solo `colun` en `lib/cuentas.ts`.
- "Tarea declarada" = más de 3 caracteres y no una negativa ("Prefiero no decirlo."): da 122, la cifra del encargo (123 no vacías).
- Cuadrante recalculado desde `total` y `info_tarea` con la configuración (por defecto 60 y A/B/C); reproduce exactamente el del insumo.
- `_insumos/` agregado al `.gitignore`.

## Pendiente

- Commit, PR y deploy: `colun_*` ya existen en producción, así que el orden "tablas antes que código" está cumplido.
- Partes 2 y 3 (ver encargo). La Parte 2 necesitará `colun_salida` (agregar al setup, no a una migración).
- `next build` se detiene una vez por un aviso de seguridad de Next 16.4.1 y pasa al reintentar; hay un worktree aparte `adoOps.Digital-sec` (rama `sec/next-16.4.1`) para eso.
- Limpiar al cerrar: entrada `adoops-colun` en `~/Proyectos/.claude/launch.json`.
