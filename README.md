# Vigía Hídrico — Riego del Mapocho

Prototipo de visualización de mediciones y conectividad hídrica entre el evento de origen, los canales de riego, la confluencia con el Maipo y la desembocadura al Pacífico. Requiere Node 20 o superior.

   npm.cmd install
   npm.cmd run dev      # API en :3001, mapa en http://localhost:5173
   npm.cmd test
   npm.cmd run build && npm.cmd start   # producción en :3001

## Netlify

El proyecto incluye `netlify.toml` para publicar el mapa y ejecutar la API Express como función de Netlify. No es necesario conectar GitHub para un despliegue manual:

    npx.cmd netlify-cli login
    npx.cmd netlify-cli deploy --build --prod

Sigue las indicaciones para crear o vincular el sitio. El comando `--prod` publica directamente en producción. Para obtener despliegues automáticos, conecta el repositorio en Netlify con una cuenta que tenga acceso.

La consulta de canales OSM tiene un máximo de 16 segundos por servidor Overpass (hasta tres intentos) para mantenerse dentro del límite de 60 segundos de Netlify. Una consulta lenta puede fallar; la caché de la función es temporal y no se comparte entre instancias.

## Railway

El repositorio incluye `railway.json`: compila `client/dist`, inicia Express con `npm start` y usa `/api/salud` como healthcheck. Railway aporta `PORT` automáticamente; no es necesario configurar una clave de API para los mapas.

Para desplegar desde la CLI:

    railway login
    railway init
    railway up

- `server/datos.js`: tramos y mediciones (editar aquí).
- `server/estado.js`: reglas de color y límites.

La API de datos está en `/api/mapa` y el diagnóstico de servicio en `/api/salud`.
La consulta territorial está en `/api/consulta-territorial?q=NombreComuna`; devuelve una evaluación orientativa de posible implicación, nunca una certificación sanitaria.

Las líneas discontinuas representan una ruta de propagación modelada, no una detección de contaminantes. Los ejes del Mapocho y el Maipo se derivan de las relaciones 7548664 y 7548612 de OpenStreetMap; el resto de trazados y conexiones siguen siendo aproximados y deben reemplazarse por capas oficiales. La vista predeterminada usa imágenes satelitales Esri, con una superposición opcional de límites y nombres, sin requerir API key. Mapa limpio, relieve y mapa estándar quedan como alternativas. La ausencia de una medición no implica que el agua sea segura.

Las geometrías OSM conservan más de 4.000 nodos, con una tolerancia de simplificación aproximada de 0,5 m. Leaflet aplica un suavizado cartográfico mínimo. La escala, etiquetas y puntos de medición aparecen al acercar el mapa.

Los perfiles longitudinales muestran cotas aproximadas obtenidas de Open-Meteo a partir de un modelo digital de terreno, no niveles reales del agua. La capa opcional de sombreado usa Esri World Hillshade. El caudal se mantiene como dato faltante hasta incorporar aforos o estaciones con fuente y fecha verificables.

La capa incluye Estero Yerba Loca, Estero Covarrubias, Quebrada El Manzano y Estero Lampa como esteros de contexto obtenidos de OpenStreetMap. Se muestran en gris discontinuo, sin flechas de flujo inferidas, y no se consideran conectados al evento mientras no exista una relación hidrológica verificable. Sus cotas y caudales quedan sin dato hasta contar con una fuente específica.

Los canales principales San Carlos, Santa Marta, Huidobro, La Florida y Puangue se cargan desde OSM como capa fija de contexto. La Punta, Las Mercedes, Esperanza Alto y Mallarauco conservan su asociación modelada con la red afectada, pero ahora usan geometría OSM en lugar de trazado manual.

El río Blanco se modela como una segunda red independiente desde Codelco División Andina hasta el Aconcagua y su desembocadura. El color rojo representa un incidente con relaves fiscalizado por la SMA, no una excedencia hídrica demostrada; el tramo aguas abajo es una ruta potencial. Fuente: SMA, requerimiento de información e inicio de fiscalización de noviembre de 2026.

La capa opcional **Canales y agricultura regional OSM** consulta bajo demanda el área visible en las regiones Metropolitana y de Valparaíso. Muestra `waterway=canal/ditch` y superficies `farmland/orchard/greenhouse_horticulture` de OpenStreetMap. Requiere zoom 10 o superior y no interpreta una superficie agrícola como regadío verificado ni relaciona un canal con el evento sin una conexión comprobada.
