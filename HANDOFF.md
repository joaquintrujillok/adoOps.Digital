# Handoff — Colún · IA en acción — 2026-12-08 (V2: ajustes de Nelson y Parte 3)

Rama `feat/colun` (worktree `~/Proyectos/adoOps.Digital-colun`, cortada de `origin/main` 8bb9e3c). Encargo completo en
`_insumos/colun/PROMPT_colun_dashboard.md` (fuera del repo, en el checkout principal `~/Proyectos/adoOps.Digital/_insumos/`).

## Estado

| Parte | Estado | Plazo |
|---|---|---|
| Seed + Parte 1 · tablero de línea base | En producción desde el 07-12 (PR #9, deploy con `npm run desplegar`) | hoy, 07-dic |
| Parte 2 · formulario de salida `/colun/salida` | En producción desde el 07-12 (PR #11) | publicado antes del mié 09-dic |
| V2 · ajustes de Nelson (3 tandas) + Parte 3 · contraste | Rama `feat/colun-v2` (desde `ebf44d2`), **sin commit ni deploy**. Tablas nuevas ya creadas en producción (vacías) | antes del lun 14-dic |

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

## V2 · ajustes de Nelson (docx `Colun_Ajustes_dashboard_V2_simple`)

Navegación nueva: Resumen ejecutivo · Competencias y brechas (`/bloques`) · Adopción · Gerencias · Talento interno (`/talento`) · Portafolio de oportunidades (`/oportunidades`) · Estrategia de continuidad (`/matriz`) · Evaluación e impacto (`/contraste` y `/salida`, con sub-pestañas) · Personas.

- **Filtro de fecha** `?corte=4nov|11nov` (117 / 184 / todas 221). `?tardios=no` sigue funcionando como alias de `11nov`.
- **Revisión humana de 22–24**: formulario en la ficha `/personas/[id]#revision`, con la respuesta, la rúbrica 0/2/3/5 precargada con la precorrección IA y "Guardar y pasar a la siguiente pendiente". Tabla `colun_revision`; sin fila = preliminar. La primera persona que guarda deja "revisada"; si guarda otra, "con segunda revisión". Al leer, `recalcular()` (en `modelo.ts`) rehace ejercicios, dimensiones, total, nivel, bloques y brechas; el test prueba que con los criterios del insumo reproduce exacto a las 221. Insignia del encabezado: "x de 221 revisadas". Filtro `?revision=` en Personas y columna en el CSV.
- **Umbrales**: `guardarMatriz` / `restablecerMatriz` / `fijarPreliminar` solo para admin o gerente (`puedePublicar`); cada cambio queda en `colun_config_log` y se lista en la matriz.
- **Parte 3 · contraste** (`/contraste`, `lib/colun/contraste.ts`, funciones puras): n inicial / final / emparejados / sin pareja; competencias solo con corrección completa (promedios, % por dimensión, movimiento de nivel); adopción en pp (P16–P20 vs P6, P7, P8, P9, P5); transferencia P22 (D/E/F y E/F); tiempos P24 con mediana y n, registrado aparte de estimado; P25, P26, P27 (4–5); por bloque (sin "ninguno"); matriz actualizada (puntaje de salida + P22 B–F) con quién cambia; pie obligatorio. Filtro de bloque propio; los globales se aplican a la línea base. Antes/después también en la ficha de salida.
- **Resumen ejecutivo**: 5 hallazgos que se recalculan con filtros; casos vs ejercicios en 0–100 con la brecha marcada; dimensiones en %, títulos que dicen el hallazgo.
- **Colores**: rojo solo para alertas, verde para cumplimiento, celeste neutro (default de `Barras` y `Logro`), ámbar para pendiente; siempre con texto y n.
- **Gerencias**: ordenadas por puntaje, promedio general como barra y fila de referencia, aviso n < 10.
- **Matriz**: "nivel aplicado o superior (≥ 60)"; nota P11 D (5, tarea sin acceso) vs E (53, sin tarea); ★ referente potencial vs ☆ solo dispuesto.
- **Talento interno**: 45 dispuestos (P25 C/D) vs 37 referentes potenciales (dispuestos + total ≥ 60), por gerencia.
- **Adopción**: frecuencia, autonomía, aplicaciones (P10), acceso, barreras primero; nota de selección múltiple.
- **Portafolio**: clasificación editable por tarea (proceso, tipo, impacto, datos, factibilidad, riesgo, responsable, estado idea/validación/piloto/implementación), todo "por validar" por defecto; tabla `colun_oportunidad`. Aviso: 122 tareas ≠ 163 con P11 A/B/C ≠ proyectos validados.
- **Excluido**: vistas de difusión con permisos (hasta acordar accesos con Nelson).

## Verificación

```bash
COLUN_INSUMOS=../adoOps.Digital/_insumos/colun npm run test:colun
```

Incluye `tests/colun-salida.test.ts`: 28 preguntas y tipos, textos idénticos al instrumento, la clave fuera del módulo del navegador, validaciones y puntuación, y el contraste con 5 salidas ficticias. 11/11 el 08-12 (el de cifras incluye `recalcular` contra las 221 y los cortes 117/184). Verificado en el navegador el 08-12 (escritorio y 375 px, sin desborde): resumen, filtros 117/184 y alias `tardios=no`, revisión de la persona 1 (56 → 61, sube a Aplicado y a Activar proyecto), registro de umbrales, contraste y antes/después con 5 salidas ficticias, clasificación del portafolio. Todos los datos de prueba se borraron (colun_salida, colun_revision, colun_oportunidad y colun_config_log en 0).

`tests/colun-cifras.test.ts` comprueba las cifras de control del encargo (n, promedio 59,1, mediana 61, niveles, dimensiones, componentes, bloques, cuadrantes, referentes 45, uso diario 27 %, gerencias, 37 tardíos, 122 tareas) contra el JSON y contra la base, con las mismas funciones que pinta la pantalla. 2/2 en verde el 07-12. `tsc`, `eslint` y `next build` ok.

`tsx` quedó declarado como devDependency (ya estaba instalado como transitiva) para correr el test con `node:test`.

## Decisiones

- Tablero dentro de Dashboard360 (sesión y cuenta existentes) en vez de un login nuevo. Si la contraparte de Colún necesita entrar sola, crear una cuenta que vea solo `colun` en `lib/cuentas.ts`.
- "Tarea declarada" = más de 3 caracteres y no una negativa ("Prefiero no decirlo."): da 122, la cifra del encargo (123 no vacías).
- Cuadrante recalculado desde `total` y `info_tarea` con la configuración (por defecto 60 y A/B/C); reproduce exactamente el del insumo.
- `_insumos/` agregado al `.gitignore`.

## Pendiente

- Commit, PR y deploy: `colun_*` ya existen en producción, así que el orden "tablas antes que código" está cumplido.
- **V2: commit, PR y deploy** de `feat/colun-v2` antes del lun 14-dic. Las tablas `colun_revision`, `colun_config_log` y `colun_oportunidad` ya existen en producción.
- Preguntar a Nelson de dónde sale su 220 (el CSV crudo tiene 221 filas y 221 correos únicos).
- **"Sugerir con IA" sin probar contra el modelo real**: en local no hay clave (`OPENAI_API_KEY` y `ZAI_API_KEY` vacías en `.env.local`); se probó el mensaje de error. En Vercel están ambas: usará Z.ai `glm-5.2` (o `COLUN_CORRECTOR_MODEL`). Probar con una respuesta real después del deploy.
- `next build` se detiene una vez por un aviso de seguridad de Next 16.4.1 y pasa al reintentar; hay un worktree aparte `adoOps.Digital-sec` (rama `sec/next-16.4.1`) para eso.
- Limpiar al cerrar: entrada `adoops-colun` en `~/Proyectos/.claude/launch.json`.
- Vercel no desplegó solo el merge del PR #9 a `main` (sin registro de deploy para `c408b8f`); la configuración está bien. En el próximo merge, revisar que aparezca el deploy en ~2 min; si vuelve a fallar, reconectar el repo en Vercel → Settings → Git.
