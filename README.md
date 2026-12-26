# Faro Royale

Battle royale web de estilo caricatura en La Serena, Chile: ciudad recorrible, mapa por sectores, minimapa, zona que se cierra, seis armas, cajas con objetos y rondas de 30: tú contra bots, o una sala de hasta 8 personas con el resto de los cupos en manos de bots.

Se juega en https://dmasterio.github.io/faro-royale/

## Abrirlo

```
cd web && python3 -m http.server 8000
```

Luego abre http://localhost:8000. No abras `index.html` directo, porque carga `mapa.json` con `fetch`.

## Archivos

- `web/index.html`: pantallas y estilos.
- `web/serena.js`: texturas pintadas, paletas y dibujo de casas, edificios, techos de teja y locales.
- `web/lugares.js`: adornos (palmas, faroles, autos, kioscos), Faro Monumental y otros lugares conocidos.
- `web/mundo.js`: arma la ciudad 3D con el mapa y los dos anteriores, con suelo, colisiones y personaje. Cada trozo de 240 m tiene una versión simple y otra con detalle, que se arma al acercarse.
- `web/realista.js`: modo realista. Mismo mapa y reglas, con materiales y cielo fotografiados (`web/real/`), relieve en balcones, ventanas y puertas (`relieve`, `balcon`, `puerta`), mar, sombras, follaje, autos, personas, pasto en 3D y efectos finales (oclusión, resplandor y rayos de sol). Los efectos finales van solo en computador o con calidad Alta.
- `web/real/`: materiales escaneados, hojas, cielo y personas, 6 MB. Se bajan solo al usar el modo realista; si no llegan, el juego usa texturas generadas por código.
- `web/agua.js`: piscinas y lagunas con superficie propia, olas con volumen, gotas, espuma y anillos, en los dos estilos.
- `web/carta.js`: mapa completo, minimapa y brújula.
- `web/combate.js`: armas, objetos y rivales. Los valores de daño, cadencia y dificultad están en las tablas `ARMAS`, `GRADO` y `DIF`, al inicio.
- `web/sala.js`: salas para jugar con amigos (canal en tiempo real, lista de personas, partida y reparto). Al inicio están la dirección y la clave pública de Supabase.
- `web/realtime.min.js`: librería `@supabase/realtime-js` 2.121.0 en un solo archivo. Se baja solo al crear una sala o entrar a una.
- `web/botones.js`: lugar y tamaño de los controles táctiles, y la pantalla para acomodarlos. Se guarda en el teléfono.
- `web/juego.js`: controles, cámara, zona, tablero, sonido y calidad.
- `web/mapa.json`: datos de la ciudad. Se genera; no se edita a mano.
- `datos/importar_osm.py`: convierte OpenStreetMap en `mapa.json`.
- `datos/materiales/preparar.py`: junta, corrige y achica los originales de Poly Haven para `web/real/`.
- `datos/personas/`: `preparar.py` arma las seis personas del modo realista (cuerpo, ropa, pelo, pose e imagen) y `achicar.js` las reduce a dos niveles de detalle en `web/real/gente*`.
- `datos/osm/`: descarga original del 25 de diciembre de 2026.
- `pruebas/`: partida simulada y fotos del 3D, sin navegador.

## Salas

Quien crea la sala comparte un código de 5 letras o el enlace con `?sala=CODIGO`, y decide cuándo parte. Caben 8 personas; los bots completan 30.

- El anfitrión elige los gráficos y todos juegan con los mismos. No se puede partir hasta que todos los tengan cargados.
- Si el canal de alguien no llega al anfitrión, sus posiciones van por el canal común. Si alguien pierde la conexión y vuelve, sigue en la partida.
- Usa solo Broadcast y Presence de Supabase Realtime, en canales públicos: no hay tablas, cuentas ni nada guardado.
- El aparato del anfitrión mueve los bots y la zona, y reparte las posiciones hasta 5 veces por segundo. Con más personas baja el ritmo, para no pasar los 100 mensajes por segundo del plan gratis. Si el anfitrión se va, sigue quien entró después.
- Cada aparato decide su propia vida y sus disparos. Sirve para jugar entre amigos; no evita trampas.
- Las pestañas en segundo plano van más lento: conviene que el anfitrión deje el juego a la vista.
- Para usar otro proyecto de Supabase, cambia `DIR` y `CLAVE` en `web/sala.js` y deja activo el acceso público a Realtime.

## Rehacer los datos

```
python3 -I datos/importar_osm.py datos/osm web/mapa.json
```

Para bajar datos nuevos, pide a `https://api.openstreetmap.org/api/0.6/map?bbox=oeste,sur,este,norte` cajas de a lo más 0,014 por 0,013 grados, de a una, y guárdalas en `datos/osm/`. El área y las reglas de alturas están al inicio y a mitad de `importar_osm.py`.

## Qué es real y qué no

- Reales, de OpenStreetMap: calles y sus nombres, costa, playas, áreas verdes, piscinas, canchas, ubicación de esculturas y árboles, y la planta de los edificios con `"r":1`.
- Alturas: 92 edificios traen pisos en OpenStreetMap. El resto (`"a":1`) se estima.
- Casas con `"r":0`: relleno, solo donde OpenStreetMap marca suelo urbano sin edificios dibujados.
- Faro, avenida Francisco de Aguirre, costanera y restaurantes de playa: dibujados mirando fotos públicas (Wikimedia Commons) y las plantas de OpenStreetMap. No se copió ninguna foto.
- Fachadas y colores de los demás edificios, incluidos los de Puerta del Mar y el mall, y la posición de faroles, autos y quitasoles: inventados, con la paleta de la ciudad.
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

`rondas.js` juega rondas completas con un piloto automático (cantidad, dificultad y semilla). `TRUCO=1` lo devuelve a la zona cuando se pierde, para llegar al final. `punteria.js` mide acierto y daño. `tablero.js` revisa que los controles no se pisen. `faro.js` sube la escalinata del Faro. `salas.js` juega con tres personas simuladas a la vez (sala, caída, cajas, disparos, cambio de anfitrión y final). `canal.js` prueba la conexión con la librería real contra un servidor local; necesita `ws` en la carpeta que indica `MODULOS_WS`. `estilo.js` cambia de caricatura a realista en plena ronda y revisa que no se pierda nada. `ESTILO=realista` corre cualquier prueba en ese modo; `GL2=/ruta/node_modules` con `gl@9.0.0-rc.9` usa WebGL2 en `render.js`. `peso.js salida vista...` cuenta triángulos y dibujos; `LEJOS=620` imita la distancia inicial de un teléfono.

## Licencias

- Datos del mapa (`mapa.json` y `datos/osm/`): © colaboradores de OpenStreetMap, ODbL 1.0. Hay que mantener el crédito visible, y una versión modificada de los datos se comparte con la misma licencia.
- `web/real/`: Poly Haven, CC0. Superficies: asphalt_04, aerial_beach_01, leafy_grass, coast_sand_01, concrete_pavement, clay_roof_tiles_02, plastered_wall, palm_tree_bark, rock_face_03. Hojas: island_tree_01, jacaranda_tree, grass_medium_01, grass_medium_02, fir_tree_01. Cielo: kloofendal_48d_partly_cloudy_puresky.
- Personas (`web/real/gente*`): malla, ropa, zapatos, pelo y pieles de MakeHuman, que su equipo libera como CC0 1.0. La mochila es propia.
- three.js r160 y @supabase/realtime-js 2.121.0: MIT. Lilita One y Nunito: SIL Open Font License.
