# Cómo generar las caras en estilo retrato de estudio

Usa un generador de imágenes que permita **editar una imagen conservando a la persona** (la misma herramienta de tu hoja anterior sirve si lo permite). Comprueba que sus condiciones permiten publicar las imágenes en una web.

**Genera imágenes sueltas, nunca una hoja con muchas caras:** la hoja anterior dejó cada cara en 100 × 75 px.

## Paso 1 · Una cara neutra por persona (10 imágenes)

Prompt base (cambia solo la parte entre corchetes):

```
Photorealistic studio portrait of [PERSONA], head and top of shoulders, facing the camera straight,
eyes looking into the lens, completely neutral relaxed face, mouth closed. Soft directional studio
light, plain dark grey seamless background, natural skin texture with pores, 85mm lens, sharp focus.
No glasses, no hands, no hair covering eyebrows or eyes, no text, no watermark. Vertical 5:6.
```

| NN | [PERSONA] |
|---|---|
| 01 | a 20-year-old woman, straight dark brown hair tied back, light skin |
| 02 | a 23-year-old man, short curly black hair, short beard, dark skin |
| 03 | a 22-year-old woman, long blonde hair tucked behind the ears, fair skin |
| 04 | a 24-year-old man, short black hair, thin moustache, medium brown skin |
| 05 | a 19-year-old woman, curly dark hair tied back, brown skin |
| 06 | a 25-year-old man, short brown hair, stubble, olive skin |
| 07 | a 21-year-old woman, black straight hair tied back, East Asian |
| 08 | a 22-year-old man, short light brown hair, clean shaven, fair skin |
| 09 | a 45-year-old woman, shoulder-length brown hair tucked back, light olive skin |
| 10 | a 65-year-old man, short grey hair, short white beard, light skin |

## Paso 2 · Las emociones, editando SIEMPRE la neutra de esa persona

Sube la neutra y pide (una imagen por petición):

```
Edit this photo. Keep exactly the same person, head position, framing, lighting, background and
clothes. Change ONLY the facial expression to: [EXPRESIÓN]
```

| Archivo | [EXPRESIÓN] |
|---|---|
| `alegria_NN` | genuine happiness: cheeks raised, crow's feet, eyes narrowed, lip corners pulled up (AU6+12) |
| `tristeza_NN` | sadness: inner eyebrows raised and drawn together, drooping upper lids, lip corners down (AU1+4+15) |
| `ira_NN` | anger: eyebrows lowered and drawn together, tense glaring eyelids, lips pressed tight (AU4+5+7+23) |
| `miedo_NN` | fear: eyebrows raised and drawn together, upper lids raised showing white, lips stretched sideways (AU1+2+4+5+20) |
| `sorpresa_NN` | surprise: eyebrows raised high and curved, eyes wide open, jaw dropped, mouth round (AU1+2+5+26) |
| `asco_NN` | disgust: wrinkled nose, raised upper lip, lowered brows (AU9+10) |

## Paso 3 (opcional, Actividad 5) · Expresiones simuladas

Mismo método, añadiendo: `Only the mouth makes the expression; eyebrows and eyes stay exactly neutral.`
Nombra los archivos `alegria-falsa_NN`, `tristeza-falsa_NN`, etc. La versión «genuina» la crea el script copiando la emoción normal.

## Revisión antes de usarlas

Que el equipo clínico compruebe que cada imagen muestra de verdad la emoción de su nombre (los generadores confunden a menudo miedo con sorpresa, y asco con ira).

## Importar

1. Guarda las imágenes (PNG o JPG) en `herramientas/entrada/` con esos nombres, p. ej. `neutro_01.png`, `ira_01.png`.
2. En una terminal, desde la carpeta del proyecto:

   ```powershell
   powershell -ExecutionPolicy Bypass -File herramientas\importar-caras.ps1
   ```

3. El script las recorta a 5:6, las guarda en `assets/` y te muestra el bloque `photos` que hay que pegar en `js/config.js`.
