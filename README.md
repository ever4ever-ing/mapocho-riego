# Vigía Hídrico — Riego del Mapocho

Prototipo de visualización de mediciones y conectividad hídrica entre el evento de origen, los canales de riego, la confluencia con el Maipo y la desembocadura al Pacífico. Requiere Node.js 20 a 22; se recomienda la versión 22.

## Desarrollo local

En Windows:

```powershell
npm.cmd install
npm.cmd run dev
```

El mapa está disponible en `http://localhost:5173` y la API en `http://localhost:3001`. Para ejecutar las pruebas y servir la compilación de producción:

```powershell
npm.cmd test
npm.cmd run build
npm.cmd start
```

## Despliegue en Netlify

El proyecto incluye `netlify.toml`: compila el mapa en `client/dist` y ejecuta la API Express como función de Netlify.

1. En Netlify, selecciona **Add new project → Import an existing project → GitHub**.
2. Autoriza el acceso y selecciona `ever4ever-ing/mapocho-riego`.
3. Comprueba que la rama elegida incluya `netlify.toml` y la carpeta `netlify/functions`, y selecciona **Deploy**.
4. Una vez publicado, visita `https://TU-SITIO.netlify.app/api/salud` y comprueba que la respuesta incluya `"estado":"ok"`.

Los cambios enviados a la rama conectada activarán nuevos despliegues. También es posible desplegar manualmente:

```powershell
npx.cmd netlify-cli login
npx.cmd netlify-cli deploy --build --prod
```

Sigue las indicaciones para crear o vincular el sitio. `--prod` publica directamente en producción.

La consulta de canales OSM tiene un máximo de 16 segundos por servidor Overpass (hasta tres intentos) para mantenerse dentro del límite de 60 segundos de Netlify. Una consulta lenta puede fallar; la caché de la función es temporal y no se comparte entre instancias.

La página `/aporte` muestra los datos para realizar un aporte voluntario por transferencia.

La página `/noticias` consulta Google Noticias sobre el Mapocho y la contaminación. Prioriza BioBioChile y Cooperativa, y actualiza los resultados cada 15 minutos mientras está abierta; al abrirla también solicita la información vigente. El feed depende de Google Noticias y la selección no verifica las afirmaciones de los medios.

## Datos y API

- `server/datos.js`: tramos y mediciones (editar aquí).
- `server/estado.js`: reglas de color y límites.

La API de datos está en `/api/mapa` y el diagnóstico de servicio en `/api/salud`.
La API de noticias está en `/api/noticias`; la consulta se almacena hasta 15 minutos en la instancia y en la CDN.
La consulta territorial está en `/api/consulta-territorial?q=NombreComuna`; devuelve una evaluación orientativa de posible implicación, nunca una certificación sanitaria.

Las líneas discontinuas representan una ruta de propagación modelada, no una detección de contaminantes. Los ejes del Mapocho y el Maipo se derivan de las relaciones 7548664 y 7548612 de OpenStreetMap; el resto de trazados y conexiones siguen siendo aproximados y deben reemplazarse por capas oficiales. El fondo utiliza el mapa limpio de OpenStreetMap, sin requerir API key. La ausencia de una medición no implica que el agua sea segura.

Las geometrías OSM conservan más de 4.000 nodos, con una tolerancia de simplificación aproximada de 0,5 m. Leaflet aplica un suavizado cartográfico mínimo. La escala, etiquetas y puntos de medición aparecen al acercar el mapa.

Los perfiles longitudinales muestran cotas aproximadas obtenidas de Open-Meteo a partir de un modelo digital de terreno, no niveles reales del agua. El caudal se mantiene como dato faltante hasta incorporar aforos o estaciones con fuente y fecha verificables.

La capa incluye Estero Yerba Loca, Estero Covarrubias, Quebrada El Manzano y Estero Lampa como esteros de contexto obtenidos de OpenStreetMap. Se muestran en gris discontinuo, sin flechas de flujo inferidas, y no se consideran conectados al evento mientras no exista una relación hidrológica verificable. Sus cotas y caudales quedan sin dato hasta contar con una fuente específica.

Los canales principales San Carlos, Santa Marta, Huidobro, La Florida y Puangue se cargan desde OSM como capa fija de contexto. La Punta, Las Mercedes, Esperanza Alto y Mallarauco conservan su asociación modelada con la red afectada, pero ahora usan geometría OSM en lugar de trazado manual.

La capa opcional **Canales y agricultura regional OSM** consulta bajo demanda el área visible en las regiones Metropolitana y de Valparaíso. Muestra `waterway=canal/ditch` y superficies `farmland/orchard/greenhouse_horticulture` de OpenStreetMap. Requiere zoom 10 o superior y no interpreta una superficie agrícola como regadío verificado ni relaciona un canal con el evento sin una conexión comprobada.

Las subcuencas Mapocho Alto y Mapocho Bajo corresponden a los códigos BNA 0572 y 0573 de la [capa Cuencas de Chile de la Dirección General de Aguas](https://www.arcgis.com/home/item.html?id=bfa1bb1135ef40478563232431cad838). La copia local se exportó desde la capa Subcuencas (índice 1) en WGS 84, con cinco decimales y sin simplificación adicional. Sus polígonos representan drenaje natural. Las áreas servidas por los canales requieren datos de reparto de agua.
