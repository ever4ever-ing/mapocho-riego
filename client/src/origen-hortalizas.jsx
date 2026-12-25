import { CircleMarker, MapContainer, Popup, TileLayer } from 'react-leaflet';
import { AccesoEmpresas, EditarFicha } from './edicion-empresa.jsx';
import { ActualizacionesAgua } from './mediciones-agua.jsx';
import { useEffect, useState } from 'react';
import { regionesChile } from '../../compartido/territorio-chile.js';

function MapaComunaCultivo({ comuna, region }) {
  const [abierto, setAbierto] = useState(false);
  const [ubicacion, setUbicacion] = useState(null);
  const [mensaje, setMensaje] = useState('');

  useEffect(() => {
    if (!abierto) return;
    const controlador = new AbortController();
    const params = new URLSearchParams({ q: `${comuna}, ${region}` });

    async function ubicar() {
      setMensaje('Buscando la comuna…');
      setUbicacion(null);
      try {
        const respuesta = await fetch(`/api/consulta-territorial?${params}`, { signal: controlador.signal });
        if (!respuesta.ok) throw new Error();
        const datos = await respuesta.json();
        if (controlador.signal.aborted) return;
        setUbicacion(datos.ubicacion ?? null);
        setMensaje(datos.ubicacion ? '' : 'No se encontró la comuna en el mapa.');
      } catch {
        if (!controlador.signal.aborted) setMensaje('No se pudo cargar la ubicación. Cierra el mapa y vuelve a abrirlo para reintentar.');
      }
    }

    ubicar();
    return () => controlador.abort();
  }, [abierto, comuna, region]);

  return (
    <div className="mapa-cultivo">
      <button type="button" className="origen-editar" aria-expanded={abierto} onClick={() => setAbierto(!abierto)}>
        {abierto ? 'Cerrar mapa' : 'Ver comuna en el mapa'}
      </button>
      {abierto && (
        <>
          {mensaje && <p role="status">{mensaje}</p>}
          {ubicacion && (
            <>
              <p>Ubicación aproximada en {comuna}, {region}. El punto representa la comuna de cultivo.</p>
              <MapContainer center={ubicacion.pos} zoom={11} scrollWheelZoom={false} className="mapa-cultivo-lienzo">
                <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" maxZoom={19} attribution="© contribuidores de OpenStreetMap" />
                <CircleMarker center={ubicacion.pos} radius={9} pathOptions={{ color: '#fff', weight: 3, fillColor: '#267447', fillOpacity: 1 }}>
                  <Popup>{comuna}, {region}</Popup>
                </CircleMarker>
              </MapContainer>
            </>
          )}
        </>
      )}
    </div>
  );
}

export function FormularioOrigen() {
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [folio, setFolio] = useState('');
  const [region, setRegion] = useState('');
  const comunas = regionesChile.find(opcion => opcion.nombre === region)?.comunas ?? [];

  async function enviar(evento) {
    evento.preventDefault();
    if (enviando) return;

    const datos = Object.fromEntries(new FormData(evento.currentTarget));
    datos.declaraOrigen = datos.declaraOrigen === 'on';
    setEnviando(true);
    setError('');

    try {
      const respuesta = await fetch('/solicitudes-origen', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datos),
      });
      const resultado = await respuesta.json();
      if (!respuesta.ok || !resultado.folio) {
        setError(resultado.error || 'No pudimos guardar la solicitud. Inténtalo de nuevo.');
        return;
      }
      setFolio(resultado.folio);
    } catch {
      setError('No pudimos confirmar el envío. Revisa tu conexión e inténtalo de nuevo.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <section className="origen-contenido origen-solicitud" aria-labelledby="origen-titulo">
      <div className="origen-intro">
        <h1 id="origen-titulo">Regístrate</h1>
        <p>Si vendes hortalizas, inscríbete y declara dónde se cultivaron para solicitar la certificación de su origen.</p>
        <a className="enlace-aporte" href="/cultivos-verificados">Ver directorio de vendedores</a>
      </div>
      {folio ? (
        <div className="origen-formulario" role="status" tabIndex={-1} ref={nodo => nodo?.focus()}>
          <h2>Solicitud recibida</h2>
          <p>Guarda este folio para identificar tu solicitud.</p>
          <strong className="origen-folio">{folio}</strong>
        </div>
      ) : (
        <form className="origen-formulario" onSubmit={enviar}>
          <fieldset disabled={enviando}>
            <legend>Datos de contacto</legend>
            <label>Nombre de la persona o negocio
              <input name="vendedor" maxLength={150} required />
            </label>
            <label>Correo electrónico
              <input name="correo" type="email" autoComplete="email" maxLength={254} required />
            </label>
            <label>Instagram (opcional)
              <input name="instagram" placeholder="@usuario" maxLength={31} autoCapitalize="none" spellCheck={false} />
            </label>
          </fieldset>
          <fieldset disabled={enviando}>
            <legend>Datos del cultivo</legend>
            <label>Hortalizas que vendes
              <textarea name="hortalizas" rows={3} maxLength={500} required />
            </label>
            <label>Nombre del predio o sector de cultivo
              <input name="predio" maxLength={150} required />
            </label>
            <div className="origen-ubicacion">
              <label>Región de cultivo
                <select name="region" value={region} onChange={evento => setRegion(evento.target.value)} required>
                  <option value="">Selecciona una región</option>
                  {regionesChile.map(({ nombre }) => <option key={nombre}>{nombre}</option>)}
                </select>
              </label>
              <label>Comuna de cultivo
                <select key={region} name="comuna" defaultValue="" disabled={!region} required>
                  <option value="">{region ? 'Selecciona una comuna' : 'Selecciona primero la región'}</option>
                  {comunas.map(nombre => <option key={nombre}>{nombre}</option>)}
                </select>
              </label>
            </div>
          </fieldset>
          <label className="origen-declaracion">
            <input type="checkbox" name="declaraOrigen" required disabled={enviando} />
            Declaro que los datos ingresados corresponden al lugar donde se cultivaron estas hortalizas.
          </label>
          {error && <p role="alert" className="origen-error">{error}</p>}
          <button type="submit" disabled={enviando}>{enviando ? 'Enviando…' : 'Enviar solicitud'}</button>
        </form>
      )}
    </section>
  );
}

function normalizarBusqueda(texto) {
  return texto.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
}

export function CultivosVerificados({ administracion = false }) {
  const [busqueda, setBusqueda] = useState('');
  const [registros, setRegistros] = useState(null);
  const [error, setError] = useState(false);
  const [autorizado, setAutorizado] = useState(false);
  const [editando, setEditando] = useState(null);
  const [guardado, setGuardado] = useState(false);

  function cambiarAcceso(permitido) {
    setAutorizado(permitido);
    if (!permitido) setEditando(null);
  }

  function guardarFicha(ficha) {
    setRegistros(actuales => actuales.map(registro => registro.id === ficha.id ? ficha : registro));
    setEditando(null);
    setGuardado(true);
  }

  useEffect(() => {
    if (administracion && !autorizado) {
      setRegistros(null);
      setError(false);
      setGuardado(false);
      return;
    }

    const controlador = new AbortController();

    async function cargar() {
      try {
        const respuesta = await fetch('/origenes-verificados', { signal: controlador.signal });
        if (!respuesta.ok) throw new Error('No se pudo cargar el listado.');
        const listado = await respuesta.json();
        setRegistros(administracion ? listado.filter(registro => registro.id) : listado);
      } catch {
        if (!controlador.signal.aborted) setError(true);
      }
    }

    cargar();
    return () => controlador.abort();
  }, [administracion, autorizado]);

  const terminos = normalizarBusqueda(busqueda).trim().split(/\s+/).filter(Boolean);
  const resultados = !administracion && terminos.length > 0
    ? registros?.filter(({ vendedor, hortalizas, predio, comuna, region, instagram }) => {
        const texto = normalizarBusqueda([vendedor, hortalizas, predio, comuna, region, instagram].join(' '));
        return terminos.every(termino => texto.includes(termino));
      })
    : registros;

  return (
    <section className="origen-contenido origen-directorio" aria-labelledby="verificados-titulo">
      <div className={administracion ? "origen-intro" : "origen-intro origen-intro-vendedores"}>
        <h1 id="verificados-titulo">{administracion ? 'Administración de empresas' : 'Directorio de vendedores'}</h1>
        {!administracion && (
          <>
            <p>Consulta los datos de contacto y origen disponibles. La inclusión en el directorio no certifica la inocuidad de los productos.</p>
            <a className="boton-volver" href="/registrate">Volver al formulario de registro</a>
          </>
        )}
      </div>
      {administracion && <AccesoEmpresas autorizado={autorizado} cambiarAcceso={cambiarAcceso} />}
      {administracion && <ActualizacionesAgua autorizado={autorizado} />}
      {(!administracion || autorizado) && <div className="origen-formulario origen-resultados">
        {guardado && <p role="status">Ficha guardada.</p>}
        {error && <p role="alert">No se pudo cargar el listado. Recarga la página para intentarlo de nuevo.</p>}
        {!error && registros === null && <p role="status">Cargando listado…</p>}
        {registros?.length === 0 && <p role="status">Aún no hay vendedores en el directorio.</p>}
        {!administracion && registros?.length > 0 && (
          <div className="origen-busqueda">
            <label>
              Buscar por empresa, Instagram, hortaliza o lugar de cultivo
              <input type="search" value={busqueda} onChange={evento => setBusqueda(evento.target.value)} />
            </label>
            <p role="status">
              {resultados.length === 0
                ? 'No se encontraron coincidencias.'
                : resultados.length === 1 ? '1 resultado' : `${resultados.length} resultados`}
            </p>
          </div>
        )}
        {resultados?.length > 0 && (
          <ul className="origen-listado">
            {resultados.map((registro) => (
              <li key={registro.id ?? JSON.stringify([registro.vendedor, registro.hortalizas, registro.comuna, registro.region])}>
                <div className="origen-resumen">
                  <div>
                    <h2>{registro.vendedor}</h2>
                    <p className="origen-listado-ubicacion">
                      {[registro.comuna, registro.region].filter(Boolean).join(' · ')}
                    </p>
                    {/^@?[a-z0-9._]{1,30}$/i.test(registro.instagram ?? '') && (
                      <a className="origen-instagram" href={`https://www.instagram.com/${registro.instagram.replace(/^@/, '')}/`}>
                        Instagram · @{registro.instagram.replace(/^@/, '')}
                      </a>
                    )}
                  </div>
                  <p className="origen-hortalizas">{registro.hortalizas}</p>
                  {administracion && editando !== registro.id && (
                    <button type="button" className="origen-editar" aria-label={`Editar ficha de ${registro.vendedor}`} onClick={() => {
                      setGuardado(false);
                      setEditando(registro.id);
                    }}>Editar ficha</button>
                  )}
                </div>
                {!administracion && (registro.comuna && registro.region
                  ? <MapaComunaCultivo key={JSON.stringify([registro.comuna, registro.region])} comuna={registro.comuna} region={registro.region} />
                  : <p className="mapa-cultivo">Ubicación de cultivo por confirmar.</p>
                )}
                {administracion && editando === registro.id && (
                  <EditarFicha registro={registro} guardar={guardarFicha} cancelar={() => setEditando(null)} />
                )}
                {registro.id && (
                  <details>
                    <summary>Ver ficha de origen</summary>
                    <dl className="origen-ficha">
                      {[
                        ['Nombre del predio o sector de cultivo', registro.predio],
                        ['Comuna de cultivo', registro.comuna],
                        ['Región de cultivo', registro.region],
                        ['Correo electrónico', registro.correo],
                      ].map(([etiqueta, valor]) => (
                        <div key={etiqueta}>
                          <dt>{etiqueta}</dt>
                          <dd>{valor ?? 'Sin antecedentes confirmados'}</dd>
                        </div>
                      ))}
                    </dl>
                  </details>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>}
    </section>
  );
}
