# Motor de diagnóstico formativo (`diag_`) — estado y traspaso

Primer tenant: **Enovus** (preventa de formación en IA generativa). Demo prevista
para el jueves 10 o el viernes 11 de diciembre de 2026. Rama `feat/enovus-demo`,
creada desde `origin/main` (8bb9e3c).

## Qué hace

1. El vendedor crea una oportunidad y completa el **levantamiento** A01–A12.
2. **Instrumento**: se parte de la plantilla base, se propone la adaptación con
   IA y el control de calidad la revisa. Después vienen la revisión
   metodológica y la publicación, que genera un enlace y un QR.
3. **Aplicación** en `/d/CÓDIGO`: formulario móvil, una pregunta por pantalla,
   con opción "No sé". Se puede retomar desde el mismo navegador y hay una
   respuesta por identificador.
4. **Resultados**: logro por dimensión, niveles, alerta de seguridad
   independiente, la matriz de lo declarado frente a lo demostrado y los
   segmentos con un mínimo de 5 personas.
5. **Propuesta**: las reglas R1–R6 producen los módulos, las horas y las rutas.
   Los informes para el cliente y el interno se pueden editar y descargar en PDF.
6. **Bitácora**: estados, llamadas a IA (tokens y costo) y respuestas.

## Principios que el código respeta (no romper)

- **Las claves nunca salen del servidor.** El participante recibe
  `paraParticipante()`, que se arma campo a campo. Esto se verificó en la red el
  07-12-2026: la respuesta de `iniciar` no trae `clave`, `puntos` ni
  `dimension`. Hay además un test en `tests/diagnostico/motor.test.ts`.
- **La IA no toca la puntuación.** `aplicarAdaptacion()` copia la clave, los
  puntos, las dimensiones, los pesos y los niveles solo desde la base. Lo que
  devuelve la IA se filtra, y el test `adaptacion.test.ts` cubre una adaptación
  maliciosa.
- **La versión publicada es inmutable** (`diag_aplicaciones.publicado`).
  Reabrir crea una versión nueva, y las respuestas quedan con la suya.
- **La IA nunca recibe nombres ni correos**: `cifras()` en `lib/diagnostico/ia.ts`.
- **El PDF del cliente no lleva identificadores.** `pdfCliente` descarta a los
  participantes antes de renderizar. Se verificó con `pdftotext`: 0
  identificadores en el PDF del cliente y 40 en el interno.
- **Repo público.** El instrumento base (claves) **no se commitea**: se siembra
  en la base de datos desde `_insumos/enovus/instrumento_ia_base.json`, fuera
  del repo.

## Modelo de datos (`db/diag.ts`, reexportado en `db/schema.ts`)

| Tabla | Qué guarda |
|---|---|
| `diag_tenants` | slug, nombre, `marca` jsonb (nombre, colores, logo) |
| `diag_usuarios` | usuario por tenant, hash scrypt, rol |
| `diag_instrumentos` | plantilla base por (slug, versión), con las claves |
| `diag_oportunidades` | cliente, estado, `levantamiento` jsonb, `ficticio` |
| `diag_aplicaciones` | versión, adaptación, visto bueno, `publicado` (snapshot), código, invitados, cierre |
| `diag_respuestas` | token, identificador, respuestas jsonb, completa, `ficticio` |
| `diag_reglas` | reglas R1–R6 por tenant (umbral, horas, módulo) |
| `diag_informes` | contenido por (aplicación, tipo cliente/interno) |
| `diag_eventos` | bitácora (estado, IA con tokens y costo, respuestas) |

Las tablas **ya existen en la base de datos de producción**: se crearon el
07-12-2026 con `node --env-file=.env.local scripts/diag-setup.mjs`, que es
idempotente (`CREATE TABLE IF NOT EXISTS`). No se usó `drizzle-kit`.

## Operación

```bash
# Sembrar el tenant Enovus, su usuario vendedor, el instrumento, las reglas y la oportunidad ficticia
npx tsx --env-file=.env.local scripts/diag-sembrar.mts --instrumento /ruta/a/_insumos/enovus/instrumento_ia_base.json

# Ver oportunidades; borrar las ficticias o las reales (en cascada)
node --env-file=.env.local scripts/diag-limpiar.mjs
node --env-file=.env.local scripts/diag-limpiar.mjs --ficticias
node --env-file=.env.local scripts/diag-limpiar.mjs --en-vivo

npm run test:diag
```

La semilla agrega `DIAG_DEMO_EMAIL` y `DIAG_DEMO_CLAVE` al `.env.local` local.
Esas credenciales sirven también en producción, porque la base de datos es la
misma.

**Crear otro tenant:** se hace con una fila en `diag_tenants` (slug y `marca`),
un usuario en `diag_usuarios` (`hashClave()` de `lib/diagnostico/sesion.ts`) y
sus reglas en `diag_reglas`. Sirve de modelo el primer bloque de
`scripts/diag-sembrar.mts` (tenant, usuario y reglas). El CSS no se toca: los colores salen de `marca`.

## Marcha blanca (desde el 08-12-2026)

- El módulo pasó de `demo` a `produccion` en `lib/modulos.ts`. Desde ahí
  entran clientes reales.
- **Cuentas**: `npx tsx scripts/diag-usuario.mts --email … --nombre "…"`. La
  clave se genera al azar, no se imprime y queda en `.env.diag-usuarios.local`
  (ignorado por git). Hay que entregarla por un canal privado y borrar la
  línea. Las opciones son `--listar` y `--reiniciar`.
- Hoy todos los usuarios de un tenant ven todas sus oportunidades. Separar
  por vendedor queda pendiente: decisión de Enovus.
- **Presentación al cliente**: el botón "Descargar presentación (PowerPoint)"
  en Propuesta (`/api/diagnostico/[id]/presentacion`, `lib/diagnostico/presentacion.ts`)
  genera 8 láminas editables con la marca del tenant:
  1. portada;
  2. qué medimos;
  3. resultado general;
  4. logro por dimensión, con un gráfico nativo;
  5. hallazgos;
  6. programa;
  7. próximos pasos;
  8. cierre con los datos del vendedor.

  Solo lleva cifras agregadas. Se verificó que tiene 0 identificadores.
- **Marca Enovus**: el azul `#1E00FF` y la tipografía Montserrat vienen de
  enovus.com. El naranja `#E8590C` es nuestro y está por confirmar. Falta el
  logo: hay que descargarlo de su sitio con permiso o pedirlo a Enovus, y luego
  guardarlo como data URI en `diag_tenants.marca.logoUrl`.

## Antes del deploy

1. **`DIAG_SESSION_SECRET`** (32 caracteres o más) en Vercel, en Production. Sin
   ella, el login de `/diagnostico` falla. Después de agregarla hay que usar
   Redeploy del último deploy de Git, **no** `vercel --prod`.
2. **`OPENAI_API_KEY`** ya existe en Vercel para otros módulos. Si falta, el
   módulo funciona igual con plantillas deterministas y lo deja anotado en la
   bitácora.
3. **`DIAG_MODEL`** es opcional; el valor por defecto es `gpt-5.6-terra`.

## Umbrales provisionales (no validados)

Se ven en pantalla. Los globales están en `lib/diagnostico/config.ts` y los de
cada regla se editan en `/diagnostico/reglas`.

- Alerta de seguridad cuando el logro en Seguridad es menor que 75 %.
- Cobertura mínima de 60 % y al menos 8 respuestas para concluir.
- Segmento visible desde 5 personas.
- QC: la clave no puede medir más de 1,25 veces el promedio de los distractores.
  El instrumento base **gatilla una advertencia** en P10, P11, P13 y P14. Es
  así por diseño: se puede publicar con visto bueno metodológico.
- Cortes de nivel: Inicial 0–39, Aplicador 40–69 y Avanzado 70–100.
- Reglas:
  - R1, comprensión: menos de 60, 4 h.
  - R2, aplicación: menos de 60, 6 h.
  - R3, sobredeclaración: 15 % o más, 2 h.
  - R4, seguridad: 25 % o más con alerta, o evaluación crítica bajo 70, 3 h.
  - R5, dispersión: el nivel mayoritario bajo 60 %, 2 h.
  - R6, avanzado: 30 % o más, 6 h.

## Estado verificado (07-12-2026)

- `tsc` limpio, ESLint sin errores, 13 de 13 tests y `next build` exitoso. La
  primera corrida se detuvo con el aviso de Next.js sobre una vulnerabilidad
  conocida y la segunda pasó. **Pendiente**: actualizar Next.js, aparte de
  este módulo.
- Se ensayó el flujo completo en el navegador con la oportunidad de prueba
  "Prueba Ensayo SpA":
  - levantamiento, adaptación, QC con advertencia, revisión, visto bueno y
    publicación;
  - respuesta en viewport móvil con "No sé" y bloqueo de una segunda respuesta
    con el mismo seudónimo en mayúsculas;
  - cierre, resultados, informe, los dos PDF y la bitácora.
- Demo ficticia "Comercial Andes Sur": 40 de 52 respuestas, Inicial 10,
  Aplicador 17, Avanzado 13. Se encienden R4, R5 y R6.

## NO VERIFICADO

- **La IA real.** El `.env.local` local no tiene `OPENAI_API_KEY`, así que la
  adaptación y los informes salieron con plantilla determinista. El costo real
  por oportunidad está sin medir; se ve en la bitácora la primera vez que corra
  en producción.
- **El deploy en Vercel** con `DIAG_SESSION_SECRET`.
- **La marca real de Enovus.** Los colores son provisionales (#123c69 y
  #ef8a17) y no hay logo. Basta con editar `diag_tenants.marca`.

## Siguiente fase (fuera del recorte aprobado)

| Ítem | Esfuerzo estimado |
|---|---|
| Aprobación metodológica real: rol separado y flujo de dos personas | 0,5–1 día |
| Versión breve del instrumento (8 ítems) | 0,5 día |
| Corrección del ejercicio práctico con rúbrica (IA más revisión humana) | 1,5–2 días |
| Facturación y límites de uso por tenant | 1–2 días |
| Envío de invitaciones por correo y recordatorios | 1 día |
| Validación psicométrica de los cortes con datos piloto | depende de Enovus |

## Pendientes conocidos

- `/diagnostico` usa el favicon general de adoOps.
- `colun_config` y `colun_participantes` existen en la base de datos y se
  declaran en la rama de Colún, no en esta. `db:verificar` las marca hasta que
  se integren las dos ramas.
