# Handoff — Colún · IA en acción — 2026-12-07 (Parte 2)

Rama `feat/colun` (worktree `~/Proyectos/adoOps.Digital-colun`, cortada de `origin/main` 8bb9e3c). Encargo completo en
`_insumos/colun/PROMPT_colun_dashboard.md` (fuera del repo, en el checkout principal `~/Proyectos/adoOps.Digital/_insumos/`).

## Estado

| Parte | Estado | Plazo |
|---|---|---|
| Seed + Parte 1 · tablero de línea base | En producción desde el 07-12 (PR #9, deploy con `npm run desplegar`) | hoy, 07-dic |
| Parte 2 · formulario de salida `/colun/salida` | Hecho en la rama `feat/colun-salida`, probado de punta a punta en 375 px; **sin commit ni deploy**. Tabla `colun_salida` ya creada en producción (vacía) | publicado antes del mié 09-dic |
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

## Parte 2 · evaluación de salida

- `/colun/salida` — formulario público, sin login, marca Colun. 28 preguntas con el texto exacto de `instrumento_salida.md` (el test lo compara contra el archivo). Una por pantalla, barra de avance, aviso de "sin IA" antes de la 3, guardado en cada paso. Al terminar, agradecimiento sin puntaje ni claves.
- `/api/colun/salida` — `iniciar` / `guardar` / `terminar`. Valida cada respuesta contra el instrumento en el servidor. Nunca dice si el correo está en la línea base.
- Retomar: el navegador guarda un token aleatorio y el servidor su SHA-256. Mismo navegador → vuelve con sus respuestas. Otro navegador con el mismo correo → sigue desde donde quedó **sin ver** lo ya respondido (cualquiera que sepa un correo podría escribir encima; no podría leer). Correo ya enviado → "Ya respondiste".
- `/dashboard360/colun/salida` — avance (enviadas, en curso, con y sin pareja, pendientes de corrección) y enlace para enviar.
- `/dashboard360/colun/salida/[id]` — ficha: casos con clave, dimensiones, todas las respuestas y corrección de 13–15 (0/2/3/5 por criterio). Un ejercicio a medio marcar no se guarda. "Sugerir con IA" precarga una propuesta con la rúbrica; no cuenta hasta guardarla.
- Puntaje calculado al leer (`lib/colun/salida.ts`, solo servidor): casos B, D, C, A, D, B, C, A, D, B; dimensiones y bloques de la pauta (seguridad obligatoria = 6). Con ejercicios sin corregir el total es `null` ("pendiente"), nunca cero.
- Pregunta 24: tres cifras opcionales (acepta coma decimal y aumentos de tiempo) + selector registrado / estimado / no medido / no aplica + comentario. `textoTiempos()` arma el párrafo con el molde del instrumento.

## Modelo de datos

`db/colun.ts` (reexportado en `db/schema.ts`):
- `colun_participantes`: 221 filas; columnas indexadas (correo único, gerencia) + `datos` jsonb con el registro del insumo + `ejercicios` jsonb (texto de 22–24 desde el CSV crudo). **Sin RUT.**
- `colun_config`: `matriz` (`umbralCompetencia`, `oportunidad`) y `preliminar` (bool). Se editan desde el tablero.
- `colun_salida`: una fila por correo; `respuestas` jsonb, `correccion` y `sugerencia` jsonb, `participante_id` (null = sin pareja), `token_hash`, `estado` en_curso/completa. Creada con `scripts/colun-setup.mjs`.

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

Incluye `tests/colun-salida.test.ts`: 28 preguntas y tipos, textos idénticos al instrumento, la clave fuera del módulo del navegador, validaciones y puntuación. 10/10 el 07-12.

`tests/colun-cifras.test.ts` comprueba las cifras de control del encargo (n, promedio 59,1, mediana 61, niveles, dimensiones, componentes, bloques, cuadrantes, referentes 45, uso diario 27 %, gerencias, 37 tardíos, 122 tareas) contra el JSON y contra la base, con las mismas funciones que pinta la pantalla. 2/2 en verde el 07-12. `tsc`, `eslint` y `next build` ok.

`tsx` quedó declarado como devDependency (ya estaba instalado como transitiva) para correr el test con `node:test`.

## Decisiones

- Tablero dentro de Dashboard360 (sesión y cuenta existentes) en vez de un login nuevo. Si la contraparte de Colún necesita entrar sola, crear una cuenta que vea solo `colun` en `lib/cuentas.ts`.
- "Tarea declarada" = más de 3 caracteres y no una negativa ("Prefiero no decirlo."): da 122, la cifra del encargo (123 no vacías).
- Cuadrante recalculado desde `total` y `info_tarea` con la configuración (por defecto 60 y A/B/C); reproduce exactamente el del insumo.
- `_insumos/` agregado al `.gitignore`.

## Pendiente

- Commit, PR y deploy: `colun_*` ya existen en producción, así que el orden "tablas antes que código" está cumplido.
- **Parte 2: publicar** (commit, PR, deploy) antes del mié 09-dic y pasarle el enlace a Pablo.
- **"Sugerir con IA" sin probar contra el modelo real**: en local no hay clave (`OPENAI_API_KEY` y `ZAI_API_KEY` vacías en `.env.local`); se probó el mensaje de error. En Vercel están ambas: usará Z.ai `glm-5.2` (o `COLUN_CORRECTOR_MODEL`). Probar con una respuesta real después del deploy.
- Parte 3 (contraste, antes del lun 14-dic). Probar con 5 respuestas de salida ficticias y borrarlas después.
- `next build` se detiene una vez por un aviso de seguridad de Next 16.4.1 y pasa al reintentar; hay un worktree aparte `adoOps.Digital-sec` (rama `sec/next-16.4.1`) para eso.
- Limpiar al cerrar: entrada `adoops-colun` en `~/Proyectos/.claude/launch.json`.
- Vercel no desplegó solo el merge del PR #9 a `main` (sin registro de deploy para `c408b8f`); la configuración está bien. En el próximo merge, revisar que aparezca el deploy en ~2 min; si vuelve a fallar, reconectar el repo en Vercel → Settings → Git.
