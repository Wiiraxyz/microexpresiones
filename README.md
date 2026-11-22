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

## Puntuación (máximo global: 57)

| Actividad | Máx. | Criterio |
|---|---|---|
| 1 Rompecabezas | 6 | Emoción resuelta a la primera y sin pista |
| 2 Encuentra el cambio | 3 | Pulsación dentro de la ventana válida |
| 3 Infiltrado | 5 | Cara correcta (cambio sutil, intensidad decreciente) |
| 4 Infiltrado 2.0 | 6 | 1 punto por emoción correcta (2 por ronda) |
| 5 ¿Me estás mintiendo? | 6 | Expresión genuina elegida (una ronda por emoción, cada una con una persona distinta) |
| 6 Similitudes | 12 | Emoción correcta en < 3 s (5 tipos de confusión, 6 emociones) |
| 7 ¿Qué pasará? | 5 | Conducta más probable |
| 8 Actor de doblaje | 8 | Autoevaluación: «Fui acertado» +2, «Me desvié» +1 (valores en `config.js`) |
| 12 Escape room | 6 | Cerradura abierta a la primera y sin pista (6 salas) |

## Ajustar dificultad

Todo está en `js/config.js`: duración y fundido de los cambios (`timing.subtle` para la Actividad 3, `timing.infiltrated` para la 4), intensidad de la expresión en cada ronda de la 3, tiempos del escape room y puntos de la autoevaluación.

## Rostros: placeholders y estímulos reales

Los rostros por defecto son **ilustraciones digitales sombreadas** generadas por código (no fotografías). Para estímulos fotorrealistas, ver [`assets/README.md`](assets/README.md) y `useRealAssets` en `js/config.js`.
