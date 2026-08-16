# Informe de features — Vikiniciativa

**Archivo analizado:** `Vikiniciativa.Html` (780 líneas, HTML+CSS+JS en un solo fichero, sin dependencias)
**Contexto de uso:** **teléfono móvil**, en mesa, durante la partida.
**Fecha:** 2026-08-16 · *(revisión 3 — refleja el estado ya implementado, no una propuesta)*

---

## 0. Qué cambió desde la revisión anterior

Las dos revisiones previas de este informe eran, en parte, propuestas. Esta ya no: describe una herramienta construida, probada con un arnés automatizado (jsdom simulando toques y eventos) y ajustada dos veces por decisión explícita tuya. Para que quede constancia de *por qué* el archivo tiene la forma que tiene:

1. **Se implementaron casi enteras las Fases 1 y 2** de la hoja de ruta anterior: layout móvil, `localStorage`, persistencia entre recargas, deshacer con toast, identidad por `id` + delegación de eventos, render quirúrgico, ronda + turno activo, multiplicador de enemigos.
2. **Se recortó el alcance a propósito**, por petición tuya directa:
   - Se eliminó **HP/máx** por completo. No queda ni el dato ni la UI.
   - Se eliminó el **toggle ascendente/descendente**. El orden es siempre de menor a mayor, sin excepción ni preferencia que guardar.
   - Se eliminó **"Aliado"** como categoría. Solo quedan dos bandos: **PJ** y **M** (Monstruo).
   - El bando ya no se elige en un `<select>` por fila: **se decide al escribir el nombre**, con un selector de dos botones que recuerda la última elección para altas seguidas del mismo tipo.
3. **Se sustituyó el panel plegable (`<details>`) por dos espacios independientes** — "Combatientes" y "Orden de turno" — con una barra de pestañas fija abajo, para poder pasar de uno a otro en cualquier momento sin perder lo que tenías escrito. Esto sustituye directamente a la propuesta anterior de "plegar el setup", que resultaba insuficiente en la práctica.

El resultado es una app más pequeña que la que proponía la revisión 2, no más grande. Vale la pena decirlo explícitamente porque el patrón de esta conversación ha sido recortar, no añadir — lo reflejo en la recomendación final (§5).

---

## 1. Qué hace hoy

### Dos espacios, navegación libre

Una barra fija abajo con dos pestañas — **Combatientes** y **Orden de turno** — controla qué se ve. Cambiar de una a otra es instantáneo y no depende de haber hecho nada antes: se puede ir y volver todas las veces que haga falta durante un combate. El estado (nombres, iniciativas, turno activo, ronda) es el mismo objeto en memoria en ambos casos, así que un cambio hecho en una vista se refleja en la otra en cuanto se entra en ella.

- **Combatientes**: alta de personajes/monstruos y edición de sus iniciativas.
- **Orden de turno**: la lista ya ordenada, el contador de ronda, y el control de turno activo.

La pestaña "Combatientes" lleva un contador (`Combatientes (N)`) para saber cuántos hay sin cambiar de vista.

### Vista "Combatientes"

- Campo de nombre + botón "Añadir", en un `<form>` con `enterkeyhint="done"` para que el teclado móvil ofrezca la tecla de acción correcta, y `autocapitalize`/`autocorrect` ajustados para no pelear con nombres inventados.
- Selector de dos botones **PJ / M**, justo debajo del nombre, que decide el bando de la entrada a crear. Se queda en la última posición elegida (si acabas de meter un PJ, el siguiente alta también empieza en PJ).
- Campo `×N` para el multiplicador de enemigos: `Goblin` + `4` crea `Goblin 1`…`Goblin 4`, todos con el mismo bando. Tope de 20 por sensatez.
- Cada entrada muestra: una etiqueta pequeña de bando (**PJ** verde o **M** roja, que también pinta el borde izquierdo de la fila y **se puede tocar para corregir** si te equivocaste al añadir, sin borrar y rehacer), el nombre, el campo de iniciativa, y un botón `✕` de borrar con objetivo táctil de 44×44px.
- Borrar muestra un *toast* "Nombre eliminado" con botón "Deshacer" durante 5 segundos.

### Vista "Orden de turno"

- `Ronda N` + botón "Nueva ronda" (limpia todas las iniciativas, conserva nombres y bandos, incrementa la ronda).
- `◀ Anterior` / `Siguiente ▶`: solo aparecen cuando hay al menos una entrada con iniciativa asignada. Al pasar del último turno de la ronda, se dispara automáticamente una ronda nueva.
- Tocar cualquier fila de la lista la marca directamente como turno activo (útil para corregir o saltar manualmente sin pasar turno por turno).
- Si todavía no hay ninguna iniciativa asignada, se ve un aviso ("Asigna iniciativas...") en vez de una lista vacía sin explicación.
- El orden es siempre **de menor a mayor iniciativa**, fijo, sin control para cambiarlo.

### Persistencia, migración y comportamiento en segundo plano

- Todo el estado (`characters`, `round`, `activeId`) se guarda en `localStorage` en cada cambio, y también al pasar la pestaña a segundo plano (`visibilitychange`), que es el momento en que el sistema operativo puede matar la pestaña sin avisar.
- Si el teléfono ya tenía datos guardados de una versión anterior de este archivo (con HP, con "Aliado", con la preferencia de orden), se cargan **sin romperse**: el HP se descarta en silencio, y cualquier bando que no sea exactamente `pj` se convierte en `M`. Verificado con un test que simula ese escenario exacto.
- `Wake Lock`: pide a la pantalla que no se apague mientras la pestaña está visible, y vuelve a pedirlo si el teléfono la bloqueó y la desbloqueas. Sin efecto (silencioso) si el navegador no lo soporta o si el archivo se abre por `file://` sin contexto seguro.

### Detalles de mobile-first que siguen en pie

- `font-size` ≥ 16px en todos los inputs (evita el zoom automático de iOS al enfocar un campo).
- Objetivos táctiles ≥ 44px en las acciones destructivas o frecuentes (`✕`, pestañas, Siguiente/Anterior).
- `touch-action: manipulation` en botones, `:active` en vez de depender de `:hover`.
- `viewport-fit=cover` + `env(safe-area-inset-bottom)` para que la barra de pestañas y el toast no queden bajo la barra de gestos del teléfono.
- Nombres escapados (`escapeHtml`) antes de insertarse en el DOM: un nombre con `<` o `"` (fácil con autocorrección) no rompe el render.

---

## 2. Deuda técnica restante

Nada bloqueante; queda anotado para si el archivo vuelve a crecer:

1. **Iniciativa como string.** Se guarda el string tal cual del `<input type="number">` y se ordena por coerción numérica (`Number(a.initiative) - Number(b.initiative)`). Funciona hoy porque el propio input filtra caracteres no numéricos; dejaría de ser trivialmente cierto si en el futuro se rellenara desde algo como un lanzador de dados.
2. **Re-render completo en tres puntos**: añadir, borrar y "Nueva ronda" reconstruyen `#entries` entero. Es aceptable porque son acciones puntuales (no se disparan por cada tecla), a diferencia de editar una iniciativa o tocar la etiqueta de bando, que sí actualizan solo el nodo afectado.
3. **"Instalable en pantalla de inicio" solo a medias.** Hay metaetiquetas `apple-mobile-web-app-*` (dan una experiencia razonable en iOS al usar "Añadir a pantalla de inicio"), pero no hay un `<link rel="manifest">`, así que en Android no aparecerá el diálogo de instalación nativo. Si esto importa, es una adición pequeña y autocontenida (un manifest embebido como `data:` URI, sin service worker).
4. **No probado en un dispositivo real.** Todo lo anterior está verificado con un arnés jsdom que simula eventos de toque, cambio y envío de formulario — no con Safari o Chrome en un teléfono de verdad. jsdom no reproduce fielmente cosas como el comportamiento exacto del teclado virtual, el `Wake Lock` real, o cómo se ve la barra de pestañas con las áreas seguras de un notch. Antes de darlo por cerrado del todo, vale la pena una pasada manual en el móvil.

---

## 3. Qué queda fuera (y no lo añadiría sin que lo pidas)

El patrón de esta conversación ha sido simplificar en cada vuelta: se propuso HP, orden configurable y tres bandos; se pidió quitarlo todo. Con eso en mente, esto es lo que quedaría "disponible" de informes anteriores, con una recomendación explícita de no tocarlo por ahora:

| Feature | Por qué no lo añadiría ya | Si algún día hace falta |
|---|---|---|
| Estados/condiciones (aturdido, sangrando…) | Es la extensión natural del HP que acabas de quitar — mismo tipo de complejidad que ya rechazaste | Etiquetas pulsables por fila, como estaba planteado en la revisión 2 |
| Reordenar a mano (arrastrar) | Ahora mismo tocar una fila en "Orden de turno" ya cubre el caso de "saltar" o "corregir" manualmente sin arrastre | Pointer Events (no Drag & Drop HTML5, que no funciona en táctil) |
| Dados integrados | Añade una superficie de UI nueva (fórmula, botón por fila) a un flujo que hoy es "escribe el número y ya" | Un botón "Tirar todo" global es lo mínimo razonable si se pide |
| Plantillas de encuentro / export | Compartir archivos sueltos en móvil es incómodo; hoy no hay forma de perder una campaña salvo borrar `localStorage` a mano | Copiar/pegar JSON al portapapeles, no descarga de fichero |
| Manifest completo (instalación real en Android) | Es la única pieza de la lista que es puramente técnica, no una feature nueva — bajo riesgo si se pide | `<link rel="manifest">` con `data:` URI embebido |
| Desempate explícito, temporizador de turno | Nadie los ha pedido; el `sort` ya es estable (orden de inserción en empates) | — |

---

## 4. Recomendación

El archivo está en un punto razonable para usarse en mesa tal cual. Antes de seguir añadiendo cosas, probarlo en un teléfono real un par de sesiones y ver qué fricción aparece de verdad — es más barato descubrir ahí que falta algo que seguir adivinando desde este informe.
