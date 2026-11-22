# Decodificación de microexpresiones · Entrenamiento en empatía cognitiva

Programa de 4 semanas y 9 actividades para entrenar la detección e interpretación de microexpresiones faciales en jóvenes universitarios (18-25 años). Enfoque estrictamente de **empatía cognitiva**: comprender y anticipar el estado emocional ajeno sin contagiarse de él. Referencias metodológicas: METT (P. Ekman) y FACS.

Es una SPA 100 % estática (HTML + Tailwind por CDN + JavaScript ES modules): no hay backend, no se guarda ni se envía ningún dato.

## Estructura

```
index.html          Marco de la app: cabecera fija, pestañas Semana 1-4, puntos de montaje
css/style.css       Tokens y componentes neumorfistas (sombras dobles, estados inset)
js/app.js           Punto de entrada: navegación, marcador global, cabecera compacta en móvil
js/config.js        Tiempos, puntos y conmutador de assets reales (ajustable por el equipo clínico)
js/data.js          Contenido: emociones, piezas, escenas, historias y respuestas de referencia
js/state.js         Estado de puntuación (sin DOM)
js/adaptive.js      Escalera adaptativa 2-abajo/1-arriba (sin DOM)
js/shell.js         Estructura común de actividad: rondas, feedback, timers cancelables
js/components.js    Vídeo simulado, rejilla de rostros (con fundido), chips de emoción, barra regresiva, modal
js/faces.js         Motor de rostros SVG semirrealistas (paramétrico) y punto único `stimulus()`
js/dragdrop.js      Drag & drop con Pointer Events (ratón, táctil, teclado)
js/activities/      a1 … a8 y a12 (escape room), una por archivo
assets/             Imágenes/vídeos reales (ver assets/README.md con los nombres exactos)
```

## Ejecutar en local

Los ES modules no se cargan desde `file://`; hace falta un servidor estático:

- VS Code: extensión *Live Server* → «Go Live», o
- Python: `python -m http.server 8080` y abrir <http://localhost:8080>.

## Despliegue

GitHub Pages sirve la rama `main` (Settings → Pages → *Deploy from a branch* → `main` / `(root)`). Cada `git push` a `main` redespliega la web en uno o dos minutos.

## Puntuación (máximo global: 64)

| Actividad | Máx. | Criterio |
|---|---|---|
| 1 Rompecabezas | 6 | Emoción resuelta a la primera y sin pista |
| 2 Encuentra el cambio | 3 | Pulsación dentro de la ventana válida |
| 3 Infiltrado | 8 | Cara correcta (cambio sutil y **adaptativo**) |
| 4 Infiltrado 2.0 | 10 | 1 punto por emoción correcta (2 por ronda, 5 rondas; **adaptativo**) |
| 5 ¿Me estás mintiendo? | 6 | Expresión genuina elegida (una ronda por emoción, cada una con una persona distinta) |
| 6 Similitudes | 12 | Emoción correcta en < 3 s (5 tipos de confusión, 6 emociones) |
| 7 ¿Qué pasará? | 5 | Conducta más probable |
| 8 Actor de doblaje | 8 | Autoevaluación: «Fui acertado» +2, «Me desvié» +1 (valores en `config.js`) |
| 12 Escape room | 6 | Cerradura abierta a la primera y sin pista (6 salas) |

## Dificultad adaptativa (Actividades 3 y 4)

Escalera **2 abajo / 1 arriba** (`js/adaptive.js`): dos aciertos seguidos suben un nivel (cambio más tenue y más breve) y un fallo lo baja. Cada nivel combina intensidad de la expresión y tiempo visible, entre un extremo fácil y otro difícil (`CONFIG.adaptive` en `js/config.js`). En la A4 un acierto es identificar **las dos** emociones. La interfaz muestra el nivel actual y el resumen final indica el nivel más difícil superado y la intensidad mínima detectada. El nivel se conserva entre repeticiones, pero solo en memoria: no se guarda nada entre visitas.

## Ajustar dificultad

Todo está en `js/config.js`: niveles, rondas y extremos fácil/difícil de las Actividades 3 y 4 (`adaptive`), fundido y esperas (`timing.subtle`, `timing.infiltrated`), tiempos del escape room y puntos de la autoevaluación.

## Rostros: placeholders y estímulos reales

Hay **fotos** (10 identidades × 5 emociones: alegría, tristeza, ira, asco, miedo) que se usan donde la serie está completa; el resto cae a **ilustraciones SVG** muy detalladas generadas por código. Faltan las fotos de neutra y sorpresa (y los pares genuina/simulada): ver [`assets/README.md`](assets/README.md) y `photos` en `js/config.js`. `?assets=svg` fuerza el SVG.
