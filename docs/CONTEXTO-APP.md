# Nathor Fit — Contexto de la aplicación

> Para retomar el trabajo en una conversación nueva. Leer entero antes de tocar código.
> El personaje y las imágenes de Gemini tienen su propio archivo: [`CONTEXTO-PERSONAJE.md`](CONTEXTO-PERSONAJE.md).
> Actualizado: 2026-11-23.

## 1. Qué es

App para bajar de peso, en español rioplatense: calorías, macros, agua, ayuno, pasos, peso,
entrenamientos, foto de la comida con IA y código de barras.

- **Para quién:** solo para uso personal del dueño. **No va a Google Play ni a la venta** (cambio de
  rumbo del 2026-11-23; antes el plan era venderla).
- **Origen:** se armó imitando el funcionamiento de la app BitePal (pantallas, flujos, funciones), con
  identidad propia. Las capturas y reseñas de BitePal están en `replica/`, fuera del repo público.
- **Online:** https://nathoros.github.io/fitpal/ (GitHub Pages).
- **Repo:** `NathorOS/fitpal` en GitHub, **público**. Se sube con `gh` (sesión iniciada como NathorOS).
- **Forma de trabajo pedida por el dueño:** antes de cada fase, contar qué se hizo y qué se va a hacer, y
  esperar su OK.

## 2. Cómo correrla, probarla y publicarla

```bash
python3 -m http.server 8080 --directory www   # servidor local (también está en .claude/launch.json)
npm test                                      # 71 tests unitarios (node --test tests/)
npm run e2e                                   # 39 pruebas de punta a punta (Playwright 1.47 + axe)
```

- La compu tiene **Node 18**: por eso Playwright quedó fijo en la versión **1.47.2** (las nuevas piden Node 20).
- **En localhost el service worker NO se registra** (para no ver archivos viejos al desarrollar). Para probar
  el modo sin conexión en local: agregar `?sw=1` a la dirección.
- **Publicar:** `git push` a `main` → GitHub Actions (`.github/workflows/`) publica `www/` en Pages. El
  despliegue suele fallar la primera vez con "No artifacts named github-pages": se arregla con
  `gh run rerun <id> --repo NathorOS/fitpal`.
- **Cada vez que se cambian archivos de `www/`, subir la versión del caché en `www/sw.js`** (`nathorfit-v14`
  hoy) y sumar a su lista `ARCHIVOS` cualquier módulo nuevo. Un test (`tests/fase8.test.js`) falla si falta
  algún `.js`.
- Barrido de marca (que no quede nada de BitePal): `python3 ~/.claude/skills/replica-brand/sweep.py www --config replica/brand.json`.

## 3. Arquitectura

- **PWA "local-first"** en JavaScript puro con módulos ES, **sin framework y sin compilación**.
- **Datos:** IndexedDB en el teléfono (`www/js/db.js`). No hay servidor propio.
- **Rutas:** hash router en `www/js/app.js` (`#/hoy`, `#/registrar?fecha=…`). Cada vista de `www/js/ui/` exporta
  `montar(contenedor, params)` y crea su propio nodo raíz (si no, se acumulan listeners entre pantallas).
- **Estilos:** variables en `www/css/tokens.css` (fuente de verdad: `replica/design/tokens.json`),
  componentes en `componentes.css`, pantallas en `estilos.css`. Fuentes propias: Fredoka (títulos) y
  Nunito Sans (texto), en `www/fonts/`.
- **APK:** prevista con Capacitor (`com.nathoros.nathorfit`), **en pausa** hasta terminar el rediseño.

### Carpetas

| Ruta | Qué hay |
| --- | --- |
| `www/index.html` | Cascarón: barra inferior (Inicio, Entrenador, Progreso, Más) y botón "+" con su menú. Retos, Perfil, Álbum, Mi pueblo, Chequeo, Mi semana y Mi plan están en `#/mas` (`ui/mas.js`) |
| `www/js/app.js` | Router, menú "+", registro del service worker |
| `www/js/*.js` | Lógica pura (cálculos, base de datos, IA…) |
| `www/js/ui/*.js` | Pantallas |
| `www/js/datos/` | 135 alimentos argentinos y 62 ejercicios |
| `www/sw.js` | Service worker (caché para usar sin conexión) |
| `tests/` | Tests unitarios de la lógica |
| `e2e/` | Pruebas de punta a punta (Playwright) |
| `docs/PLAN.md` | Plan por fases (menciona a BitePal) |
| `docs/personaje/`, `docs/prototipos/` | Trabajo del personaje nuevo (ver el otro archivo) |
| `replica/` | Investigación de BitePal, diseño, paridad, plan y registro de pruebas |

## 4. Cómo funciona (por partes)

**Onboarding** (`ui/onboarding.js`): 13 preguntas en 3 bloques. El borrador queda en `sessionStorage`.
- **Ruedas de números** (`ui/rueda.js`) para altura, peso y peso meta. Son `spinbutton` accesibles con
  teclado.
- **Barra de IMC** en vivo (`ui/imc.js`): tramos de la OMS.
- **Plan final:** kcal, macros, agua, pasos, proteína, IMC y "Nuestro trato".
- Edad mínima 18.

**Cálculo del plan** (`objetivo.js`, `calculos.js`):
- Mifflin-St Jeor × factor de actividad.
- **Pisos de seguridad: 1200 kcal (mujeres) / 1500 kcal (hombres).**
- **Ritmo máximo: 1 % del peso por semana.**
- Meta de pasos por nivel de actividad: 6000 / 7500 / 9000 / 10000.
- `guardarPerfil(datos, hoy, { registrarPeso })`: al editar datos no se anota un peso falso.

**Hoy** (`ui/hoy.js`):
- Escena de arriba ilustrada, que cambia con la hora (`escena.js`), con el gatito encima.
- Tarjetas:
  - calorías (anillo y macros);
  - ajuste de meta propuesto;
  - ideas para cerrar el día;
  - comidas, con la miniatura de la foto si se anotó con IA;
  - actividad, con la meta de pasos;
  - agua;
  - ayuno con reloj en vivo;
  - puntaje del día.
- Flechas para ver días pasados.

**Registrar comida** (`ui/registrar.js`, `registro.js`):
- Búsqueda sin tildes en **456 alimentos** (`datos/alimentos.js` + `datos/alimentos-extra.js`, ampliada el
  2026-11-24 con mate dulce, café con azúcar, minutas, delivery, postres, fiambres y bebidas). Ignora "de",
  "con", etc., acepta plurales ("tostadas" encuentra "Tostada") y "sin" sí cuenta.
- **Si no lo encuentra (o no es lo que buscabas): botón "Calcular … con la IA"**, que abre Describir con lo
  buscado ya escrito. Lo que calcula la IA y no estaba en la base **queda guardado como alimento propio**
  (`aprenderDeIA`, con origen `ia`) y aparece en la próxima búsqueda.
- Hoja con porciones o gramos y favoritos.
- Registro rápido (solo kcal) y alimentos propios.
- Editar y borrar comidas; anotar en días pasados.
- Al guardar va a "Resultado" (puntaje 0–100 y consejos) y, si es la primera comida del día, a "Racha".

**Foto o texto con IA** (`ia.js`, `ui/ia.js`):
- Usa Gemini con la **clave propia del dueño**, guardada **solo en el teléfono** (IndexedDB, config
  `gemini_clave`). **Nunca va al código, al repo ni a los respaldos.** Se envía en el encabezado
  `x-goog-api-key`, nunca en la dirección.
- Primero busca cada plato en la base propia y, si no lo encuentra, usa la estimación de la IA.
- Todo pasa por el carrito para revisarlo antes de guardar.
- Guarda una miniatura de 160 px de la foto.
- **Probar la clave** pide la lista de modelos (instantáneo, no gasta cuota) y guarda el mejor flash disponible
  en config `gemini_modelo`. Todos los pedidos cortan si tardan (15 s la prueba, 45 s el resto) y al estimar
  comida se apaga el "pensamiento" del modelo (BUG-008).

**Entrenador con IA** (`entrenador.js`, `ui/entrenador.js`, pestaña con la diana; tarjeta en Hoy):
- Le manda a Gemini un **resumen** de los datos (`resumir`): perfil sin fecha de nacimiento, meta, lo de hoy,
  últimos 14 días, promedios de la semana, peso, entrenos y racha. Habla con la voz del personaje.
- Las reglas van en las instrucciones (piso 1200/1500 kcal, máximo 1 %/semana, nada médico) y **no toca el plan**.
- **Rutina:** ánimo, minutos y foco → la IA elige solo entre los ejercicios del equipo del usuario;
  `validarRutina` descarta inventados y acota series, repeticiones y tiempos. Se guarda en config
  `coach_rutina` y se reproduce con `#/sesion?rutina=ia`.
- **Cocinar:** texto y/o foto de la heladera → 3 recetas que entran en lo que queda; "Anotar esta" la manda
  al carrito para revisarla (y queda aprendida como alimento propio).
- **Cómo vengo:** análisis de 2 semanas (bien, a mejorar, plan de 3 acciones), uno por día (`coach_analisis`).
- **Charla:** historial de hasta 20 idas y vueltas en `coach_chat`.
- **Consejo del día** en Hoy y en el Entrenador: uno por día (`coach_consejo`), sin clave no se pide.

**Modo arcade: salidas con GPS** (`salida.js`, `mapa.js`, `sonido.js`, `ui/salida.js`, ruta `#/salida`,
botón "MODO ARCADE" arriba del Entrenador; funciona **sin** clave de Gemini):
- Caminata, carrera o bici, con meta de km opcional. GPS del navegador (`watchPosition`), sin Google.
- **Filtro del GPS:** descarta precisión peor que 35 m, el temblor (menos de 3–10 m) y los saltos imposibles
  según el modo. Pausa automática a los 12 s quieto; pausa a mano no cuenta lo que te moviste.
- **Calorías:** (MET−1) × kg × h por tramo, con el MET según la velocidad real (Compendium). Se guarda en
  `sesiones` como `tipo: 'actividad', fuente: 'gps'` y suma a Hoy como cualquier actividad.
- **Pasos:** estimados con la distancia y la altura (zancada 0,415 × altura caminando, 0,65 corriendo).
  Se muestran en la partida; **no** se suman a los pasos del día para no contar las calorías dos veces.
- **Juego:** moneda cada 100 m (250 m en bici) con combo hasta x5 (se corta quieto más de 30 s), nivel cada
  1 km (2 km en bici), desafíos relámpago (turbo, sin frenar, lluvia de monedas) desde los 2 min, y
  **fantasma**: tu salida más rápida del mismo modo (de 500 m o más). Estrellas, récords y voz cada km.
- **Mapa propio:** baldosas de OpenStreetMap (con crédito) + ruta en SVG; sin internet queda el fondo liso.
- **Sombra del fantasma:** se prefiere la salida más rápida que arrancó a menos de 150 m (`mismoLugar`): su
  recorrido se dibuja punteado y la sombra corre por él, adelante o atrás, con los metros de diferencia. En otro
  lugar, la sombra va sobre tu camino (atrás) o en la dirección en la que venís (adelante).
- **Mi pueblo** (`pueblo.js`, `ui/pueblo.js`, ruta `#/pueblo`): casilleros de 100 m; cada uno que pisás en una
  salida guardada es tuyo (niveles a 1, 3 y 7 salidas) y hay rangos por cantidad. Se calculan desde `sesiones`
  (`celdas`; las salidas viejas, desde la `ruta`). Los **lugares** se buscan solo al tocar el botón, con la zona
  redondeada a ~100 m, en dos servicios a la vez (alcanza con que conteste uno): **Wikipedia en español**
  (destacados a 10 km, con foto de Wikimedia y enlace al autor) y **Photon** (OpenStreetMap, 5 km). Overpass se
  sacó porque rechazaba las búsquedas por saturación (BUG-012). Quedan en config `pueblo_lugares`; además se
  pueden **agregar lugares propios** donde estás. Se desbloquean pasando a 60 m (destacados: 120 m). Cada
  destacado ganado es un premio (logro `pueblo-lugar-<id>`) y suma para las cosas del cuarto.
- La partida en curso se guarda cada 10 s en config `salida_en_curso` y se puede seguir o terminar después.
  Pantalla prendida con Wake Lock y modo bolsillo. **Límite:** como PWA, con la pantalla bloqueada el
  teléfono pausa el GPS (lo resuelve la APK).
- A la IA solo le llegan km, minutos, ritmo y kcal de las últimas salidas (`salidas_gps`), nunca coordenadas.

**Salud, semana, juego y planes** (estilos en `extras.css`, íconos propios en `ui/iconos.js`):
- **Chequeo** (`salud.js`, `#/salud`): sueño, ánimo y dolores del día (config `salud-<fecha>`) y esfuerzo 1–10
  en cada sesión (`sesiones.esfuerzo`, también al terminar salida, entrenamiento, partido o plan). Carga =
  minutos × esfuerzo; sugiere descansar o ir suave. Siempre orientativo.
- **Resumen semanal** (`semana.js`, `#/semana?atras=N`): lunes a domingo, 5 objetivos y comparación. Nunca
  premia comer de menos.
- **Misiones del pueblo** (`misiones.js`): 5 por semana; cada 2 cumplidas se gana una cosa de `img/tienda`
  para el cuarto (logros `pueblo-<lunes>-<id>`).
- **Álbum** (`#/album`): logros, lugares y cosas del cuarto.
- **Mapa del arcade:** tu personaje en lugar del punto; festeja al conquistar, subir de nivel o pasar al fantasma.
- **Modo partido** (`partido.js`, `#/partido`): cronómetro, marcador y tus tantos; guarda en `sesiones`
  (`fuente: 'partido'`); en curso en config `partido_en_curso`.
- **Planes** (`planes.js`, `#/plan`): de cero a 5 km, caminar 45 min y pedalear 1 h; 3 sesiones por semana
  guiadas con voz (config `plan_actual` y `plan_en_curso`).

**Fotos de comida** (`fotos.js`, `img/comidas/`): 65 fotos reales de Wikimedia Commons (240×240). La foto se
elige por el nombre del alimento; si ninguna lo representa bien, se usa el dibujo. Cada una conserva su licencia:
autores en `datos/creditos-fotos.js`, `img/comidas/CREDITOS.md` y la pantalla `#/creditos` (desde Perfil). Al
sumar una foto hay que sumar su crédito (hay un test).

**Déficit y fecha a la meta** (`deficit.js`, `ui/camino.js`): gasto del día = `tdee` de la meta + lo que suma
moverte (lo mismo que se suma a la meta), así el déficit planeado (`tdee − kcal_objetivo`) no cambia por entrenar.
Durante el día nunca se muestra más déficit que el planeado (comer menos no se premia); los días anotados a medias
(menos de 2 comidas o del 60 % de la meta) no cuentan. La fecha estimada arranca con el plan, pasa a usar el déficit
real con 5 días completos en 2 semanas y mezcla la tendencia de la balanza (4 pesadas en 14 días o más, hasta 70 %).
Si el ritmo supera el 1 % del peso por semana, avisa que comas la meta completa. Hoy guarda la fecha de cada día en
`localStorage` (`nathorfit-estimaciones`) para decir si se adelantó o se atrasó desde la semana pasada. Se ve en Hoy
(barra en la tarjeta de calorías y tarjeta "Camino a tu meta") y en Progreso ("Déficit por día").

**Motivación** (`motivacion.js`, pruebas en `tests/motivacion.test.js`):
- **Cerrar el día** (`#/cierre`, `ui/cierre.js`): 4 chequeos (comidas anotadas, ±10 % de la meta, agua, 20 min o la
  meta de pasos) dan sello de oro, plata o bronce en config `cierre-<fecha>`. Comer muy poco no cuenta como meta.
  Hoy muestra la tarjeta desde las 19 h y "¿Cerramos ayer?" hasta las 14 h.
- **Comodín de racha** (`rachaConComodines` en `estadisticas.js`): 1 cada 7 días seguidos (máx. 2); se gasta solo
  en un día sin anotar y la racha sigue. `racha()` ya lo usa, así que retos, logros y entrenador lo respetan.
- **Kilos**: logros `kilo-N` (cada kilo que no tiene insignia) y `pct-5..25` con medalla dibujada; `equivalencia(kg)`
  los traduce a yerba, gaseosas, sandías, packs de agua o bolsas de cemento.
- **Medidas y fotos** (`#/medidas`): medidas en config `medidas`; fotos achicadas a 900 px en `foto_progreso_<fecha>`.
- **Mi porqué** (`#/porque`): config `porque` y `foto_porque`; aparece en Hoy si volvés tras 2 días, si ayer comiste
  más de lo que gastaste o si hoy pasaste la meta (se cierra por el día).
- **Antojo** (`#/antojo`): 10 minutos (sessionStorage), +250 ml de agua e ideas de `sugerencias.js` que entran.
- **Duelo semanal**: tu semana hasta hoy contra los mismos días de la anterior (Hoy y Mi semana).
- Las claves `foto_*` son privadas como la clave de la IA: no salen en la copia y se conservan al restaurar (`esPrivada` en `db.js`).

**App de Android** (`android-app/`, Capacitor 6): abre `https://nathoros.github.io/fitpal/` (`server.url`), así que los
cambios de `www/` llegan solos. Lo nativo: avisos locales (`@capacitor/local-notifications`), GPS con la pantalla bloqueada
(`@capacitor-community/background-geolocation`, servicio en primer plano; también mantiene viva la sesión del plan), voz
(`@capacitor-community/text-to-speech`) y el widget (`NathorWidget.java` + puente `WidgetPlugin.java`). La web lo usa por
`js/nativo.js`, que no hace nada en el navegador. Avisos: config `avisos`, ids 1000–1999, se reprograman al abrir Inicio
(`ui/avisos.js` → `reprogramar()`). `.github/workflows/apk.yml` arma la APK en cada PR que toque `android-app/` y, en `main`,
la firma y la publica en Releases (`releases/latest/download/nathorfit.apk`). La clave de firma (PKCS12, alias `nathorfit`)
está en los secretos `NATHOR_KEYSTORE_BASE64`, `NATHOR_KEYSTORE_PASSWORD` y `NATHOR_KEY_ALIAS`; nunca va en el repo.
Solo hace falta una APK nueva al cambiar algo de `android-app/`; se instala encima si está firmada con la misma clave.

**Compartir** (`compartir.js`, `ui/compartir.js`, `#/compartir`): imagen 1080×1350 con kilómetros, tiempo,
cuadras y el recorrido sobre las calles (baldosas de OpenStreetMap con crédito). Por defecto no dibuja nada a
menos de 200 m de cada salida y llegada; se puede destildar. Se comparte con el teléfono o se descarga.

**Sin emojis a la vista:** íconos de `ui/iconos.js` (`ico`, `icoActividad`, `icoSesion`) y dibujos de comida
(`comidaImg`). Los campos `emoji` de los datos quedan solo como clave interna.

**Cuidado de los datos** (`respaldo.js`, BUG-011): al abrir se pide `navigator.storage.persist()` para que
Chrome no borre IndexedDB por su cuenta; Perfil muestra si quedó protegido. Hoy pide guardar una copia
(compartir a Drive, WhatsApp o mail) a los 2 días de empezar y después cada 7 (config `ultimo_respaldo`,
`respaldo_posponer`). La bienvenida del inicio deja recuperar un respaldo en vez de empezar de cero.

**Código de barras** (`codigo.js`, `ui/codigo.js`): Open Food Facts (sin clave), con la cámara
(`BarcodeDetector`) o el número escrito a mano.

**Agua, peso, actividad, pasos** (`actividad.js`, `ui/peso.js`, `ui/actividad.js`):
- **Agua:** meta de 35 ml/kg, entre 2 y 3,5 L.
- **Actividad:** kcal = (MET−1) × kg × h.
- **Pasos:** los que superan 5000 suman a la meta del día.
- **Peso:** se anota con rueda.

**Ayuno** (`ayuno.js`, `ui/ayuno.js`): protocolos de 12 a 18 h, con inicio editable.

**Entrenamiento** (`entrenamiento.js`, `ui/entrenar.js`, `ui/sesion.js`): 62 ejercicios, rutinas por equipo
y nivel, sesión guiada con descanso y progresión.

**Progreso, retos y racha** (`ui/progreso.js`, `retos.js`, `estadisticas.js`):
- Gráficos SVG con vista de tabla.
- 4 retos diarios y 7 semanales.
- Racha de días anotados.

**Meta adaptativa** (`adaptativo.js`):
- Calcula el gasto real con una recta de mínimos cuadrados sobre los pesos de 28 días.
- Necesita al menos 14 días y 10 días completos.
- Propone cambios de ±50 a ±150 kcal en Hoy y **nunca los aplica sola**. Respeta los pisos.

**Perfil** (`ui/perfil.js`, `ui/datos.js`):
- **Editar datos y recalcular el plan**, con vista previa de la nueva meta.
- **Clave de Gemini.**
- **Respaldo:** guardar (compartir o descargar el JSON) y restaurar (reemplaza todo, con confirmación). La
  clave de la IA se conserva y nunca se exporta.
- **Borrar todos mis datos.**

**Seguridad de datos de respaldos:** las miniaturas solo se muestran si son `data:image/...base64`
válidas (un respaldo editado no puede inyectar HTML).

## 5. Historia por fases (todo commiteado y online hasta la Fase 8)

| Fase | Qué se hizo | Commit |
| --- | --- | --- |
| 0 | Esqueleto de la PWA | e6def78 |
| R1–R3 | Investigación de BitePal, diseño (paleta Esmeralda, Fredoka), marca | a7edd3c |
| 1 | Onboarding y plan | a7edd3c |
| 2 | Registro de comidas | a7edd3c |
| 3 | Agua, peso, actividad, progreso | a7edd3c |
| 5 | Ayuno, puntaje, resultado, racha, retos | a7edd3c |
| 4 | Entrenamiento | a7edd3c |
| 6 | IA con clave propia y código de barras | a7edd3c |
| 7 | Meta adaptativa e ideas para cerrar el día | 570e51a |
| 8 | Ruedas, IMC, editar datos, respaldo, miniaturas, ícono, escena por hora, pruebas e2e | aaee37a |

**Fase 8 — quedó afuera:** modo oscuro, página de aviso legal y la APK.

**Errores corregidos en la Fase 8:** están en `replica/bugs.md`.

**Para revisar:** una vez apareció en la consola
`showModal on element not in Document` en `registrar.js` (registro rápido) después de navegar. No se
reprodujo en las pruebas.

## 6. Reglas vigentes

- **Se mantienen:**
  - pisos de 1200 / 1500 kcal y ritmo máximo del 1 % semanal;
  - edad mínima de 18 años;
  - aviso de que no reemplaza a un médico ni a un nutricionista.
- **Cambió (2026-11-23):** como es de uso personal, el dueño **dejó sin efecto la regla de "sin culpa"
  para el personaje**. Puede verse gordo, sucio o empachado según lo que se anote.
- **Claves y datos privados:** la clave de Gemini nunca va al repo. No escribir contraseñas ni claves por el
  dueño: él las pega en Perfil.
- **Nada de BitePal dentro de `www/`:** ni logos, ni imágenes, ni textos.
- **Marcas reales:** el repo y el link son públicos, así que se evitan escudos de clubes, marcas y caras de
  famosos en las imágenes. Los equipos se representan solo con sus colores.

## 7. Lo que vamos a cambiar (próximo trabajo)

**Rediseño total del aspecto.** Al dueño la app le parece "muy genérica".

1. **El gatito se reemplaza por el personaje nuevo:** un gordo argentino desarreglado, dibujado como
   caricatura sucia con piel amarilla. Cambia con lo que se anota. El detalle está en
   [`CONTEXTO-PERSONAJE.md`](CONTEXTO-PERSONAJE.md).
2. **La escena de Hoy pasa a ser el cuarto del personaje en capas:** cuarto, personaje y objetos. Se mueve
   según tres ejes:
   - **peso** → etapa del cuerpo;
   - **lo de hoy** → pose;
   - **la última semana** → nivel de limpieza de 0 a 100.
3. **Calcular el nivel de limpieza:** días anotados, agua cumplida y actividad de los últimos 7 días. Sube y
   baja de a poco. Hay que definir la fórmula y testearla (función pura, como el resto).
4. **Elegir equipo en Perfil:** River, Boca, Racing, Independiente, San Lorenzo, Selección o al azar. La
   camiseta y la bandera del cuarto se pintan por código (`www/js/personaje.js`).
5. **Estilo de toda la app acorde al personaje:**
   - colores, tarjetas, íconos propios en vez de emojis, tipografía;
   - reemplazar el ícono y el logo del gatito (`www/js/marca.js`, `www/icons/`);
   - repasar los textos que nombran al "gatito" (onboarding, Hoy, Perfil, `gato.js`).
6. **Después:** APK con Capacitor, y modo oscuro si sigue teniendo sentido.

## 8. Estado del repo

Todo commiteado y subido el 2026-11-23, después de la Fase 8: el trabajo inicial del personaje
(`www/js/personaje.js`, `tests/personaje.test.js`, `www/dev/personaje.html`, `docs/personaje/`,
`docs/prototipos/`) y estos dos archivos de contexto. Caché del service worker en `nathorfit-v14`.
Las copias de prueba de `www/dev/pj/` no se suben (están en `.gitignore`).

Tests: 71 unitarios y 39 e2e, todos pasando al cierre de esta conversación.

**Si se trabaja en dos conversaciones a la vez:** la del personaje toca `www/js/personaje.js`,
`docs/personaje/` y las imágenes. La de la app toca el resto de `www/`. Las dos editan `www/sw.js`
(lista de archivos y versión del caché), así que hay que coordinar ese archivo.
