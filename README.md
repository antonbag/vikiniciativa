# Vikiniciativa

Gestor de iniciativa para partidas de Gloomhaven, pensado para usarse desde el móvil en mesa.

## Estructura

```
index.html      punto de entrada
css/style.css   estilos
js/app.js       lógica de la aplicación
iconos/         iconos SVG de las clases de Gloomhaven
```

Sin dependencias de build: es HTML/CSS/JS estático (más Font Awesome vía CDN).

## Desarrollo local

```
python3 -m http.server 8000
```

y abre `http://localhost:8000/`.

## Publicación (GitHub Pages)

En **Settings → Pages** del repositorio, selecciona *Deploy from a branch*, rama `main` y carpeta `/ (root)`.
