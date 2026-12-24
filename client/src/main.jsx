import { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { divIcon } from 'leaflet';
import { CircleMarker, GeoJSON, LayerGroup, LayersControl, MapContainer, Marker, Pane, Polygon, Polyline, ScaleControl, TileLayer, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import './estilos.css';
import { NavegacionVisor, NoticiasMapocho } from './noticias.jsx';
import subcuencasMapocho from './subcuencas-mapocho.json';

const ESTADOS = {
  rojo: { color: '#db3d3d', nombre: 'Excedencia medida' },
  naranjo: { color: '#e88927', nombre: 'Conexión potencial' },
  amarillo: { color: '#d2a51b', nombre: 'Seguimiento incompleto' },
  verde: { color: '#25846c', nombre: 'Sin excedencia detectada' },
  gris: { color: '#7c8c91', nombre: 'Sin datos' },
};

const ESTADO_INCIDENTE = { color: ESTADOS.rojo.color, nombre: 'Incidente fiscalizado' };
const estadoTramo = tramo => tramo.incidentes?.length && !tramo.mediciones.length ? ESTADO_INCIDENTE : ESTADOS[tramo.estado];
const ESTADOS_FILTRO = [
  ['rojo', ESTADOS.rojo.nombre],
  ['naranjo', ESTADOS.naranjo.nombre],
  ['gris', ESTADOS.gris.nombre],
  ['incidente', ESTADO_INCIDENTE.nombre],
];
const estadosDisponibles = tramos => ESTADOS_FILTRO.filter(([clave]) =>
  ['rojo', 'naranjo', 'gris'].includes(clave) || tramos.some(t => estadoTramo(t) === ESTADO_INCIDENTE));
const coincideEstado = (tramo, clave) => clave === 'incidente'
  ? estadoTramo(tramo) === ESTADO_INCIDENTE
  : estadoTramo(tramo) === ESTADOS[clave];

const norm = valor => valor.trim().normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const fecha = valor => valor ? new Intl.DateTimeFormat('es-CL', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${valor}T00:00:00Z`)) : 'Sin fecha';
const numero = valor => new Intl.NumberFormat('es-CL', { maximumFractionDigits: 3 }).format(valor);
const distanciaMapa = (a, b) => Math.hypot((b[0] - a[0]) * 111, (b[1] - a[1]) * 111 * Math.cos(a[0] * Math.PI / 180));

function Icono({ tipo = 'agua', size = 20 }) {
  const paths = {
    agua: 'M12 2S5 9.2 5 15a7 7 0 0 0 14 0c0-5.8-7-13-7-13Zm-3 13.5a3.5 3.5 0 0 0 3 3.5',
    buscar: 'm21 21-4.4-4.4m2.4-5.1a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Z',
    alerta: 'M12 9v4m0 4h.01M10.3 3.7 2.5 17.2A2 2 0 0 0 4.2 20h15.6a2 2 0 0 0 1.7-2.8L13.7 3.7a2 2 0 0 0-3.4 0Z',
    ruta: 'M5 18a2 2 0 1 0 0 .1M19 6a2 2 0 1 0 0 .1M5 18c0-7 14-5 14-12',
    cerrar: 'm6 6 12 12M18 6 6 18',
  };
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={paths[tipo]} /></svg>;
}

function PaginaAporte() {
  return (
    <main className="pagina-aporte">
      <header className="cabecera">
        <a className="marca" href="/"><span><Icono tipo="agua" size={25} /></span><div><b>Vigía Hídrico</b><small>Cuenca del Mapocho · Prototipo</small></div></a>
        <a className="enlace-volver" href="/">Volver al mapa</a>
      </header>
      <section className="contenido-aporte">
        <div className="tarjeta-aporte">
          <span className="eyebrow">Apoya el proyecto</span>
          <h1>Aporte voluntario</h1>
          <p>Si deseas apoyar este proyecto, puedes realizar una transferencia con los siguientes datos:</p>
          <dl className="datos-aporte">
            <div><dt>Banco</dt><dd>BancoEstado</dd></div>
            <div><dt>Cuenta RUT</dt><dd>19479129-1</dd></div>
          </dl>
          <p className="nota-aporte">Confirma los datos del destinatario con tu banco antes de transferir.</p>
          <a className="boton-volver" href="/">Volver al mapa</a>
        </div>
      </section>
    </main>
  );
}

function Enfocar({ tramo, territorio, seleccion }) {
  const map = useMap();
  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize({ pan: false }));
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);

  useEffect(() => {
    map.invalidateSize({ pan: false });
    if (territorio?.ubicacion && territorio?.distanciaRiesgo) {
      map.fitBounds([territorio.ubicacion.pos, territorio.distanciaRiesgo.punto], { padding: [80, 80], maxZoom: 11, animate: true });
    } else if (tramo) {
      map.fitBounds(tramo.linea, { padding: [48, 48], maxZoom: 12, animate: true });
    }
  }, [tramo, territorio, seleccion, map]);
  return null;
}

function Punto({ position, color, titulo, detalle }) {
  return (
    <CircleMarker center={position} radius={10} pathOptions={{ color: '#fff', weight: 3, fillColor: color, fillOpacity: 1 }}>
      <Tooltip><strong>{titulo}</strong><br />{detalle}</Tooltip>
    </CircleMarker>
  );
}

function SeguimientoZoom({ onCambio }) {
  useMapEvents({ zoomend: evento => onCambio(evento.target.getZoom()) });
  return null;
}

const NOMBRE_CAPA_RIEGO = 'Canales y agricultura regional OSM';

function CapasMapa({ onEstado }) {
  const [visible, setVisible] = useState(false);
  useMapEvents({
    overlayadd: evento => {
      if (evento.name === NOMBRE_CAPA_RIEGO) setVisible(true);
    },
    overlayremove: evento => {
      if (evento.name === NOMBRE_CAPA_RIEGO) setVisible(false);
    },
  });

  return (
    <LayersControl position="topright">
      <LayersControl.Overlay checked name="Subcuencas del Mapocho (DGA)">
        <GeoJSON
          data={subcuencasMapocho}
          pane="subcuencas"
          interactive={false}
          attribution='<a href="https://www.arcgis.com/home/item.html?id=bfa1bb1135ef40478563232431cad838">Subcuencas DGA / MOP</a>'
          style={entidad => ({
            color: entidad.properties.COD_SUBC === '0572' ? '#a8c9f3' : '#b5dec5',
            weight: 2,
            fillOpacity: 0.14,
            dashArray: '6 4',
          })}
        />
      </LayersControl.Overlay>
      <LayersControl.Overlay name={NOMBRE_CAPA_RIEGO}>
        <LayerGroup>{visible && <CapaRiegoOSM onEstado={onEstado} />}</LayerGroup>
      </LayersControl.Overlay>
    </LayersControl>
  );
}

function CapaRiegoOSM({ onEstado }) {
  const map = useMap();
  const [datos, setDatos] = useState({ canales: [], regadios: [] });

  useEffect(() => {
    let activo = true;
    let controlador;
    let temporizador;
    let ultimaVista;
    const cargar = async () => {
      const zoom = map.getZoom();
      if (zoom < 10) {
        controlador?.abort();
        ultimaVista = undefined;
        onEstado({ tipo: 'info', texto: 'Acerca el mapa para cargar canales y regadíos OSM.' });
        return;
      }
      const limites = map.getBounds();
      const ancho = limites.getEast() - limites.getWest();
      const alto = limites.getNorth() - limites.getSouth();
      if (ancho > 2.5 || alto > 2.5) {
        controlador?.abort();
        ultimaVista = undefined;
        onEstado({ tipo: 'info', texto: 'Acerca el mapa para consultar una zona más detallada.' });
        return;
      }
      // Redondea hacia afuera para cubrir la vista y reutilizar consultas cercanas.
      const inferior = valor => Math.floor(valor * 20) / 20;
      const superior = valor => Math.ceil(valor * 20) / 20;
      const redondear = ancho <= 2.4 && alto <= 2.4;
      const parametros = new URLSearchParams({
        sur: redondear ? inferior(limites.getSouth()) : limites.getSouth(),
        oeste: redondear ? inferior(limites.getWest()) : limites.getWest(),
        norte: redondear ? superior(limites.getNorth()) : limites.getNorth(),
        este: redondear ? superior(limites.getEast()) : limites.getEast(),
        zoom: 10,
      });
      const vista = parametros.toString();
      if (vista === ultimaVista) return;
      ultimaVista = vista;
      controlador?.abort();
      const solicitud = new AbortController();
      controlador = solicitud;
      onEstado({ tipo: 'cargando', texto: 'Consultando canales y regadíos de OpenStreetMap…' });
      try {
        const respuesta = await fetch(`/api/riego-osm?${parametros}`, { signal: solicitud.signal });
        const resultado = await respuesta.json();
        if (!respuesta.ok) throw new Error(resultado.error || 'No se pudo cargar la capa regional.');
        if (!activo || solicitud.signal.aborted) return;
        setDatos(resultado);
        onEstado({ tipo: 'ok', texto: `${resultado.canales.length} canales/acequias · ${resultado.regadios.length} superficies agrícolas en la zona` });
      } catch (error) {
        if (activo && !solicitud.signal.aborted) {
          ultimaVista = undefined;
          onEstado({ tipo: 'error', texto: error.message });
        }
      }
    };
    const programar = () => {
      clearTimeout(temporizador);
      temporizador = setTimeout(cargar, 450);
    };
    map.on('moveend zoomend', programar);
    programar();
    return () => {
      activo = false;
      clearTimeout(temporizador);
      controlador?.abort();
      map.off('moveend zoomend', programar);
      onEstado(null);
    };
  }, [map, onEstado]);

  return <>
    {datos.regadios.map(regadio => (
      <Polygon key={regadio.id} positions={regadio.poligono} interactive={true}
        pathOptions={{ color: '#b8d77b', weight: 1, opacity: .65, fillColor: '#7eaa4d', fillOpacity: .16 }}>
        <Tooltip sticky><strong>{regadio.nombre}</strong><br />Agricultura OSM{regadio.cultivo ? ` · ${regadio.cultivo}` : ''}<br />No certifica riego</Tooltip>
      </Polygon>
    ))}
    {datos.canales.map(canal => (
      <Polyline key={canal.id} positions={canal.linea} interactive={true} smoothFactor={0.2}
        pathOptions={{ color: '#45c7dc', weight: canal.tipo === 'canal' ? 3 : 2, opacity: .9, dashArray: canal.tipo === 'ditch' ? '3 5' : null }}>
        <Tooltip sticky><strong>{canal.nombre}</strong><br />{canal.tipo === 'canal' ? 'Canal' : 'Acequia o zanja'} · OpenStreetMap<br />Conectividad no verificada</Tooltip>
      </Polyline>
    ))}
  </>;
}

function FlechasFlujo({ tramo, zoom, seleccionado }) {
  if (tramo.contexto || tramo.linea.length < 2) return null;
  const cantidad = seleccionado ? (zoom >= 12 ? 9 : 6) : (zoom >= 11 ? 3 : 2);
  const puntos = Array.from({ length: cantidad }, (_, indice) => {
    const posicion = Math.floor(((indice + 1) / (cantidad + 1)) * (tramo.linea.length - 2));
    const desde = tramo.linea[posicion];
    const hacia = tramo.linea[posicion + 1];
    const angulo = Math.atan2(
      (hacia[1] - desde[1]) * Math.cos(desde[0] * Math.PI / 180),
      hacia[0] - desde[0],
    ) * 180 / Math.PI;
    const punto = [(desde[0] + hacia[0]) / 2, (desde[1] + hacia[1]) / 2];
    const icono = divIcon({
      className: 'contenedor-flecha-flujo',
      html: `<span style="--giro:${angulo}deg"></span>`,
      iconSize: [20, 20],
      iconAnchor: [10, 10],
    });
    return <Marker key={`${tramo.id}-${indice}`} position={punto} icon={icono} interactive={false} />;
  });
  return puntos;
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
      <p>Elevaciones de modelo digital del terreno; son aproximadas y no representan la lámina real del agua. El caudal requiere una estación o aforo verificable.</p>
    </section>
  );
}

function Detalle({ tramo, limites, onCerrar }) {
  if (!tramo) return null;
  const estado = estadoTramo(tramo);
  const medicion = tramo.mediciones[0];
  const longitud = tramo.linea.slice(1).reduce((suma, punto, indice) => suma + distanciaMapa(tramo.linea[indice], punto), 0);
  return (
    <section className="detalle" id="detalle-tramo" aria-labelledby="titulo-tramo">
      <div className="detalle-cabecera">
        <div>
          <span className="tipo">{tramo.tipo === 'canal' ? 'Canal de riego' : tramo.tipo === 'estero' ? 'Estero tributario' : 'Curso natural'}</span>
          <h2 id="titulo-tramo">{tramo.nombre}</h2>
        </div>
        <button className="boton-icono" aria-label="Cerrar detalle" onClick={onCerrar}><Icono tipo="cerrar" /></button>
      </div>

      <div className="pill-grande" style={{ '--estado': estado.color }}><i />{estado.nombre}</div>
      {!tramo.contexto && <div className="flujo-detalle">
        <span className="flujo-simbolo">↟</span>
        <div><small>Llega desde</small><strong>{tramo.desdeNombre || 'Origen del evento'}</strong></div>
        <i />
        <div><small>Fluye hacia</small><strong>{tramo.haciaNombres?.join(' · ') || (tramo.tipo === 'río' ? 'Aguas abajo / Pacífico' : 'Zona de riego terminal')}</strong></div>
        <span className="flujo-simbolo">↓</span>
      </div>}
      <div className="metadatos">
        <div><span>Comunas</span><strong>{tramo.comunas.join(' · ')}</strong></div>
        <div><span>Evidencia</span><strong>{tramo.evidencia === 'inferencia' ? 'Conexión hidrológica modelada' : tramo.mediciones.length ? 'Medición cargada' : 'Sin muestra específica'}</strong></div>
        <div><span>Trazado</span><strong>{tramo.evidenciaGeometria === 'OSM' ? 'Eje hidrográfico OpenStreetMap' : 'Dibujo aproximado'}</strong></div>
        <div><span>Extensión modelada</span><strong>{numero(longitud)} km</strong></div>
        {tramo.contexto && <div><span>Relación</span><strong>{tramo.tipo === 'canal' ? 'Canal principal de contexto' : 'Estero de contexto'}; sin conexión verificada al evento</strong></div>}
      </div>

      {tramo.mediciones.length > 0 ? (
        <div className="mediciones">
          <div className="subtitulo"><h3>Medición de agua</h3><span>{fecha(medicion.fecha)}</span></div>
          {tramo.mediciones.map((m, indice) => {
            const limite = limites[m.metal];
            const porcentaje = Math.min((m.valor / limite) * 100, 100);
            return (
              <div className="medicion" key={`${m.metal}-${indice}`}>
                <div className="medicion-valores">
                  <div><strong>{numero(m.valor)}</strong><small> mg/L {m.metal}</small></div>
                  <span>{numero(m.valor / limite)}× el límite</span>
                </div>
                <div className="barra"><i style={{ width: `${porcentaje}%` }} /><b style={{ left: `${Math.min((limite / Math.max(m.valor, limite)) * 100, 100)}%` }} /></div>
                <div className="escala"><span>0</span><span>Límite: {numero(limite)} mg/L</span></div>
                <p className="fuente">{m.fuente}</p>
                <p className="fuente">Referencia de riego: NCh 1333. Informe original y punto exacto de muestreo pendientes de verificación.</p>
              </div>
            );
          })}
        </div>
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

      <div className="subtitulo"><h3>Ruta del agua</h3><Icono tipo="ruta" size={18} /></div>
      <Ruta tramo={tramo} />
      <PerfilLongitudinal tramo={tramo} />

      {tramo.bocatomaCerrada && <p className="nota-cierre">Bocatoma reportada cerrada el {fecha(tramo.bocatomaCerrada)}. Confirmar el estado operativo actual antes de usar esta información.</p>}
    </section>
  );
}

function ResultadoTerritorial({ resultado, onTramo }) {
  if (!resultado) return null;
  const nivel = ['implicacion_posible_medicion', 'incidente_verificado'].includes(resultado.resultado)
    ? {
        clase: 'nivel-critico',
        numero: '1',
        etiqueta: 'PRECAUCIÓN ALTA',
        respuesta: resultado.resultado === 'incidente_verificado' ? 'Incidente bajo fiscalización' : 'Excedencia registrada en la red asociada',
        simbolo: '!',
        accion: resultado.resultado === 'incidente_verificado'
          ? 'Solicita trazabilidad y resultados oficiales de agua, suelo o cultivo vinculados al incidente y a tu predio.'
          : 'Pide trazabilidad y análisis verificable antes de consumir el producto.',
      }
    : resultado.resultado === 'implicacion_posible'
      ? {
          clase: 'nivel-precaucion',
          numero: '2',
          etiqueta: 'VERIFICAR',
          respuesta: 'Conexión potencial en la zona',
          simbolo: '?',
          accion: 'Confirma el agua usada, el predio y la fecha exactos de la cosecha.',
        }
      : {
          clase: 'nivel-indeterminado',
          numero: '3',
          etiqueta: 'ZONA SIN ALERTA CONOCIDA',
          respuesta: 'No se detecta vínculo con la red afectada',
          simbolo: '✓',
          accion: 'Confirma la fuente de riego y la trazabilidad de tu cosecha con el productor.',
        };
  return (
    <section className={`resultado-territorial ${nivel.clase}`} aria-live="polite">
      <div className="veredicto-visual">
        <span className="veredicto-simbolo" aria-hidden="true">{nivel.simbolo}</span>
        <div>
          <span>{nivel.etiqueta}</span>
          <strong>{nivel.respuesta}</strong>
        </div>
      </div>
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
              <i style={{ background: ESTADOS[tramo.estado].color }} />{tramo.nombre}
            </button>
          ))}
        </div>
      )}
      <p>La consulta usa la comuna y la red hídrica disponible. El abastecimiento de cada predio sigue pendiente de verificación.</p>
      <p className="recomendacion"><b>Qué hacer ahora:</b> {nivel.accion}</p>
      <small>Confianza {resultado.confianza} · Este resultado orienta la verificación; no reemplaza análisis sanitario de agua, suelo o cultivo.</small>
    </section>
  );
}

function BotonTramo({ tramo, activo, onClick }) {
  const estado = estadoTramo(tramo);
  return (
    <button className="tramo" aria-pressed={activo} onClick={onClick}>
      <span className="indicador" style={{ '--estado': estado.color }} />
      <div><strong>{tramo.nombre}</strong><small>{tramo.tipo} · {tramo.comunas[0]}</small></div>
      <span className="estado" style={{ '--estado': estado.color }}>{estado.nombre}</span>
    </button>
  );
}

function App() {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState(false);
  const [texto, setTexto] = useState('');
  const [filtro, setFiltro] = useState('todos');
  const [id, setId] = useState(null);
  const [seleccion, setSeleccion] = useState(0);
  const [consulta, setConsulta] = useState('');
  const [territorio, setTerritorio] = useState(null);
  const [consultando, setConsultando] = useState(false);
  const [errorConsulta, setErrorConsulta] = useState('');
  const [zoomMapa, setZoomMapa] = useState(10);
  const [estadoRiego, setEstadoRiego] = useState(null);

  useEffect(() => {
    fetch('/datos/mapa.json').then(r => { if (!r.ok) throw new Error('API no disponible'); return r.json(); })
      .then(resultado => { setDatos(resultado); setId(resultado.tramos.find(t => t.estado === 'rojo')?.id || resultado.tramos[0]?.id); })
      .catch(() => setError(true));
  }, []);

  const resultados = useMemo(() => datos?.tramos.filter(t =>
    norm(`${t.nombre} ${t.comunas.join(' ')}`).includes(norm(texto))) || [], [datos, texto]);
  const lista = filtro === 'todos' ? resultados : resultados.filter(t => coincideEstado(t, filtro));

  function enfocarTramo(tramo) {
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

  async function consultarTerritorio(evento) {
    evento.preventDefault();
    const valor = consulta.trim();
    if (valor.length < 2) {
      setErrorConsulta('Ingresa una ciudad o comuna.');
      return;
    }
    setTerritorio(null);
    setConsultando(true);
    setErrorConsulta('');
    try {
      const respuesta = await fetch(`/api/consulta-territorial?q=${encodeURIComponent(valor)}`);
      const resultado = await respuesta.json();
      if (resultado.error) throw new Error(resultado.error);
      if (!respuesta.ok && !resultado.resultado) throw new Error(resultado.errorUbicacion || 'No se pudo realizar la consulta.');
      setTerritorio(resultado);
      if (resultado.tramos[0]) setId(resultado.tramos[0].id);
    } catch (err) {
      setErrorConsulta(err.message);
    } finally {
      setConsultando(false);
    }
  }

  if (error) return <div className="pantalla-estado"><Icono tipo="alerta" size={34} /><h1>No se pudo cargar el mapa</h1><p>Vuelve a intentar cargar la red hídrica.</p><button onClick={() => location.reload()}>Reintentar</button></div>;
  if (!datos) return <div className="pantalla-estado"><span className="cargador" /><p>Cargando red hídrica…</p></div>;

  const sel = datos.tramos.find(t => t.id === id);
  const estados = estadosDisponibles(datos.tramos);

  return (
    <main className={sel ? "visor con-detalle" : "visor"}>
      <header className="cabecera">
        <a className="marca" href="/"><span><Icono tipo="agua" size={25} /></span><div><b>Vigía Hídrico</b><small>Cuenca del Mapocho · Prototipo</small></div></a>
        <div className="cabecera-acciones">
          <NavegacionVisor pagina="mapa" />
          <div className="estado-sistema"><i />Actualizado {fecha(datos.ultimaMedicion)}</div>
          <a className="enlace-aporte" href="/aporte">Hacer un aporte</a>
        </div>
      </header>

      <section className="consulta-principal" aria-labelledby="etiqueta-consulta">
        <form className="consulta-territorial" onSubmit={consultarTerritorio}>
          <label id="etiqueta-consulta" htmlFor="consulta-comuna">Consulta de antecedentes de riego</label>
          <div className="consulta-campo">
            <input id="consulta-comuna" value={consulta} onChange={e => setConsulta(e.target.value)} placeholder="Ingresa comuna, ej. Tiltil" autoComplete="address-level2" maxLength="80" />
            <button type="submit" disabled={consultando}>{consultando ? 'Consultando…' : 'Consultar'}</button>
          </div>
          {errorConsulta && <p className="error-consulta" role="alert">{errorConsulta}</p>}
        </form>
        {territorio && <div className="respuesta-consulta" tabIndex={0} role="region" aria-label="Resultado de la consulta de riego">
          <ResultadoTerritorial resultado={territorio} onTramo={seleccionarTramo} />
        </div>}
      </section>

      <div className="espacio-mapa">
        <section className="contenido-mapa" id="mapa" tabIndex={-1} aria-labelledby="titulo-mapa">
          <div className="mapa-barra">
            <h2 id="titulo-mapa">Cuenca del Mapocho</h2>
            <div className="mapa-acciones">
              <a className="enlace-listado" href="#listado">Tramos</a>
              {sel && <a className="enlace-listado" href="#detalle-tramo">Detalle</a>}
              <details className="leyenda-desplegable">
                <summary>Leyenda</summary>
                <div className="leyenda-mapa"><span><i className="limite-subcuenca alto" />Mapocho Alto</span><span><i className="limite-subcuenca bajo" />Mapocho Bajo</span><span><i className="linea-medida" />{ESTADOS.rojo.nombre}</span><span><i className="linea-potencial" />{ESTADOS.naranjo.nombre}</span><span><i className="linea-estero" />{ESTADOS.gris.nombre}</span>{estados.some(([clave]) => clave === 'incidente') && <span><i className="linea-medida" />{ESTADO_INCIDENTE.nombre}</span>}<span><b className="flecha-leyenda">➜</b>Dirección del flujo</span></div>
              </details>
            </div>
          </div>
          <div className="lienzo-mapa">
          <MapContainer center={[-33.50, -70.95]} zoom={10} className="mapa" zoomControl={true}>
            <ScaleControl position="bottomleft" imperial={false} maxWidth={120} />
            <SeguimientoZoom onCambio={setZoomMapa} />
            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" maxZoom={19} className="capa-mapa-limpio" attribution="© contribuidores de OpenStreetMap" />
            <Pane name="subcuencas" style={{ zIndex: 350 }} />
            <CapasMapa onEstado={setEstadoRiego} />
            {datos.tramos.map(t => (
              <Polyline key={`halo-${t.id}`} positions={t.linea} smoothFactor={1} interactive={false} pathOptions={{ color: '#071a1d', weight: t.tipo === 'río' ? 15 : 13, opacity: .82 }} />
            ))}
            {datos.tramos.map(t => (
              <Polyline key={t.id} positions={t.linea} smoothFactor={1} eventHandlers={{ click: () => enfocarTramo(t.id) }}
                pathOptions={{ color: t.contexto ? '#9db9c0' : ESTADOS[t.estado].color, weight: t.contexto ? 3 : t.id === id ? 8 : t.tipo === 'río' ? 6 : 5, opacity: t.contexto ? .88 : 1, dashArray: t.contexto ? '2 5' : t.estado === 'naranjo' ? '10 8' : t.tipo === 'canal' ? '5 6' : null }}>
                <Tooltip sticky permanent={zoomMapa >= 11 && t.id === id} direction="center" className="etiqueta-rio">
                  <strong>{t.nombre}</strong><br />{zoomMapa >= 11 ? estadoTramo(t).nombre : ''}
                </Tooltip>
              </Polyline>
            ))}
            {datos.tramos.map(t => <FlechasFlujo key={`flujo-${t.id}`} tramo={t} zoom={zoomMapa} seleccionado={t.id === id} />)}
            {zoomMapa >= 11 && datos.tramos.flatMap(t => t.mediciones.map((medicion, indice) => (
              <CircleMarker key={`${t.id}-medicion-${indice}`} center={t.linea[Math.floor(t.linea.length / 2)]} radius={7}
                pathOptions={{ color: '#fff', weight: 2, fillColor: '#be2433', fillOpacity: 1 }}>
                <Tooltip><strong>Tramo con medición · ubicación aproximada</strong><br />{medicion.metal}: {numero(medicion.valor)} mg/L<br />{fecha(medicion.fecha)}</Tooltip>
              </CircleMarker>
            )))}
            {datos.origenes.map(origen => (
              <Punto key={origen.id} position={origen.pos} color="#b7272e" titulo={origen.nombre} detalle={`${origen.evento || 'Origen del evento'} · hacia ${origen.destino}`} />
            ))}
            {datos.destinos.map(destino => (
              <Punto key={destino.nombre} position={destino.pos} color="#126b82" titulo={destino.nombre} detalle="Destino final del sistema" />
            ))}
            {territorio?.ubicacion && territorio?.distanciaRiesgo && (
              <Polyline positions={[territorio.ubicacion.pos, territorio.distanciaRiesgo.punto]} interactive={false} pathOptions={{ color: '#375f65', weight: 2, opacity: .75, dashArray: '4 7' }} />
            )}
            {territorio?.ubicacion && (
              <Punto position={territorio.ubicacion.pos} color="#157d88" titulo={territorio.ubicacion.nombre} detalle={territorio.distanciaRiesgo ? `${numero(territorio.distanciaRiesgo.km)} km al trazado de riesgo más cercano` : 'Zona consultada'} />
            )}
            <Enfocar tramo={sel} territorio={territorio} seleccion={seleccion} />
          </MapContainer>
          {estadoRiego && <div className={`estado-riego ${estadoRiego.tipo}`} role="status"><i />{estadoRiego.texto}</div>}
          </div>
          <div className="aviso-mapa"><Icono tipo="ruta" size={17} /><span>Rojo indica una excedencia registrada; naranja hacia aguas abajo representa conectividad potencial, <b>no contaminación confirmada</b>.</span></div>
          <p className="aviso-mapa">Los límites de la DGA muestran hacia dónde drena el terreno. La superficie regada por cada canal aún está por verificar.</p>
        </section>
        <aside className="panel" id="red-hidrica">
          <div className="lista-cabecera" id="listado"><h2>Red hídrica</h2><a className="enlace-mapa" href="#mapa">Volver al mapa</a></div>

          <div className="busqueda-tramos">
            <div className="busqueda-controles">
              <label className="buscador"><Icono tipo="buscar" size={18} /><input id="buscar-tramo" aria-label="Buscar comuna o tramo" placeholder="Buscar comuna o tramo" value={texto} onChange={e => setTexto(e.target.value)} /></label>
              <span className="contador-tramos" role="status">{lista.length} {lista.length === 1 ? 'tramo' : 'tramos'}</span>
            </div>
            {texto.trim() && (
              <section className="coincidencias" aria-label="Resultados de búsqueda">
                <div className="coincidencias-cabecera">
                  <span role="status">{resultados.length === 0
                    ? 'No encontramos coincidencias. Prueba con otra comuna o canal.'
                    : `${resultados.length} ${resultados.length === 1 ? 'coincidencia' : 'coincidencias'}`}</span>
                  <button type="button" onClick={() => {
                    setTexto('');
                    document.getElementById('buscar-tramo').focus();
                  }}>Limpiar búsqueda</button>
                </div>
                {resultados.length > 0 && <div className="coincidencias-lista">
                  {resultados.map(t => <BotonTramo key={t.id} tramo={t} activo={t.id === id} onClick={() => {
                    enfocarTramo(t.id);
                    setTexto('');
                    document.getElementById('mapa').focus();
                  }} />)}
                </div>}
              </section>
            )}
          </div>
          <div className="filtros" aria-label="Filtrar por estado">
            {[['todos', 'Todos'], ...estados].map(([valor, etiqueta]) => <button key={valor} aria-pressed={filtro === valor} className={filtro === valor ? 'seleccionado' : ''} onClick={() => setFiltro(valor)}>{etiqueta}</button>)}
          </div>

          <div className="lista">
            {lista.map(t => <BotonTramo key={t.id} tramo={t} activo={t.id === id} onClick={() => seleccionarTramo(t.id)} />)}
            {!lista.length && <p className="sin-resultados">No hay tramos para este filtro.</p>}
          </div>

          <section className="introduccion">
            <span className="eyebrow">Monitoreo territorial</span>
            <h1>Seguimiento de la red de agua</h1>
            <p>Mediciones disponibles y rutas potenciales de propagación desde el evento de origen.</p>
          </section>

          <section className="resumen" aria-label="Resumen de la red">
            {estados.map(([clave, etiqueta]) => (
              <article key={clave} className={clave === 'naranjo' ? 'resumen-alerta' : undefined}>
                <span>{etiqueta}</span><strong>{datos.tramos.filter(t => coincideEstado(t, clave)).length}</strong>
              </article>
            ))}
          </section>

          <section className="advertencia"><Icono tipo="alerta" size={18} /><p><strong>No es una evaluación sanitaria.</strong> Los trazados son aproximados y la ausencia de datos no implica seguridad.</p></section>
        </aside>

        <Detalle tramo={sel} limites={datos.limites} onCerrar={() => setId(null)} />
      </div>
    </main>
  );
}

function PaginaNoticias() {
  return (
    <main className="pagina-aporte pagina-noticias">
      <header className="cabecera">
        <a className="marca" href="/"><span><Icono tipo="agua" size={25} /></span><div><b>Vigía Hídrico</b><small>Cuenca del Mapocho · Prototipo</small></div></a>
        <NavegacionVisor pagina="noticias" />
      </header>
      <NoticiasMapocho />
    </main>
  );
}

const ruta = window.location.pathname.replace(/\/$/, '');
const paginas = { '/aporte': <PaginaAporte />, '/noticias': <PaginaNoticias /> };
if (ruta === '/noticias') document.title = 'Noticias de la causa Mapocho | Vigía Hídrico';
createRoot(document.getElementById('root')).render(paginas[ruta] ?? <App />);
