import { AvisoFuenteAgua, CatalogoOrigen, CultivosVerificados, FormularioOrigen, InstagramEmpresa, MapaComunaCultivo } from './origen-hortalizas.jsx';
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { latLngBounds } from 'leaflet';
import { CircleMarker, GeoJSON, LayerGroup, LayersControl, MapContainer, Pane, Polyline, Popup, ScaleControl, TileLayer, Tooltip, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import './estilos.css';
import { NavegacionVisor, NoticiasMapocho } from './noticias.jsx';
import { MuroDenuncias } from './denuncias.jsx';
import cuencaMaipoGeoJSON from './cuenca-maipo.geojson?raw';
import rioMapochoGeoJSON from './rio-mapocho.geojson?raw';
import subcuencasMapocho from './subcuencas-mapocho.json';
import { GEOMETRIA_OSM } from '../../server/geometria-osm.js';
import bocatomasMapocho from './bocatomas-mapocho.json';
import { evaluar, evaluarTerritorio, normalizarLugar } from '../../server/estado.js';
import { regionesChile } from '../../compartido/territorio-chile.js';

const COMUNAS = new Map(regionesChile.flatMap(({ comunas }) => comunas).map(nombre => [normalizarLugar(nombre), nombre]));

// Las lecturas guardadas se repiten en el monitoreo externo: se conserva una sola fila.
function unirMediciones(...listas) {
  const unicas = new Map();
  for (const m of listas.flat()) unicas.set([m.tramo, m.fecha, m.matriz, m.metal, m.valor].join('|'), m);
  return [...unicas.values()].sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
}

async function pedirMediciones(ruta) {
  try {
    const respuesta = await fetch(ruta);
    const datos = await respuesta.json();
    return respuesta.ok && Array.isArray(datos) ? datos : null;
  } catch {
    return null;
  }
}

// Región Metropolitana y cuencas vecinas, con margen costero en ambas desembocaduras.
const ZONA_MAPA = latLngBounds([-34.35, -72.05], [-32.4, -69.75]);

const ESTADOS = {
  rojo: { color: '#db3d3d', nombre: 'Excedencia registrada en una medición' },
  naranjo: { color: '#e88927', nombre: 'Conexión potencial sin medición específica' },
  amarillo: { color: '#d2a51b', nombre: 'Antecedentes incompletos o mediciones insuficientes' },
  verde: { color: '#25846c', nombre: 'Sin excedencia en mediciones disponibles' },
  gris: { color: '#7c8c91', nombre: 'Sin medición disponible' },
};

const ESTADO_INCIDENTE = { color: ESTADOS.rojo.color, nombre: 'Incidente fiscalizado' };
const estadoTramo = tramo => tramo.incidentes?.length && !tramo.mediciones.length ? ESTADO_INCIDENTE : ESTADOS[tramo.estado];
const fecha = valor => valor ? new Intl.DateTimeFormat('es-CL', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${valor}T00:00:00Z`)) : 'Sin fecha';
const numero = valor => new Intl.NumberFormat('es-CL', { maximumFractionDigits: 3 }).format(valor);
const distanciaMapa = (a, b) => Math.hypot((b[0] - a[0]) * 111, (b[1] - a[1]) * 111 * Math.cos(a[0] * Math.PI / 180));

function Icono({ tipo = 'agua', size = 20 }) {
  const paths = {
    agua: 'M12 2S5 9.2 5 15a7 7 0 0 0 14 0c0-5.8-7-13-7-13Zm-3 13.5a3.5 3.5 0 0 0 3 3.5',
    alerta: 'M12 9v4m0 4h.01M10.3 3.7 2.5 17.2A2 2 0 0 0 4.2 20h15.6a2 2 0 0 0 1.7-2.8L13.7 3.7a2 2 0 0 0-3.4 0Z',
    confirmacion: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM8 12l2.5 2.5L16 9',
    documento: 'M6 2h8l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm2 10v2h7v-2Zm0 4v2h7v-2Z',
    ruta: 'M5 18a2 2 0 1 0 0 .1M19 6a2 2 0 1 0 0 .1M5 18c0-7 14-5 14-12',
    cerrar: 'm6 6 12 12M18 6 6 18',
  };
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill={tipo === 'documento' ? 'currentColor' : 'none'} fillRule="evenodd" stroke={tipo === 'documento' ? 'none' : 'currentColor'} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={paths[tipo]} /></svg>;
}

function CabeceraPrincipal({ pagina }) {
  return (
    <header className="cabecera">
      <a className="marca" href="/"><span><Icono tipo="agua" size={25} /></span><div><b>Verdura Segura</b><small>Cuenca del Mapocho · Seguimiento</small></div></a>
      <div className="cabecera-acciones">
        <NavegacionVisor pagina={pagina} />
        <a className="enlace-aporte" href="/aporte" aria-current={pagina === 'aporte' ? 'page' : undefined}>Hacer un aporte</a>
      </div>
    </header>
  );
}

function PaginaAporte() {
  return (
    <main className="pagina-aporte">
      <CabeceraPrincipal pagina="aporte" />
      <section className="contenido-aporte">
        <div className="tarjeta-aporte">
          <span className="eyebrow">Apoya el proyecto</span>
          <h1>Aporte voluntario</h1>
          <p>Si deseas apoyar este proyecto, puedes realizar una transferencia con los siguientes datos:</p>
          <dl className="datos-aporte">
            <div><dt>Titular</dt><dd>Ever Alvarado</dd></div>
            <div><dt>RUT</dt><dd>19479129-1</dd></div>
            <div><dt>Banco</dt><dd>Banco Santander</dd></div>
            <div><dt>Tipo de cuenta</dt><dd>Cuenta corriente</dd></div>
            <div><dt>Número de cuenta</dt><dd>82917608</dd></div>
          </dl>
          <p className="nota-aporte">Confirma los datos del destinatario con @deverlabs antes de transferir.</p>
          <a className="boton-volver" href="/">Volver al mapa</a>
        </div>
      </section>
    </main>
  );
}

function Enfocar({ tramo, territorio, cultivo, seleccion }) {
  const map = useMap();
  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize({ pan: false }));
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);

  useEffect(() => {
    map.invalidateSize({ pan: false });
    if (cultivo) {
      map.setView(cultivo.pos, 10);
    } else if (territorio?.ubicacion && territorio?.distanciaRiesgo) {
      map.fitBounds([territorio.ubicacion.pos, territorio.distanciaRiesgo.punto], { padding: [80, 80], maxZoom: 11, animate: true });
    } else if (tramo && seleccion > 0) {
      map.fitBounds(tramo.linea, { padding: [48, 48], maxZoom: 12, animate: true });
    } else if (seleccion === 0) {
      map.fitBounds(limitesFlujo, { padding: [20, 20], animate: false });
    }
  }, [tramo, territorio, cultivo, seleccion, map]);
  return null;
}

function Punto({ position, color, titulo, detalle }) {
  return (
    <CircleMarker center={position} radius={10} pathOptions={{ color: '#fff', weight: 3, fillColor: color, fillOpacity: 1 }}>
      <Tooltip><strong>{titulo}</strong><br />{detalle}</Tooltip>
    </CircleMarker>
  );
}

const rioMapocho = JSON.parse(rioMapochoGeoJSON);

const formatoLongitud = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 2 });
const subcuencasPorCodigo = new Map(subcuencasMapocho.features.map(({ properties }) =>
  [properties.COD_SUBC, properties.nombre]
));

function agregarDetalleCauce(entidad, capa) {
  const { OBJECTID, COD_SUBC, COD_SSUBC } = entidad.properties;
  const puntos = capa.getLatLngs();
  const metros = puntos.slice(1).reduce((total, punto, i) => total + punto.distanceTo(puntos[i]), 0);
  const longitud = metros >= 1000
    ? `${formatoLongitud.format(metros / 1000)} km`
    : `${Math.round(metros)} m`;
  const subcuenca = subcuencasPorCodigo.get(COD_SUBC);
  const detalle = document.createElement('div');
  const titulo = document.createElement('strong');
  titulo.textContent = `Río Mapocho · Tramo ${OBJECTID}`;
  detalle.append(titulo);

  for (const texto of [
    `Longitud aproximada del trazado: ${longitud}`,
    `Subcuenca: ${subcuenca ? `${subcuenca} (${COD_SUBC})` : COD_SUBC}`,
    `Código de subsubcuenca: ${COD_SSUBC}`,
  ]) {
    const fila = document.createElement('div');
    fila.textContent = texto;
    detalle.append(fila);
  }

  capa.bindPopup(detalle);
}

const FLUJO = {
  medido: '#af263f',
  potencial: '#b55a10',
};
const flujoAguasAbajo = [
  ...GEOMETRIA_OSM.mapochoMedio,
  ...GEOMETRIA_OSM.mapochoBajo.slice(1),
  ...GEOMETRIA_OSM.confluenciaMaipo.slice(1),
  ...GEOMETRIA_OSM.maipoBajo.slice(1),
];
const limitesFlujo = latLngBounds([...GEOMETRIA_OSM.mapochoAlto, ...flujoAguasAbajo]);
const estiloFlujo = { weight: 5, smoothFactor: 0.3 };

const cuencaMaipo = JSON.parse(cuencaMaipoGeoJSON);
const colorCanales = '#b72f8a';
const colorCuenca = '#58894f';

function CapasMapa({ tramos }) {
  return (
    <>
    <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" maxZoom={19} bounds={ZONA_MAPA} noWrap className="capa-mapa-limpio" attribution="© contribuidores de OpenStreetMap" />
      <LayersControl position="topright">
        <LayersControl.Overlay checked name="Cuenca del Maipo">
          <GeoJSON data={cuencaMaipo} pane="limite-cuenca" interactive={false}
            style={{ color: colorCuenca, weight: 2, fillOpacity: 0.1 }} />
        </LayersControl.Overlay>
        <LayersControl.Overlay checked name="Canales de riego">
          <LayerGroup>
            {tramos.filter(tramo => tramo.tipo === 'canal' && tramo.linea?.length > 1).map(tramo => (
              <Polyline key={tramo.id} positions={tramo.linea} pane="canales-riego"
                pathOptions={{ color: colorCanales, weight: 3 }} attribution="Canales · OpenStreetMap">
                <Tooltip>{tramo.nombre}</Tooltip>
              </Polyline>
            ))}
          </LayerGroup>
        </LayersControl.Overlay>
        <LayersControl.Overlay checked name="Cauce del río Mapocho (GeoJSON)">
          <GeoJSON
            data={rioMapocho}
            pane="cauce-mapocho"
            onEachFeature={agregarDetalleCauce}
            attribution="Cauce del Mapocho · GeoJSON aportado"
            style={{ color: '#00778b', weight: 4, opacity: 0.85, smoothFactor: 0.3, className: 'cauce-mapocho' }}
          />
        </LayersControl.Overlay>
        <LayersControl.Overlay checked name="Flujo del Mapocho al Pacífico">
          <LayerGroup>
            <Polyline
              positions={[...GEOMETRIA_OSM.mapochoAlto, ...flujoAguasAbajo.slice(1)]}
              pane="flujo-rio"
              interactive={false}
              pathOptions={{ ...estiloFlujo, color: '#fff8ed', weight: 9 }}
              attribution="Trazado del flujo · OpenStreetMap"
            />
            <Polyline positions={flujoAguasAbajo} pane="flujo-rio" pathOptions={{ ...estiloFlujo, color: FLUJO.potencial, className: 'tramo-flujo' }}>
              <Popup className="popup-informacion popup-potencial">
                <div className="popup-titulo">
                  <span className="popup-indicador" aria-hidden="true" />
                  <strong>Conexión hidrológica modelada</strong>
                </div>
                <div className="popup-ruta">Mapocho <span>→</span> Maipo <span>→</span> Pacífico</div>
                <p>Sin medición específica en este recorrido.</p>
              </Popup>
            </Polyline>
            <Polyline positions={GEOMETRIA_OSM.mapochoAlto} pane="flujo-rio" pathOptions={{ ...estiloFlujo, color: FLUJO.medido, className: 'tramo-flujo' }}>
              <Popup className="popup-informacion popup-medicion">
                <div className="popup-titulo">
                  <span className="popup-indicador" aria-hidden="true" />
                  <strong>Metales sobre el límite de riego</strong>
                </div>
                <div className="popup-ruta">Lo Barnechea · Mediciones de agua</div>
                <p>Revisa fechas y valores en el detalle del tramo.</p>
              </Popup>
            </Polyline>
          </LayerGroup>
        </LayersControl.Overlay>
        <LayersControl.Overlay name="Bocatomas del Mapocho">
          <LayerGroup>
            {bocatomasMapocho.map(bocatoma => (
              <CircleMarker
                key={bocatoma.nombre}
                center={[bocatoma.latitud, bocatoma.longitud]}
                pane="bocatomas-mapocho"
                radius={6}
                pathOptions={{ color: '#fff', weight: 2, fillColor: '#954b25', fillOpacity: 1 }}
                attribution="Bocatomas del Mapocho · CSV aportado"
              >
                <Tooltip>{bocatoma.nombre}</Tooltip>
                <Popup>
                  <strong>{bocatoma.nombre}</strong>
                  <div>Estado operativo actual: sin dato</div>
                  <div>Sección {bocatoma.seccion}</div>
                  <div>Canales registrados: {bocatoma.canales}</div>
                  <div>Longitud registrada: {formatoLongitud.format(bocatoma.km)} km</div>
                  <div>Comunas: {bocatoma.comunas || 'Sin información'}</div>
                </Popup>
              </CircleMarker>
            ))}
          </LayerGroup>
        </LayersControl.Overlay>
      </LayersControl>
    </>
  );
}

function Ruta({ tramo }) {
  if (tramo.contexto) {
    return <div className="ruta"><p className="nota-contexto">Eje {tramo.tipo === 'canal' ? 'del canal' : 'del estero'} visible como contexto. Su relación con la red afectada no está verificada y no se representa dirección hidráulica.</p></div>;
  }
  const desemboca = tramo.tipo === 'río';
  return (
    <div className="ruta" aria-label="Ruta hidrológica">
      {tramo.ruta.map((nombre, indice) => (
        <div className="nodo-ruta" key={`${nombre}-${indice}`}>
          <span className={indice === tramo.ruta.length - 1 ? 'activo' : ''}>{indice + 1}</span>
          <p>{nombre}</p>
          {indice < tramo.ruta.length - 1 && <i />}
        </div>
      ))}
      {desemboca && (
        <div className="nodo-ruta">
          <span className="destino">→</span>
          <p>Río Maipo y Pacífico</p>
        </div>
      )}
    </div>
  );
}

function EvidenciaRiego({ tramo }) {
  const documento = tramo.recorridoDocumentado;
  return (
    <section className="evidencia-riego" aria-label="Evidencia del recorrido">
      <h3>Origen y recorrido documentado</h3>
      {documento ? (
        <>
          <p><strong>Origen.</strong> {documento.origen}</p>
          <p><strong>Recorrido.</strong> {documento.recorrido}</p>
          <ul>
            {documento.fuentes.map(fuente => (
              <li key={fuente.url}><a href={fuente.url}>{fuente.nombre}</a></li>
            ))}
          </ul>
          <p>La referencia describe la red administrada. El caudal, la operación actual y la entrega a un predio requieren evidencia adicional.</p>
        </>
      ) : (
        <p>Sin respaldo documental incorporado para la captación o el recorrido de este canal. El trazado del mapa sirve como referencia cartográfica.</p>
      )}
    </section>
  );
}

function PerfilLongitudinal({ tramo }) {
  if (!tramo.perfilElevacion?.length) return null;
  const cotas = tramo.perfilElevacion;
  const max = Math.max(...cotas);
  const min = Math.min(...cotas);
  const rango = Math.max(1, max - min);
  const puntos = cotas.map((cota, indice) => `${12 + (indice * 236) / (cotas.length - 1)},${70 - ((cota - min) / rango) * 54}`).join(' ');
  const longitud = tramo.linea.slice(1).reduce((suma, punto, indice) => suma + distanciaMapa(tramo.linea[indice], punto), 0);
  return (
    <section className="perfil-terreno">
      <div className="subtitulo"><h3>Perfil longitudinal</h3><span>{Math.round(longitud)} km modelados</span></div>
      <div className="perfil-grafico">
        <svg viewBox="0 0 260 82" role="img" aria-label={`Perfil desde ${cotas[0]} a ${cotas.at(-1)} metros sobre el nivel del mar`}>
          <defs>
            <linearGradient id={`relleno-${tramo.id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#2c8995" stopOpacity=".5" />
              <stop offset="1" stopColor="#2c8995" stopOpacity=".03" />
            </linearGradient>
          </defs>
          <polygon points={`12,76 ${puntos} 248,76`} fill={`url(#relleno-${tramo.id})`} />
          <polyline points={puntos} fill="none" stroke="#176c78" strokeWidth="3" />
          {cotas.map((cota, indice) => {
            const x = 12 + (indice * 236) / (cotas.length - 1);
            const y = 70 - ((cota - min) / rango) * 54;
            return <g key={indice}><circle cx={x} cy={y} r="3" /><text x={x} y={Math.max(10, y - 8)} textAnchor="middle">{numero(cota)} m</text></g>;
          })}
        </svg>
        <span>Inicio aguas arriba</span><span>Final aguas abajo</span>
      </div>
      <div className="datos-hidraulicos">
        <div><span>Cota inicial</span><strong>{numero(cotas[0])} m s.n.m.</strong></div>
        <div><span>Desnivel</span><strong>{numero(cotas[0] - cotas.at(-1))} m</strong></div>
        <div><span>Caudal</span><strong className="sin-dato">Sin medición</strong></div>
      </div>
      <p>Elevaciones del terreno estimadas con Open-Meteo; son aproximadas y no representan la lámina real del agua. El caudal requiere una estación o aforo verificable.</p>
    </section>
  );
}

const numeroMedicion = new Intl.NumberFormat('es-CL', { maximumSignificantDigits: 10 });
const numeroRelacion = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 4 });

function MedicionesTramo({ mediciones, limites }) {
  const grupos = new Map();
  for (const medicion of mediciones) {
    const clave = JSON.stringify([medicion.fecha, medicion.fuente, medicion.puntoMuestreo, medicion.hora, medicion.url]);
    const grupo = grupos.get(clave) ?? [];
    grupo.push(medicion);
    grupos.set(clave, grupo);
  }
  return (
    <section className="mediciones" aria-label="Medición de agua">
      <div className="subtitulo"><h3>Medición de agua</h3></div>
      <p className="mediciones-nota">Límites de riego según la NCh 1333.</p>
      {Array.from(grupos, ([clave, resultados]) => {
        const [dia, fuente, punto, hora] = JSON.parse(clave);
        return (
          <article className="informe-agua" key={clave}>
            <header>
              <h4>{resultados[0].url ? <a style={{ color: 'inherit' }} href={resultados[0].url} target="_blank" rel="noreferrer">{fuente}</a> : fuente || 'Fuente sin identificar'}</h4>
              <span>{fecha(dia)} · Hora: {hora || 'sin dato'}</span>
            </header>
            <p className="mediciones-nota">Punto de muestreo: {punto || 'sin dato'}</p>
            <table>
              <thead><tr><th scope="col">Analito</th><th scope="col">Medido</th><th scope="col">Límite</th></tr></thead>
              <tbody>
                {resultados.map((m, indice) => {
                  const limite = limites[m.metal];
                  const relacion = limite > 0 && !m.bajoDeteccion && m.matriz === 'agua' ? m.valor / limite : null;
                  const excede = relacion > 1;
                  return (
                    <tr key={`${m.metal}-${indice}`}>
                      <th scope="row">{m.metal}<small>Fracción: {m.fraccion || 'sin dato'}</small></th>
                      <td><strong>{m.bajoDeteccion && '<'}{numeroMedicion.format(m.valor)}</strong><small>mg/L</small></td>
                      <td>
                        {relacion === null ? (m.bajoDeteccion ? 'Bajo detección' : 'Sin referencia aplicable') : (
                          <>
                            {numeroMedicion.format(limite)} <small>mg/L</small>
                            <span className={excede ? 'comparacion-agua excedencia-agua' : 'comparacion-agua'}>
                              {relacion > 0 && relacion < 0.0001 ? '<0,0001' : numeroRelacion.format(relacion)}× · {excede ? 'Supera' : relacion === 1 ? 'Igual al límite' : 'Por debajo'}
                            </span>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </article>
        );
      })}
    </section>
  );
}

function Detalle({ tramo, limites, abierto, onCerrar }) {
  if (!tramo) return null;
  const estado = estadoTramo(tramo);
  return (
    <section className="detalle" id="detalle-tramo" hidden={!abierto} tabIndex={-1} aria-labelledby="titulo-tramo">
      <div className="detalle-cabecera">
        <div>
          <span className="tipo">{tramo.tipo === 'canal' ? 'Canal de riego' : tramo.tipo === 'estero' ? 'Estero tributario' : 'Curso natural'}</span>
          <h2 id="titulo-tramo">{tramo.nombre}</h2>
        </div>
        <button className="boton-icono" aria-label="Cerrar detalle" onClick={onCerrar}><Icono tipo="cerrar" /></button>
      </div>

      <div className="pill-grande" style={{ '--estado': estado.color }}><i />{estado.nombre}</div>
      {tramo.mediciones.length > 0 ? (
        <MedicionesTramo mediciones={tramo.mediciones} limites={limites} />
      ) : (
        <div className="sin-medicion">
          <Icono tipo="alerta" />
          <div><strong>No hay una muestra específica en este tramo</strong><p>{tramo.contexto ? `Se muestra el trazado del ${tramo.tipo === 'canal' ? 'canal' : 'estero'} para contexto territorial, no como evidencia de contaminación.` : 'El color indica una ruta de propagación posible, no una detección confirmada.'}</p></div>
        </div>
      )}

      {tramo.incidentes?.length > 0 && (
        <div className="incidente-verificado">
          <span>Incidente ambiental bajo fiscalización</span>
          {tramo.incidentes.map((incidente, indice) => (
            <article key={`${incidente.fecha}-${indice}`}>
              <strong>{incidente.titulo}</strong>
              <small>{fecha(incidente.fecha)} · {incidente.fuente}</small>
              <p>{incidente.detalle}</p>
              <a href={incidente.url} target="_blank" rel="noreferrer">Ver fuente oficial ↗</a>
            </article>
          ))}
          <p>Esto confirma un evento fiscalizado, no una excedencia específica ni la contaminación efectiva de cosechas.</p>
        </div>
      )}

      <div className="subtitulo"><h3>Ruta modelada</h3><Icono tipo="ruta" size={18} /></div>
      <Ruta tramo={tramo} />
      {tramo.tipo === 'canal' && <EvidenciaRiego tramo={tramo} />}
      <PerfilLongitudinal tramo={tramo} />
      {tramo.id === 'mapocho-alto' && (
        <section className="evidencia-riego" aria-label="Pronóstico de caudal">
          <h3>Caudal pronosticado en Los Almendros</h3>
          <p>La DGA pronosticó 10,2 m³/s para diciembre de 2026 en la estación Río Mapocho en Los Almendros. Es una estimación mensual de deshielo para esa estación, sin aplicación directa a las bocatomas ni a otros tramos.</p>
          <p><a href="https://dga.mop.gob.cl/uploads/sites/13/2026/10/Pronostico-DGA-Deshielos-2026-2027.pdf#page=15">DGA · Pronóstico 2026–2027, cuadro 4</a></p>
        </section>
      )}

      {tramo.bocatoma && <p className="nota-cierre">Bocatoma {tramo.bocatoma.abierta ? 'reabierta' : 'cerrada'} desde el {fecha(tramo.bocatoma.desde)}, según el Ministerio de Salud.</p>}
    </section>
  );
}

function ResultadoTerritorial({ resultado, onTramo }) {
  if (!resultado) return null;
  const estados = new Set(resultado.tramos.map(tramo => tramo.estado));
  const evidencia = estados.size === 1 ? ESTADOS[resultado.tramos[0].estado]?.nombre : null;
  const nivel = ['implicacion_posible_medicion', 'incidente_verificado'].includes(resultado.resultado)
    ? {
        clase: 'nivel-critico',
        numero: '1',
        etiqueta: 'PRECAUCIÓN ALTA',
        respuesta: resultado.resultado === 'incidente_verificado'
          ? 'Incidente fiscalizado asociado a la zona'
          : 'Excedencia registrada en un tramo asociado',
        accion: resultado.resultado === 'incidente_verificado'
          ? 'Solicita trazabilidad y resultados oficiales de agua, suelo o cultivo vinculados al incidente y a tu predio.'
          : 'Solicita análisis verificable del agua, suelo o cultivo antes de consumir el producto.',
      }
    : resultado.resultado === 'implicacion_posible'
      ? {
          clase: 'nivel-precaucion',
          numero: '2',
          etiqueta: 'EVIDENCIA DE LA RED HÍDRICA',
          respuesta: evidencia || 'Tramos asociados con distintos niveles de evidencia',
        }
      : {
          clase: 'nivel-indeterminado',
          numero: '3',
          etiqueta: 'BUENAS NOTICIAS',
          respuesta: 'No se conoce una conexión con la red afectada',
          accion: 'Confirma la fuente de riego y la trazabilidad de tu cosecha con el productor.',
        };
  return (
    <section className={`resultado-territorial ${nivel.clase}`} aria-live="polite">
      {nivel.numero === '1' && (
        <p className="resultado-accion">{nivel.accion}</p>
      )}
      <details>
        <summary className="veredicto-visual">
          <span className="veredicto-simbolo" aria-hidden="true"><Icono tipo={nivel.numero === '3' ? 'confirmacion' : 'alerta'} size={25} /></span>
          <span className="veredicto-texto">
            <span>{nivel.etiqueta}</span>
            <strong>{nivel.respuesta}</strong>
          </span>
          <span className="veredicto-desplegar" aria-hidden="true">⌄</span>
        </summary>
        <div className="detalle-consulta" role="region" aria-label="Detalle de la consulta" tabIndex={0}>
          <div className="semaforo" aria-label={`Nivel ${nivel.numero} de 3`}>
            <span className={nivel.numero === '1' ? 'activo' : ''} />
            <span className={nivel.numero === '2' ? 'activo' : ''} />
            <span className={nivel.numero === '3' ? 'activo' : ''} />
          </div>
          <div className="resultado-titulo"><strong>{resultado.titulo}</strong></div>
          <p>{resultado.detalle}</p>
          {resultado.ubicacion && (
            <div className="ubicacion-consulta">
              <span>Zona localizada</span>
              <strong>{resultado.ubicacion.nombre}</strong>
              <small>{resultado.ubicacion.descripcion}</small>
              {resultado.distanciaRiesgo ? (
                <p><b>{numero(resultado.distanciaRiesgo.km)} km</b> al punto más cercano de <button onClick={() => onTramo(resultado.distanciaRiesgo.tramo.id)}>{resultado.distanciaRiesgo.tramo.nombre}</button>.</p>
              ) : (
                <small>No fue posible calcular la distancia a la red.</small>
              )}
            </div>
          )}
          {(resultado.avisoUbicacion || resultado.errorUbicacion) && <p className="aviso-ubicacion">{resultado.avisoUbicacion || resultado.errorUbicacion}</p>}
          {resultado.tramos.length > 0 && (
            <div className="tramos-vinculados">
              <span>Tramos asociados a la consulta</span>
              {resultado.tramos.map(tramo => (
                <button key={tramo.id} onClick={() => onTramo(tramo.id)}>
                  <i style={{ background: ESTADOS[tramo.estado].color }} />{tramo.nombre} · {ESTADOS[tramo.estado].nombre}
                </button>
              ))}
            </div>
          )}
          <p>La consulta usa la comuna y la red hídrica disponible. El abastecimiento de cada predio sigue pendiente de verificación.</p>
          {nivel.numero === '3'
            ? <p className="recomendacion">{nivel.accion}</p>
            : <p className="recomendacion">Para confirmar la presencia de metales en una lechuga hace falta un análisis del lote. Los datos del agua y la conexión con la red sirven para orientar esa verificación.</p>}
          <small>Confianza {resultado.confianza} · Este resultado orienta la verificación; no reemplaza análisis sanitario de agua, suelo o cultivo.</small>
        </div>
      </details>
    </section>
  );
}

function ResultadosEmpresas({ empresas, onUbicar }) {
  return (
    <section className="ubicacion-consulta" aria-label="Empresas encontradas" aria-live="polite">
      <ul className="resultados-empresas">
        {empresas.map((empresa, indice) => {
          const { vendedor, predio, comuna, region } = empresa;
          const zona = [predio, comuna, region].filter(Boolean).join(' · ');
          return (
            <li key={empresa.id ?? indice}>
              <strong>{vendedor}</strong>
              <InstagramEmpresa empresa={empresa} />
              <p>{zona ? `Zona de cultivo registrada: ${zona}` : 'Ubicación de cultivo por confirmar. La ficha no indica sector, comuna ni región.'}</p>
              <div className="riego-y-mapa">
                <AvisoFuenteAgua fuenteAgua={empresa.fuenteAgua} />
                {(comuna || region) && <MapaComunaCultivo comuna={comuna} region={region} onUbicar={onUbicar} />}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function App() {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState(false);
  const [id, setId] = useState(null);
  const [detalleAbierto, setDetalleAbierto] = useState(false);
  const [seleccion, setSeleccion] = useState(0);
  const [consulta, setConsulta] = useState('');
  const [territorio, setTerritorio] = useState(null);
  const [empresas, setEmpresas] = useState([]);
  const [consultando, setConsultando] = useState(false);
  const [errorConsulta, setErrorConsulta] = useState('');
  useEffect(() => {
    Promise.all([
      fetch('/datos/mapa.json').then(respuesta => {
        if (!respuesta.ok) throw new Error('API no disponible');
        return respuesta.json();
      }),
      pedirMediciones('/mediciones-agua'),
      pedirMediciones('/mediciones-externas'),
    ])
      .then(([resultado, medicionesAdministrativas, medicionesExternas]) => {
        const mediciones = unirMediciones(
          resultado.tramos.flatMap(tramo => tramo.mediciones), medicionesAdministrativas ?? [], medicionesExternas ?? [],
        );
        const tramos = resultado.tramos.map(tramo => ({
          ...tramo,
          mediciones: mediciones.filter(medicion => medicion.tramo === tramo.id),
          estado: evaluar(resultado.tramos, mediciones, tramo.id),
        }));
        const datosActualizados = { ...resultado, tramos };
        setDatos(datosActualizados);
        setId(tramos.find(tramo => tramo.id === 'mapocho-alto' && tramo.estado === 'rojo')?.id || tramos.find(tramo => tramo.estado === 'rojo')?.id || tramos[0]?.id);
      })
      .catch(() => setError(true));
  }, []);

  const [cultivo, setCultivo] = useState(null);
  const [mensajeCultivo, setMensajeCultivo] = useState('');
  const [consultaCultivo, setConsultaCultivo] = useState(() => {
    const lugar = new URLSearchParams(window.location.search).get('cultivo')?.trim().slice(0, 80);
    return lugar ? { lugar } : null;
  });

  useEffect(() => {
    if (!datos || !consultaCultivo) return;
    const { lugar: lugarCultivo } = consultaCultivo;
    const controlador = new AbortController();
    const mapa = document.getElementById('mapa');
    mapa?.focus({ preventScroll: true });
    mapa?.scrollIntoView({ block: 'start' });

    async function ubicarCultivo() {
      setMensajeCultivo(`Buscando ${lugarCultivo}…`);
      try {
        const respuesta = await fetch(`/api/consulta-territorial?q=${encodeURIComponent(lugarCultivo)}`, {
          signal: controlador.signal,
        });
        if (!respuesta.ok) throw new Error();
        const { ubicacion } = await respuesta.json();
        if (controlador.signal.aborted) return;
        if (!ubicacion?.pos || !ZONA_MAPA.contains(ubicacion.pos)) {
          setMensajeCultivo(ubicacion?.pos ? `${lugarCultivo} queda fuera del área del visor.` : `No se encontró ${lugarCultivo}.`);
          return;
        }
        setCultivo({ pos: ubicacion.pos, nombre: lugarCultivo });
        setMensajeCultivo(`Ubicación aproximada de cultivo en ${lugarCultivo}.`);
      } catch {
        if (!controlador.signal.aborted) setMensajeCultivo('No se pudo ubicar el cultivo en el mapa.');
      }
    }

    ubicarCultivo();
    return () => controlador.abort();
  }, [datos, consultaCultivo]);

  function limpiarCultivo() {
    setConsultaCultivo(null);
    setCultivo(null);
    setMensajeCultivo('');
  }

  function enfocarTramo(tramo) {
    limpiarCultivo();
    setId(tramo);
    setTerritorio(null);
    setSeleccion(n => n + 1);
  }

  function seleccionarTramo(tramo) {
    enfocarTramo(tramo);
    if (window.matchMedia('(max-width: 900px), (max-height: 570px)').matches) {
      document.getElementById('mapa')?.scrollIntoView({ block: 'start' });
    }
  }

  async function consultarMapa(texto) {
    limpiarCultivo();
    setEmpresas([]);
    setTerritorio(null);
    setErrorConsulta('');
    const clave = normalizarLugar(texto);
    if (!clave) {
      setErrorConsulta('Ingresa una comuna, empresa o usuario de Instagram.');
      return;
    }
    const valor = COMUNAS.get(clave) ?? datos.tramos.flatMap(tramo => tramo.comunas).find(nombre => normalizarLugar(nombre) === clave);
    if (!valor) {
      setConsultando(true);
      try {
        const respuesta = await fetch('/origenes-verificados');
        if (!respuesta.ok) throw new Error();
        const directorio = await respuesta.json();
        const usuario = clave.replace(/^@/, '');
        const coincidencias = directorio.filter(({ vendedor, instagram }) =>
          (!clave.startsWith('@') && normalizarLugar(vendedor).includes(clave)) ||
          (instagram && normalizarLugar(instagram).replace(/^@/, '') === usuario)
        );
        setEmpresas(coincidencias);
        if (!coincidencias.length) setErrorConsulta('No encontramos una comuna ni una empresa con ese nombre o usuario de Instagram.');
      } catch {
        setErrorConsulta('No pudimos consultar el directorio de empresas. Vuelve a intentarlo.');
      } finally {
        setConsultando(false);
      }
      return;
    }
    // El nivel se calcula con las mediciones en pantalla; el servidor agrega la ubicación.
    const evaluacion = evaluarTerritorio(datos.tramos, valor);
    setConsulta(valor);
    setTerritorio(null);
    setConsultando(true);
    setErrorConsulta('');
    try {
      const respuesta = await fetch(`/api/consulta-territorial?q=${encodeURIComponent(valor)}`);
      const resultado = await respuesta.json();
      setTerritorio({ ...resultado, ...evaluacion });
    } catch {
      setTerritorio({ ...evaluacion, errorUbicacion: 'No pudimos ubicar la comuna en el mapa.' });
    } finally {
      if (evaluacion.tramos[0]) {
        setId(evaluacion.tramos[0].id);
      }
      setConsultando(false);
    }
  }

  if (!datos) {
    return (
      <main className="visor visor-estado">
        <CabeceraPrincipal pagina="mapa" />
        {error ? (
          <div className="pantalla-estado">
            <Icono tipo="alerta" size={34} />
            <h1>No se pudo cargar el mapa</h1>
            <p>Vuelve a intentar cargar la red hídrica.</p>
            <button onClick={() => location.reload()}>Reintentar</button>
          </div>
        ) : (
          <div className="pantalla-estado" role="status">
            <span className="cargador" />
            <p>Cargando red hídrica…</p>
          </div>
        )}
      </main>
    );
  }

  const sel = datos.tramos.find(t => t.id === id);

  return (
    <main className="visor">
      <CabeceraPrincipal pagina="mapa" />

      <section className="consulta-principal" aria-labelledby="etiqueta-consulta">
        <form className="consulta-territorial" onSubmit={evento => { evento.preventDefault(); if (!consultando) consultarMapa(consulta); }}>
          <label id="etiqueta-consulta" htmlFor="consulta-comuna">Busca por comuna, empresa o Instagram</label>
          <div className="consulta-campo">
            <input id="consulta-comuna" value={consulta} onChange={e => setConsulta(e.target.value)} placeholder="Ej. Peñaflor o @agricolaloscolonos" autoComplete="off" maxLength="80" />
            <button type="submit" disabled={consultando}>{consultando ? 'Consultando…' : 'Consultar'}</button>
          </div>
          {errorConsulta && <p className="error-consulta" role="alert">{errorConsulta}</p>}
        </form>
        {empresas.length > 0 && <div className="respuesta-consulta"><ResultadosEmpresas empresas={empresas} onUbicar={lugar => {
          setTerritorio(null);
          setCultivo(null);
          setConsultaCultivo({ lugar });
        }} /></div>}
        {territorio && <div className="respuesta-consulta" role="region" aria-label="Resultado de la consulta de riego">
          <ResultadoTerritorial resultado={territorio} onTramo={seleccionarTramo} />
        </div>}
      </section>

      <div className="espacio-mapa">
        <section className="contenido-mapa" id="mapa" tabIndex={-1} aria-labelledby="titulo-mapa">
          <div className="mapa-barra">
            <h2 id="titulo-mapa">Mapocho y Maipo hacia el Pacífico</h2>
            <div className="mapa-acciones">
              {sel && (
                <button
                  id="abrir-detalle"
                  className="enlace-listado"
                  type="button"
                  aria-controls="detalle-tramo"
                  aria-expanded={detalleAbierto}
                  onClick={() => {
                    setDetalleAbierto(true);
                    requestAnimationFrame(() => document.getElementById('detalle-tramo')?.focus());
                  }}
                >
                  Detalle
                </button>
              )}
              <details className="leyenda-desplegable">
                <summary>Leyenda</summary>
                <div className="leyenda-mapa">
                  <span><i style={{ borderTopColor: '#00778b' }} />Cauce del Mapocho</span>
                  <span><i style={{ borderTopColor: colorCanales }} />Canales de riego</span>
                  <span><i style={{ borderTopColor: colorCuenca }} />Límite de la cuenca del Maipo</span>
                  <span><i style={{ borderTopColor: FLUJO.medido }} />Metales sobre el límite de riego en Lo Barnechea</span>
                  <span><i style={{ borderTopColor: FLUJO.potencial }} />Conexión potencial aguas abajo, sin muestra específica</span>
                  <span><i className="estado-tramo" style={{ background: ESTADOS.rojo.color }} />Excedencia registrada en una medición</span>
                  <span><i className="estado-tramo" style={{ background: ESTADOS.naranjo.color }} />Conexión potencial sin medición específica</span>
                  <span><i className="estado-tramo" style={{ background: ESTADOS.amarillo.color }} />Antecedentes incompletos o mediciones insuficientes</span>
                  <span><i className="estado-tramo" style={{ background: ESTADOS.verde.color }} />Sin excedencia en mediciones disponibles</span>
                  <span><i className="estado-tramo" style={{ background: ESTADOS.gris.color }} />Sin medición disponible</span>
                  <span><i className="punto-bocatoma" />Bocatoma</span>
                </div>
              </details>
            </div>
          </div>
          {consultaCultivo?.lugar === 'Maule, Ñuble y Biobío' && (
            <p className="mapa-aviso-origen">
              <strong>Una señal alentadora.</strong>{' '}
              Las regiones de cultivo informadas quedan fuera de la zona del Mapocho que muestra este mapa.
              La fuente de riego de cada predio sigue por confirmar.
            </p>
          )}
          {consultaCultivo?.lugar === 'La Cruz, Valparaíso' && (
            <p className="mapa-aviso-origen">
              <strong>Una señal alentadora.</strong>{' '}
              La ficha de Pura Hoja indica que el agua para sus lechugas hidropónicas proviene de pozos profundos.
              El análisis del agua sigue pendiente.
            </p>
          )}
          {mensajeCultivo && <p role="status">{mensajeCultivo}</p>}
          <div className="lienzo-mapa">
          <MapContainer center={[-33.50, -71.01]} zoom={9} minZoom={7} zoomSnap={0.25} maxBounds={ZONA_MAPA} maxBoundsViscosity={1} className="mapa" zoomControl={true}>
            <ScaleControl position="bottomleft" imperial={false} maxWidth={120} />
            <Pane name="limite-cuenca" style={{ zIndex: 380 }} />
            <Pane name="canales-riego" style={{ zIndex: 400 }} />
            <Pane name="bocatomas-mapocho" style={{ zIndex: 410 }} />
            <Pane name="cauce-mapocho" style={{ zIndex: 390 }} />
            <Pane name="flujo-rio" style={{ zIndex: 395 }} />
            <CapasMapa tramos={datos.tramos} />
            {territorio?.ubicacion && (
              <Punto position={territorio.ubicacion.pos} color="#157d88" titulo={territorio.ubicacion.nombre} detalle={territorio.distanciaRiesgo ? `${numero(territorio.distanciaRiesgo.km)} km al trazado de riesgo más cercano` : 'Zona consultada'} />
            )}
            {cultivo && <Punto position={cultivo.pos} color="#267447" titulo={cultivo.nombre} detalle="Ubicación aproximada de cultivo" />}
            <Enfocar tramo={sel} territorio={territorio} cultivo={cultivo} seleccion={seleccion} />
          </MapContainer>
          <span className="mapa-norte" aria-label="Norte hacia arriba">↑ N</span>
          </div>
        </section>
        <Detalle tramo={sel} limites={datos.limites} abierto={detalleAbierto} onCerrar={() => {
          setDetalleAbierto(false);
          document.getElementById('abrir-detalle')?.focus();
        }} />
      </div>
    </main>
  );
}

function PaginaVisor({ pagina, children }) {
  return (
    <main className="pagina-aporte pagina-noticias">
      <CabeceraPrincipal pagina={pagina} />
      {children}
    </main>
  );
}

const ruta = window.location.pathname.replace(/\/$/, '');
const paginas = { '/aporte': <PaginaAporte />, '/noticias': <PaginaVisor pagina="noticias"><NoticiasMapocho /></PaginaVisor>,
  '/denuncias': <PaginaVisor pagina="denuncias"><MuroDenuncias /></PaginaVisor>,
  '/registrate': <PaginaVisor pagina="origen"><FormularioOrigen /></PaginaVisor>,
  '/cultivos-verificados': <PaginaVisor pagina="directorio"><CultivosVerificados /></PaginaVisor>,
  '/de-donde-vienen': <PaginaVisor pagina="catalogo"><CatalogoOrigen /></PaginaVisor>,
  '/admin': <PaginaVisor><CultivosVerificados administracion /></PaginaVisor> };
if (ruta === '/noticias') document.title = 'Noticias de la causa Mapocho | Verdura Segura';
if (ruta === '/denuncias') document.title = 'Denuncias | Verdura Segura';
if (ruta === '/registrate') document.title = 'Regístrate | Verdura Segura';
if (ruta === '' && /(?:^#|&)(?:confirmation_token|recovery_token|invite_token)=/.test(window.location.hash)) {
  window.location.replace('/admin' + window.location.hash);
}
if (ruta === '/admin') document.title = 'Administración de empresas | Verdura Segura';
if (ruta === '/cultivos-verificados') document.title = 'Directorio de vendedores | Verdura Segura';
if (ruta === '/de-donde-vienen') document.title = '¿De dónde vienen? | Verdura Segura';
createRoot(document.getElementById('root')).render(paginas[ruta] ?? <App />);
