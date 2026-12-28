# Faro Royale

Battle royale web de estilo caricatura en La Serena, Chile: ciudad recorrible, mapa por sectores, minimapa, zona que se cierra, seis armas, cajas con objetos y 29 rivales que maneja el juego. No hay partidas entre personas: eso necesita un servidor.

Se juega en https://dmasterio.github.io/faro-royale/

## Abrirlo

```
cd web && python3 -m http.server 8000
```

Luego abre http://localhost:8000. No abras `index.html` directo, porque carga `mapa.json` con `fetch`.

## Archivos

- `web/index.html`: pantallas y estilos.
- `web/graficos.js`: luz y materiales del estilo caricatura. Ver Gráficos, más abajo.
- `web/serena.js`: texturas pintadas, paletas y dibujo de casas, edificios, techos de teja y locales.
- `web/lugares.js`: adornos (palmas, faroles, autos, kioscos), Faro Monumental y otros lugares conocidos.
- `web/mundo.js`: arma la ciudad 3D con el mapa y los dos anteriores, con suelo, colisiones y personaje. Cada trozo de 240 m tiene una versión simple y otra con detalle, que se arma al acercarse.
- `web/realista.js`: modo realista. Por ahora está oculto porque pide demasiado al teléfono: se abre agregando `?realista` a la dirección. Mismo mapa y reglas, con materiales y cielo fotografiados (`web/real/`), relieve, mar, sombras, follaje, autos, personas, pasto en 3D y efectos finales (oclusión, resplandor y rayos de sol). Los efectos finales van solo en computador o con calidad Alta.
- `web/real/`: materiales escaneados, hojas, cielo y personas, 6 MB. Se bajan solo al usar el modo realista; si no llegan, el juego usa texturas generadas por código.
- `web/agua.js`: piscinas y lagunas con superficie propia, olas con volumen, gotas, espuma y anillos, en los dos estilos.
- `web/carta.js`: mapa completo, minimapa y brújula.
- `web/combate.js`: armas, objetos y rivales. Los valores de daño, cadencia y dificultad están en las tablas `ARMAS`, `GRADO` y `DIF`, al inicio.
- `web/botones.js`: lugar y tamaño de los controles táctiles, y la pantalla para acomodarlos. Se guarda en el teléfono.
- `web/juego.js`: controles, cámara, zona, tablero, sonido y calidad.
- `web/mapa.json`: datos de la ciudad. Se genera; no se edita a mano.
- `datos/importar_osm.py`: une OpenStreetMap y las plantas de Google Open Buildings en `mapa.json`.
- `datos/plantas_open_buildings.csv.gz`: recorte del sector, de Google Open Buildings v3 (confianza 0,70 o más).
- `datos/materiales/preparar.py`: junta, corrige y achica los originales de Poly Haven para `web/real/`.
- `datos/personas/`: `preparar.py` arma las seis personas del modo realista (cuerpo, ropa, pelo, pose e imagen) y `achicar.js` las reduce a dos niveles de detalle en `web/real/gente*`.
- `datos/osm/`: descarga original del 25 de diciembre de 2026.
- `pruebas/`: partida simulada y fotos del 3D, sin navegador.

## Gráficos

`web/graficos.js` agrega luz sobre los colores pintados, sin imágenes: todo sale del ruido y de los mismos dibujos.

1. Geometría procedural: matas de pasto en 3D cerca de la cámara y rocas talladas por planos y ruido.
2. Ruido procedural: rompe la repetición del suelo, mancha los muros y pasa sombras de nubes.
3. Relieve (normal mapping): se calcula desde cada textura pintada, en `mapa()`.
4. Aspereza (roughness): vidrios, autos y arena mojada pulidos; estuco y arena ásperos.
5. Oclusión: sombra de contacto al pie de edificios, árboles y autos, y otra por pantalla desde el nivel 2. Las armas tienen metal.
6. Emisión: letreros, faroles, semáforos y ventanas. De día apenas; en la camanchaca se encienden.
7. Sombras suaves del sol, y cada persona proyecta la suya.
8. Luz bajo la piel, y hojas que dejan pasar el sol.
9. Reflejo plano en mar, piscinas y arena mojada.
10. Cáusticas en el fondo bajo.
11. Luz de borde: color del sol, de la camanchaca o de una explosión.
12. Bruma baja con haces de luz.
13. Resplandor solo de lo que supera el blanco.
14. Curva ACES en HDR.

Hay cuatro niveles (`Graf.NIV`): 0 liviano, 1 sombras y resplandor, 2 agrega reflejo, oclusión por pantalla y haces, 3 con más resolución. La calidad automática parte en 2 en el teléfono y en 3 en el computador, baja sola si el juego va lento y lo recuerda tres días. Sin WebGL 2 no hay sombras del sol, reflejo de objetos ni terminación: quedan las sombras pintadas. Los colores que brillan o son pulidos están en `Graf.MARCA`.

## Rehacer los datos

```
python3 -I datos/importar_osm.py datos/osm web/mapa.json datos/plantas_open_buildings.csv.gz
```

Para bajar datos nuevos, pide a `https://api.openstreetmap.org/api/0.6/map?bbox=oeste,sur,este,norte` cajas de a lo más 0,014 por 0,013 grados, de a una, y guárdalas en `datos/osm/`. El área y las reglas de alturas están al inicio y a mitad de `importar_osm.py`.

## Qué es real y qué no

- Reales, de OpenStreetMap: calles y sus nombres, costa, playas, áreas verdes, piscinas, canchas, semáforos, paraderos, cruces peatonales, ubicación de esculturas y árboles, y la planta de 574 edificios.
- Plantas detectadas desde satélite, de Google Open Buildings (`"s":1`): cerca de 4.900 casas y edificios que OpenStreetMap no dibuja. Una planta puede faltar, sobrar o venir algo corrida; las que pisaban una calle se achicaron.
- Alturas: 92 edificios traen pisos en OpenStreetMap. Tres de los que rodean al Faro y las torres de La Marina se corrigieron mirando fotos (`FOTO` en `importar_osm.py`). El resto (`"a":1`) se estima.
- Faro, avenida Francisco de Aguirre, costanera, condominios y restaurantes de playa: dibujados mirando fotos públicas (Wikimedia Commons). No se copió ninguna foto, y no se usaron imágenes de Google Maps ni Street View.
- El estilo de cada condominio y casa es un reparto de los que se ven en esas fotos, no el de ese edificio en particular. Autos, quitasoles, postes y faroles: inventados.
- Los sectores usan nombres reales, pero sus límites son propios del juego.

## Pruebas

Necesitan `jsdom`, `gl` y `@napi-rs/canvas` en una carpeta `node_modules`, indicada con `MODULOS`:

```
MODULOS=/ruta/node_modules xvfb-run node pruebas/partida.js /tmp 844 390 tactil
ANCHO=412 ALTO=915 MODULOS=/ruta/node_modules xvfb-run node pruebas/fotos.js /tmp
TACTIL=tactil TRUCO=1 MODULOS=/ruta/node_modules xvfb-run node pruebas/rondas.js /tmp 4 normal 1
MODULOS=/ruta/node_modules xvfb-run node pruebas/punteria.js /tmp
node pruebas/tablero.js
```

`rondas.js` juega rondas completas con un piloto automático (cantidad, dificultad y semilla). `TRUCO=1` lo devuelve a la zona cuando se pierde, para llegar al final. `zoom.js` revisa apuntar de cerca con mouse y con la lupa. `ajustes.js` revisa los ajustes y el disparo automático (con `TACTIL=tactil`). `punteria.js` mide acierto y daño. `tablero.js` revisa que los controles no se pisen. `faro.js` sube la escalinata del Faro. `estilo.js` cambia de caricatura a realista en plena ronda y revisa que no se pierda nada. `ESTILO=realista` corre cualquier prueba en ese modo; `GL2=/ruta/node_modules` con `gl@9.0.0-rc.9` usa WebGL2 en `render.js`. `peso.js salida vista...` cuenta triángulos y dibujos; `LEJOS=620` imita la distancia inicial de un teléfono. `NIVEL=0..3` elige el nivel de gráficos, `MOVIL=1` usa las medidas del teléfono, `CAMANCHACA=1` y `FUEGO=1` muestran esas luces. `GL2` también sirve en las partidas, y `SALTA=12` dibuja uno de cada doce cuadros para que no demoren.

## Licencias

- Datos del mapa (`mapa.json` y `datos/osm/`): © colaboradores de OpenStreetMap, ODbL 1.0. Hay que mantener el crédito visible, y una versión modificada de los datos se comparte con la misma licencia.
- Plantas de edificios (`datos/plantas_open_buildings.csv.gz`): Google Open Buildings v3, CC BY 4.0 u ODbL 1.0, a elección.
- `web/real/`: Poly Haven, CC0. Superficies: asphalt_04, aerial_beach_01, leafy_grass, coast_sand_01, concrete_pavement, clay_roof_tiles_02, plastered_wall, palm_tree_bark, rock_face_03. Hojas: island_tree_01, jacaranda_tree, grass_medium_01, grass_medium_02, fir_tree_01. Cielo: qwantani_noon_puresky.
- Personas (`web/real/gente*`): malla, ropa, zapatos, pelo y pieles de MakeHuman, que su equipo libera como CC0 1.0. La mochila es propia.
- three.js r160: MIT. Lilita One y Nunito: SIL Open Font License.
