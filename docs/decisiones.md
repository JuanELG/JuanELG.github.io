# Decisiones del portafolio

Qué se decidió, qué otras opciones había y por qué.

El sitio se construyó con ayuda de IA (Claude Code): escribió el código y las pruebas a partir de un brief. Juan Leal eligió la dirección de diseño y aprueba el diseño, los textos y la publicación.

## 1. HTML, CSS y JavaScript sin framework

- **Opciones:** React o Astro; una plantilla; archivos estáticos escritos a mano.
- **Elegido:** archivos estáticos.
- **Por qué:** es una sola página con cuatro juegos. Un framework agregaría instalación, compilación y actualizaciones sin resolver ningún problema real. Así, lo que está en el repositorio es exactamente lo que recibe el navegador.
- **Cuándo cambiaría:** si cada juego tuviera su propia página de caso de estudio, Astro evitaría repetir la plantilla.

## 2. Selector de personaje como primera pantalla

- **Opciones:** selector de personaje, mapa de fantasía o nivel jugable.
- **Elegido:** selector.
- **Por qué:** quien contrata ve el arte, el rol y el aporte en segundos, sin tener que jugar ni explorar.
- El botón "See my games" del borrador se quitó: los juegos ya están en esa misma pantalla.

## 3. Cómo funciona el selector

1. Los cuatro juegos están escritos en `index.html`. El JavaScript no crea contenido, solo decide cuál se ve. Si falla o está desactivado, los juegos aparecen uno debajo de otro.
2. Al elegir un juego, `selector.js` escribe su nombre en `<html data-game="...">`.
3. El CSS tiene dos colores por juego (`--field` y `--strip`) asociados a ese atributo. Cambiar un solo atributo recolorea la cabecera, la tira, el contacto y el pie.
4. La dirección cambia a `#zomvilles`, por ejemplo. Ese link abre el sitio con ese juego elegido, útil para enviar a cada cliente el juego que le interesa.

La idea se parece a Unity: el HTML son los datos, el CSS es la vista y el atributo es el estado único que la vista observa.

**Para agregar un juego:** una línea de colores en `css/site.css`, un botón y un `article` en `index.html`, y sus textos en `i18n/es.json`.

### Animaciones y sensación de juego

Todo lo decorativo está en `js/feel.js`. Si ese archivo falla, el sitio funciona igual.

- **Cambio de juego:** el color nuevo se abre como un círculo desde la miniatura elegida. Lo hace el navegador con View Transitions: toma una foto de la página antes y después, y el CSS anima el paso de una a otra. En navegadores sin esa función, el fondo cambia con un fundido.
- **Arte:** se inclina hacia el puntero. El valor se acerca al objetivo un poco en cada cuadro, multiplicado por el tiempo transcurrido, igual que un suavizado con `Time.deltaTime` en Unity. Así se siente igual a 60 o a 144 Hz.
- **Partículas:** un `canvas` con un máximo de 34, con forma y color propios de cada juego. El puntero las empuja. Se reutilizan al salir de la pantalla en lugar de crear nuevas, como un object pool, y el ciclo se detiene cuando esa sección no está a la vista.
- **Puntero propio:** es una imagen de cursor del CSS, no un elemento que persigue al ratón, para que no tenga retraso. Si el navegador no la admite, usa el normal.
- **En móvil:** se cambia de juego deslizando el arte.
- **Alternativa descartada:** una librería de animación como GSAP. Lo que se necesitaba cabe en un archivo corto.

### Inglés y español

- **Opciones:** cambiar los textos con JavaScript en una sola página; mantener dos páginas a mano; generar la segunda página.
- **Elegido:** generar `es/index.html` a partir de `index.html` y las traducciones de `i18n/es.json`, con `node tools/build-es.js`.
- **Por qué:** cada idioma tiene su propia dirección (`/` y `/es/`), así que Google la encuentra y LinkedIn muestra el título en el idioma del link que se comparte. Funciona sin JavaScript y el diseño se edita una sola vez.
- El programa se detiene si falta una traducción, y una prueba falla si alguien cambia un texto y olvida generar la página.
- El sitio abre en inglés, porque es el idioma de la mayoría de los reclutadores. No se redirige según el navegador: quien recibe un link ve lo que se le envió.
- Al cambiar de idioma se conserva el juego elegido.

## 4. Accesibilidad

- El selector sigue el patrón de pestañas de la W3C: Tab entra una vez, las flechas cambian de juego, Inicio y Fin van a los extremos.
- Con "reducir movimiento" activado en el sistema no hay animaciones, partículas ni inclinación.
- En móvil los nombres de la tira se ocultan a la vista, pero los lectores de pantalla los leen.

## 5. Imágenes

- Los originales eran pequeños (de 239 a 518 px de ancho) y se veían borrosos. Se ampliaron con Real-ESRGAN, una herramienta gratuita de IA que aumenta la resolución. Puede inventar detalles mínimos, así que conviene cambiarlas si aparecen los originales de los estudios.
- **Sin recortes que cambien.** Antes el arte llenaba su espacio y se cortaba distinto en cada ventana (`object-fit: cover`). Ahora cada juego declara su proporción (`--ratio`) y la imagen toma el mayor tamaño que cabe entera, con unidades de contenedor (`cqw` y `cqh`). Zomvilles y Helix Tower 3D parten de afiches verticales; se eligió a mano un encuadre cuadrado, que siempre es el mismo.
- Hay dos tamaños de cada una en WebP y el navegador descarga el que necesita (`srcset`).
- Al abrir se pide solo el arte del primer juego; los demás se descargan después, para que el cambio sea inmediato.
- Todas declaran ancho y alto, así la página no salta al cargar.

## 6. Tipografías dentro del repositorio

- **Opciones:** pedirlas a Google Fonts o servirlas desde el sitio.
- **Elegido:** servirlas desde el sitio. Evita conexiones a otro servidor y no comparte datos del visitante. Unbounded y Figtree tienen licencia libre (OFL), incluida en `fonts/`.

## 7. Publicación en GitHub Pages

- Es gratis y se publica sola desde la rama principal. Por eso el trabajo se hace en otra rama: unirla a la principal equivale a publicar.
- `.nojekyll` le indica a GitHub que sirva los archivos tal como están.
- `404.html` usa rutas que empiezan por `/`, porque GitHub lo muestra en direcciones de cualquier profundidad.
- **Para deshacer una publicación:** revertir el commit en la rama principal.

### Ramas

- `main`: lo publicado. `develop`: lo aprobado que aún no se publica. Cada mejora tiene su rama y su PR hacia `develop`, y publicar es un PR de `develop` a `main`.

## 8. Pruebas

`tests/site.test.js` abre el sitio en un navegador real y comprueba: sin scroll horizontal en 360, 768 y 1280 px, teclado, links compartibles, movimiento reducido, arte sin deformar, deslizar en móvil, lectura sin JavaScript, peso de la primera pantalla en móvil (menos de 250 KB) y página 404.

## 9. Sin analíticas por ahora

No se mide nada, así que no hace falta aviso de cookies. Si más adelante interesa saber qué juego abre la gente, los eventos útiles serían la elección de juego y el clic en cada link.
