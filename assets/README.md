# Assets (imágenes y vídeos reales)

## Estado actual de las fotos

**5 identidades × 7 expresiones** (neutra y las 6 emociones), generadas con IA, a 600 × 720 px (5:6). Se importan desde `herramientas/entrada/` con `herramientas/importar-caras.ps1`, que alinea cada foto con la neutra de su persona. Las actividades que necesitan más rostros repiten identidades.

Pendiente:
- Actividades 1 y 5: se montan a partir de estas fotos (la «simulada» de la A5 es la neutra con solo la boca de la emoción; la persona 04 no se usa en la A5). Son montajes: que el equipo clínico los valide.
- Persona 04 (encuadre distinto): algunas fotos originales llevan camiseta (queda fuera del recorte) y la de ira se alineó por los ojos; conviene repetirla.
- Más identidades (idealmente 10).
- Revisión clínica de que cada foto muestra la emoción de su nombre.
`?assets=svg` al final de la URL fuerza los rostros SVG (útil para comparar o depurar). Con `useRealAssets: false` en `js/config.js` la app dibuja todo en SVG (ilustraciones sombreadas generadas por código, **no fotografías**) y no necesita ningún archivo de esta carpeta.

Los archivos deben llamarse **exactamente** como en las tablas de abajo.

**Puedes ir sustituyendo poco a poco:** si una foto concreta no existe, esa imagen se reemplaza automáticamente por el rostro SVG equivalente (no queda ninguna imagen rota).

## Imágenes de rostros (Actividades 1, 3, 4, 5, 6, 8, 12)

Un mismo número `NN` (`01`–`12`) identifica a la misma persona en todos los archivos, de modo que `neutro_03.jpg` e `ira_03.jpg` son el mismo actor. Formato recomendado: JPG, proporción 5:6 (p. ej. 500×600 px), fondo uniforme, mismo encuadre e iluminación en todas las expresiones de una persona.

**Cambios sutiles (Actividad 3):** con fotos, el cambio se logra mezclando la foto de la emoción sobre la neutra con una opacidad igual a la intensidad del nivel adaptativo (de 0,7 a 0,2), con fundido suave. Por eso la foto neutra y la de la emoción deben estar perfectamente alineadas.

| Estímulo | Archivos |
|---|---|
| Cara neutra | `neutro_01.jpg` … `neutro_12.jpg` |
| Alegría | `alegria_01.jpg` … `alegria_12.jpg` |
| Tristeza | `tristeza_01.jpg` … `tristeza_12.jpg` |
| Ira | `ira_01.jpg` … `ira_12.jpg` |
| Miedo | `miedo_01.jpg` … `miedo_12.jpg` |
| Sorpresa | `sorpresa_01.jpg` … `sorpresa_12.jpg` |
| Asco | `asco_01.jpg` … `asco_12.jpg` |
| Expresión genuina (Act. 5), una por emoción | `alegria-genuina_NN.jpg`, `tristeza-genuina_NN.jpg`, `ira-genuina_NN.jpg`, `miedo-genuina_NN.jpg`, `sorpresa-genuina_NN.jpg`, `asco-genuina_NN.jpg` |
| Expresión simulada (Act. 5), una por emoción | `alegria-falsa_NN.jpg`, `tristeza-falsa_NN.jpg`, `ira-falsa_NN.jpg`, `miedo-falsa_NN.jpg`, `sorpresa-falsa_NN.jpg`, `asco-falsa_NN.jpg` |

En la Actividad 5, la expresión **genuina** debe mover toda la cara (en alegría, incluido el orbicular de los ojos) y la **simulada** solo la boca; el mismo `NN` en ambas para comparar a la misma persona. Cada ronda usa una persona y una emoción distintas.

**Escape room (Actividad 12):** las salas 1 y 6 muestran rostros *mezclados* (cejas y ojos de una emoción, boca de otra). Eso solo existe en SVG; con fotos necesitarías imágenes compuestas específicas o dejar esas dos salas en modo SVG.

## Vídeos (Actividades 2 y 7) — requieren un pequeño cambio de código

Estos vídeos todavía **no** se cargan automáticamente: hoy son una simulación con rostros SVG. Los nombres previstos están anotados en `data-asset` del reproductor; para usarlos hay que sustituir `.video-sim__screen` por un `<video>` en `createVideoSim` (`js/components.js`, hay un comentario con las instrucciones).

| Actividad | Archivos |
|---|---|
| 2 · Encuentra el cambio | `slowed_01.mp4`, `slowed_02.mp4`, `slowed_03.mp4` |
| 7 · ¿Qué pasará? | `escena_01_ira.mp4`, `escena_02_miedo.mp4`, `escena_03_tristeza.mp4`, `escena_04_asco.mp4`, `escena_05_alegria.mp4` |

## Imagen de contexto (Actividad 8)

`contexto_doblaje_01.jpg` … `contexto_doblaje_04.jpg` (nombres definidos en `DUBBING_SCENES`, `js/data.js`).
Hoy la actividad muestra el rostro del personaje; la imagen de contexto aún no se carga desde esta carpeta.

## Consentimiento y derechos

Antes de publicar fotografías o vídeos de personas en GitHub Pages (que es público), comprueba que cuentas con su consentimiento y con los derechos de uso del banco de estímulos. Los bancos con licencia restringida (p. ej. METT, NimStim, KDEF) normalmente **no** permiten redistribuirlos en una web abierta.
