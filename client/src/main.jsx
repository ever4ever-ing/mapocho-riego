import { CultivosVerificados, FormularioOrigen } from './origen-hortalizas.jsx';
import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { divIcon, latLngBounds } from 'leaflet';
import { CircleMarker, GeoJSON, LayerGroup, LayersControl, MapContainer, Marker, Pane, Polygon, Polyline, ScaleControl, TileLayer, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import './estilos.css';
import { NavegacionVisor, NoticiasMapocho } from './noticias.jsx';
import rioMapochoGeoJSON from './rio-mapocho.geojson?raw';
import subcuencasMapocho from './subcuencas-mapocho.json';

// Región Metropolitana y cuencas vecinas, con margen costero en ambas desembocaduras.
const ZONA_MAPA = latLngBounds([-34.35, -72.05], [-32.4, -69.75]);

const ESTADOS = {
  rojo: { color: '#db3d3d', nombre: 'Excedencia medida' },
  naranjo: { color: '#e88927', nombre: 'Conexión potencial' },
  amarillo: { color: '#d2a51b', nombre: 'Seguimiento incompleto' },
  verde: { color: '#25846c', nombre: 'Sin excedencia detectada' },
  gris: { color: '#7c8c91', nombre: 'Sin datos' },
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
    ruta: 'M5 18a2 2 0 1 0 0 .1M19 6a2 2 0 1 0 0 .1M5 18c0-7 14-5 14-12',
    cerrar: 'm6 6 12 12M18 6 6 18',
  };
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={paths[tipo]} /></svg>;
}

function PaginaAporte() {
  return (
    <main className="pagina-aporte">
      <header className="cabecera">
        <a className="marca" href="/"><span><Icono tipo="agua" size={25} /></span><div><b>Mapocho Riego</b><small>Cuenca del Mapocho · Seguimiento</small></div></a>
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
          <p className="nota-aporte">Confirma los datos del destinatario con @deverlabs antes de transferir.</p>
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

const rioMapocho = JSON.parse(rioMapochoGeoJSON);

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
      <LayersControl.Overlay checked name="Cauce del río Mapocho (GeoJSON)">
        <GeoJSON
          data={rioMapocho}
          pane="cauce-mapocho"
          interactive={false}
          attribution="Cauce del Mapocho · GeoJSON aportado"
          style={{ color: '#00778b', weight: 2, opacity: 0.85, smoothFactor: 0.3, className: 'cauce-mapocho' }}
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
      if (!limites.overlaps(ZONA_MAPA)) {
        controlador?.abort();
        ultimaVista = undefined;
        onEstado({ tipo: 'info', texto: 'Desplaza el mapa hacia la zona de interés.' });
        return;
      }
      // Redondea hacia afuera para cubrir la vista y reutilizar consultas cercanas.
      const inferior = valor => Math.floor(valor * 20) / 20;
      const superior = valor => Math.ceil(valor * 20) / 20;
      const parametros = new URLSearchParams({
        sur: Math.max(inferior(limites.getSouth()), ZONA_MAPA.getSouth()),
        oeste: Math.max(inferior(limites.getWest()), ZONA_MAPA.getWest()),
        norte: Math.min(superior(limites.getNorth()), ZONA_MAPA.getNorth()),
        este: Math.min(superior(limites.getEast()), ZONA_MAPA.getEast()),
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

function DispersionMarina({ destino }) {
  const [latitud, longitud] = destino.pos;
  const contorno = [
    [0, 0], [.0018, -.005], [.0045, -.013], [.003, -.021],
    [-.001, -.024], [-.006, -.019], [-.0065, -.012], [-.0028, -.005],
  ];

  return (
    <LayerGroup>
      {[1, .72, .43].map((escala, indice) => (
        <Polygon key={escala} interactive={false}
          positions={contorno.map(([norte, este]) => [latitud + norte * escala, longitud + este * escala])}
          pathOptions={{
            stroke: false, fillColor: '#e88927', fillOpacity: [.14, .19, .26][indice],
          }} />
      ))}
    </LayerGroup>
  );
}

function FlechasFlujo({ tramo, zoom, seleccionado }) {
  if (tramo.contexto || tramo.tipo !== 'río' || tramo.evidenciaGeometria !== 'OSM' || tramo.linea.length < 2) return null;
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

function Detalle({ tramo, limites, onCerrar }) {
  if (!tramo) return null;
  const estado = estadoTramo(tramo);
  const medicion = tramo.mediciones[0];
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

      {tramo.bocatomaCerrada && <p className="nota-cierre">El visor registra un posible cierre de esta bocatoma de riego el {fecha(tramo.bocatomaCerrada)}. Fuente del cierre y estado operativo actual pendientes de confirmar.</p>}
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
      <details>
        <summary className="veredicto-visual">
          <span className="veredicto-simbolo" aria-hidden="true">{nivel.simbolo}</span>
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
                  <i style={{ background: ESTADOS[tramo.estado].color }} />{tramo.nombre}
                </button>
              ))}
            </div>
          )}
          <p>La consulta usa la comuna y la red hídrica disponible. El abastecimiento de cada predio sigue pendiente de verificación.</p>
          <p className="recomendacion"><b>Qué hacer ahora:</b> {nivel.accion}</p>
          <small>Confianza {resultado.confianza} · Este resultado orienta la verificación; no reemplaza análisis sanitario de agua, suelo o cultivo.</small>
        </div>
      </details>
    </section>
  );
}

function AvisoDeIngreso() {
  const aviso = useRef(null);

  useEffect(() => {
    aviso.current.showModal();
  }, []);

  return (
    <dialog ref={aviso} className="aviso-ingreso" aria-labelledby="mensaje-ingreso">
      <p id="mensaje-ingreso">Revisa el origen en el envase de tus verduras y consulta acá si son seguras.</p>
      <form method="dialog">
        <button>Cerrar</button>
      </form>
    </dialog>
  );
}

function App() {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState(false);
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
  const hayIncidentes = datos.tramos.some(t => estadoTramo(t) === ESTADO_INCIDENTE);

  return (
    <main className={sel ? "visor con-detalle" : "visor"}>
      <header className="cabecera">
        <a className="marca" href="/"><span><Icono tipo="agua" size={25} /></span><div><b>Mapocho Riego</b><small>Cuenca del Mapocho · Segumiento</small></div></a>
        <div className="cabecera-acciones">
          <NavegacionVisor pagina="mapa" />
          <div className="estado-sistema"><i />Actualizado {fecha(datos.ultimaMedicion)}</div>
          <a className="enlace-aporte" href="/aporte">Hacer un aporte</a>
        </div>
      </header>

      <AvisoDeIngreso />
      <section className="consulta-principal" aria-labelledby="etiqueta-consulta">
        <form className="consulta-territorial" onSubmit={consultarTerritorio}>
          <label id="etiqueta-consulta" htmlFor="consulta-comuna">Consulta de antecedentes de riego</label>
          <div className="consulta-campo">
            <input id="consulta-comuna" value={consulta} onChange={e => setConsulta(e.target.value)} placeholder="Ingresa comuna, ej. Tiltil" autoComplete="address-level2" maxLength="80" />
            <button type="submit" disabled={consultando}>{consultando ? 'Consultando…' : 'Consultar'}</button>
          </div>
          {errorConsulta && <p className="error-consulta" role="alert">{errorConsulta}</p>}
        </form>
        {territorio && <div className="respuesta-consulta" role="region" aria-label="Resultado de la consulta de riego">
          <ResultadoTerritorial resultado={territorio} onTramo={seleccionarTramo} />
        </div>}
      </section>

      <div className="espacio-mapa">
        <section className="contenido-mapa" id="mapa" tabIndex={-1} aria-labelledby="titulo-mapa">
          <div className="mapa-barra">
            <h2 id="titulo-mapa">Cuenca del Mapocho</h2>
            <div className="mapa-acciones">
              {sel && <a className="enlace-listado" href="#detalle-tramo">Detalle</a>}
              <details className="leyenda-desplegable">
                <summary>Leyenda</summary>
                <div className="leyenda-mapa"><span><i className="limite-subcuenca alto" />Mapocho Alto</span><span><i className="limite-subcuenca bajo" />Mapocho Bajo</span><span><i className="linea-medida" />{ESTADOS.rojo.nombre}</span><span><i className="linea-potencial" />{ESTADOS.naranjo.nombre}</span><span><i className="linea-estero" />{ESTADOS.gris.nombre}</span>{hayIncidentes && <span><i className="linea-medida" />{ESTADO_INCIDENTE.nombre}</span>}<span><b className="flecha-leyenda">➜</b>Sentido modelado del cauce</span>
                  <section className="cruce-subterraneo">
                    <strong>Fuentes del trazado</strong>
                    <p><a href="https://www.openstreetmap.org/relation/7548664">Mapocho</a> y <a href="https://www.openstreetmap.org/relation/7548612">Maipo</a> en OpenStreetMap. El tramo inicial del río San Francisco tiene un trazado aproximado.</p>
                    <p>Las flechas siguen el orden de las coordenadas. Las conexiones del modelo requieren validación hidrológica.</p>
                  </section>
                  <section className="cruce-subterraneo">
                    <strong>Cruce subterráneo documentado</strong>
                    <p>El canal El Carmen cruza por debajo del río Mapocho. Su bocatoma está aguas arriba del cruce y el tramo administrado llega al partidor de Colina y Batuco, en el km 26,8.</p>
                    <p>Ubicación exacta y trazado bajo el río pendientes de verificar.</p>
                    <a href="https://www.scmaipo.cl/canalistas/administracion-de-canales/">Sociedad del Canal de Maipo</a>
                  </section>
                </div>
              </details>
            </div>
          </div>
          <div className="lienzo-mapa">
          <MapContainer center={[-33.50, -70.95]} zoom={10} minZoom={9} maxBounds={ZONA_MAPA} maxBoundsViscosity={1} className="mapa" zoomControl={true}>
            <ScaleControl position="bottomleft" imperial={false} maxWidth={120} />
            <SeguimientoZoom onCambio={setZoomMapa} />
            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" maxZoom={19} bounds={ZONA_MAPA} noWrap keepBuffer={1} className="capa-mapa-limpio" attribution="© contribuidores de OpenStreetMap" />
            <Pane name="subcuencas" style={{ zIndex: 350 }} />
            <Pane name="cauce-mapocho" style={{ zIndex: 390, pointerEvents: 'none' }} />
            <CapasMapa onEstado={setEstadoRiego} />
            {datos.tramos.map(t => (
              <Polyline key={`halo-${t.id}`} positions={t.linea} smoothFactor={1} interactive={false} pathOptions={{ color: '#071a1d', weight: t.id === id ? 7 : 5, opacity: .65 }} />
            ))}
            {datos.tramos.map(t => (
              <Polyline key={t.id} positions={t.linea} smoothFactor={1} eventHandlers={{ click: () => enfocarTramo(t.id) }}
                pathOptions={{ color: t.contexto ? '#9db9c0' : ESTADOS[t.estado].color, weight: t.contexto ? 1.5 : t.id === id ? 5 : t.tipo === 'río' ? 3.5 : 2.5, opacity: t.contexto ? .88 : 1, dashArray: t.contexto ? '2 5' : t.estado === 'naranjo' ? '10 8' : t.tipo === 'canal' ? '5 6' : null }}>
                <Tooltip sticky permanent={zoomMapa >= 11 && t.id === id} direction="center" className="etiqueta-rio">
                  <strong>{t.nombre}</strong><br />{zoomMapa >= 11 ? estadoTramo(t).nombre : ''}
                </Tooltip>
              </Polyline>
            ))}
            {datos.tramos.filter(t => !t.contexto && t.tipo === 'río').map(t => (
              <Polyline key={`corriente-${t.id}`} positions={t.linea} interactive={false}
                pathOptions={{ className: 'corriente-rio', color: '#fff4df', weight: 1.5, opacity: .85, dashArray: '3 21' }} />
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
            {datos.destinos.filter(destino => destino.nombre === 'Desembocadura del Maipo').map(destino => (
              <DispersionMarina key={destino.nombre} destino={destino} />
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
          <div className="aviso-mapa"><Icono tipo="ruta" size={17} /><span>Rojo indica una excedencia registrada; naranja hacia aguas abajo representa conectividad potencial, <b>no contaminación confirmada</b>. El sombreado en el mar ilustra una posible dispersión cerca de la desembocadura del Maipo. Su alcance es ilustrativo.</span></div>
          <p className="aviso-mapa">La capa azul muestra el cauce del Mapocho según el GeoJSON aportado. Los límites de la DGA muestran hacia dónde drena el terreno. La superficie regada por cada canal aún está por verificar.</p>
        </section>
        <Detalle tramo={sel} limites={datos.limites} onCerrar={() => setId(null)} />
      </div>
    </main>
  );
}

function PaginaVisor({ pagina, children }) {
  return (
    <main className="pagina-aporte pagina-noticias">
      <header className="cabecera">
        <a className="marca" href="/"><span><Icono tipo="agua" size={25} /></span><div><b>Mapocho Riego</b><small>Cuenca del Mapocho · Prototipo</small></div></a>
        <NavegacionVisor pagina={pagina} />
      </header>
      {children}
    </main>
  );
}

const ruta = window.location.pathname.replace(/\/$/, '');
const paginas = { '/aporte': <PaginaAporte />, '/noticias': <PaginaVisor pagina="noticias"><NoticiasMapocho /></PaginaVisor>,
  '/origen-hortalizas': <PaginaVisor pagina="origen"><FormularioOrigen /></PaginaVisor>,
  '/cultivos-verificados': <PaginaVisor pagina="origen"><CultivosVerificados /></PaginaVisor>,
  '/admin': <PaginaVisor><CultivosVerificados administracion /></PaginaVisor> };
if (ruta === '/noticias') document.title = 'Noticias de la causa Mapocho | Mapocho Riego';
if (ruta === '/origen-hortalizas') document.title = 'Origen de las hortalizas | Mapocho Riego';
if (ruta === '' && /(?:^#|&)(?:confirmation_token|recovery_token|invite_token)=/.test(window.location.hash)) {
  window.location.replace('/admin' + window.location.hash);
}
if (ruta === '/admin') document.title = 'Administración de empresas | Mapocho Riego';
if (ruta === '/cultivos-verificados') document.title = 'Empresas y cultivos verificados | Mapocho Riego';
createRoot(document.getElementById('root')).render(paginas[ruta] ?? <App />);
