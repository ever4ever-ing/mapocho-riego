import catalogoOrigen from "./catalogo-origen.txt?raw";
import "./catalogo-origen.css";
import "./administracion.css";
import { RevisionSolicitudes } from "./revision-solicitudes.jsx";
import { CircleMarker, MapContainer, Popup, TileLayer } from 'react-leaflet';
import { AccesoEmpresas, EditarFicha } from './edicion-empresa.jsx';
import { ActualizacionesAgua } from './mediciones-agua.jsx';
import { useEffect, useState } from 'react';
import { regionesChile } from '../../compartido/territorio-chile.js';

export function MapaComunaCultivo({ comuna, region }) {
  const lugar = [comuna, region].filter(Boolean).join(', ');
  const tipo = comuna ? 'comuna' : 'región';
  const [abierto, setAbierto] = useState(false);
  const [ubicacion, setUbicacion] = useState(null);
  const [mensaje, setMensaje] = useState('');

  useEffect(() => {
    if (!abierto) return;
    const controlador = new AbortController();
    const params = new URLSearchParams({ q: lugar });

    async function ubicar() {
      setMensaje(`Buscando la ${tipo}…`);
      setUbicacion(null);
      try {
        const respuesta = await fetch(`/api/consulta-territorial?${params}`, { signal: controlador.signal });
        if (!respuesta.ok) throw new Error();
        const datos = await respuesta.json();
        if (controlador.signal.aborted) return;
        setUbicacion(datos.ubicacion ?? null);
        setMensaje(datos.ubicacion ? '' : `No se encontró la ${tipo} en el mapa.`);
      } catch {
        if (!controlador.signal.aborted) setMensaje('No se pudo cargar la ubicación. Cierra el mapa y vuelve a abrirlo para reintentar.');
      }
    }

    ubicar();
    return () => controlador.abort();
  }, [abierto, lugar, tipo]);

  return (
    <div className="mapa-cultivo">
      <button type="button" className="origen-editar" aria-expanded={abierto} onClick={() => setAbierto(!abierto)}>
        {abierto ? 'Cerrar mapa' : `Ver ${tipo} en el mapa`}
      </button>
      {abierto && (
        <>
          {mensaje && <p role="status">{mensaje}</p>}
          {ubicacion && (
            <>
              <p>Ubicación aproximada en {lugar}. El punto representa la {tipo} de cultivo.</p>
              <MapContainer center={ubicacion.pos} zoom={comuna ? 11 : 7} scrollWheelZoom={false} className="mapa-cultivo-lienzo">
                <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" maxZoom={19} attribution="© contribuidores de OpenStreetMap" />
                <CircleMarker center={ubicacion.pos} radius={9} pathOptions={{ color: '#fff', weight: 3, fillColor: '#267447', fillOpacity: 1 }}>
                  <Popup>{lugar}</Popup>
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
  const [seccion, setSeccion] = useState('solicitudes');
  const [revision, setRevision] = useState(0);
  const [busqueda, setBusqueda] = useState('');
  const [regionFiltro, setRegionFiltro] = useState('');
  const [registros, setRegistros] = useState(null);
  const [error, setError] = useState(false);
  const [autorizado, setAutorizado] = useState(false);
  const [editando, setEditando] = useState(null);
  const [guardado, setGuardado] = useState(false);

  function cambiarAcceso(permitido) {
    setAutorizado(permitido);
    if (!permitido) {
      setEditando(null);
      setSeccion('solicitudes');
    }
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

    setError(false);
    cargar();
    return () => controlador.abort();
  }, [administracion, autorizado, revision]);

  const terminos = normalizarBusqueda(busqueda).split(/\s+/).map(termino => termino.replace(/^@/, '')).filter(Boolean);
  const regiones = [...new Set(registros?.map(registro => registro.region).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, 'es'));
  const resultados = registros?.filter(registro => {
    const { vendedor, hortalizas, predio, comuna, region, instagram } = registro;
    const texto = normalizarBusqueda([vendedor, hortalizas, predio, comuna, region, instagram].join(' '));
    return (!regionFiltro || region === regionFiltro) && terminos.every(termino => texto.includes(termino));
  });

  return (
    <section className={administracion ? "origen-contenido origen-directorio panel-admin" : "origen-contenido origen-directorio catalogo-vendedores"} aria-labelledby="verificados-titulo">
      <div className={administracion ? "origen-intro" : "origen-intro origen-intro-vendedores"}>
        <h1 id="verificados-titulo">{administracion ? 'Administración' : 'Directorio de vendedores'}</h1>
        {administracion && (
          <p>{autorizado ? 'Gestiona solicitudes de origen y vendedores publicados.' : 'Inicia sesión para acceder al panel de Verdura Segura.'}</p>
        )}
        {!administracion && (
          <div className="directorio-acciones">
            <a className="enlace-aporte" href="/registrate">Regístrate como vendedor</a>
            <a className="enlace-aporte enlace-catalogo" href="/de-donde-vienen">¿De dónde vienen?</a>
          </div>
        )}
      </div>
      {administracion && <AccesoEmpresas autorizado={autorizado} cambiarAcceso={cambiarAcceso} />}
      {administracion && autorizado && (
        <>
          <nav className="panel-admin-nav" aria-label="Secciones de administración">
            {[
              ['solicitudes', 'Solicitudes pendientes'],
              ['empresas', 'Vendedores publicados'],
            ].map(([id, etiqueta]) => (
              <button key={id} type="button" aria-pressed={seccion === id}
                aria-controls={`admin-${id}`} onClick={() => setSeccion(id)}>{etiqueta}</button>
            ))}
          </nav>
          <div id="admin-solicitudes" hidden={seccion !== 'solicitudes'}>
            <RevisionSolicitudes alAprobar={() => setRevision(actual => actual + 1)} />
          </div>
        </>
      )}
      {(!administracion || autorizado) && <div className="origen-formulario origen-resultados"
        id={administracion ? 'admin-empresas' : undefined} hidden={administracion && seccion !== 'empresas'}>
        {administracion && <h2 className="panel-admin-listado-titulo">Vendedores publicados</h2>}
        {guardado && <p role="status">Ficha guardada.</p>}
        {error && <p role="alert">No se pudo cargar el listado. Recarga la página para intentarlo de nuevo.</p>}
        {!error && registros === null && <p role="status">Cargando listado…</p>}
        {registros?.length === 0 && <p role="status">Aún no hay vendedores en el directorio.</p>}
        {registros?.length > 0 && (
          <div className="origen-busqueda">
            <div className="catalogo-filtros">
              <label>
                Buscar en el catálogo
                <input type="search" placeholder="Empresa, @usuario, hortaliza o comuna"
                  value={busqueda} onChange={evento => setBusqueda(evento.target.value)} />
              </label>
              {regiones.length > 0 && (
                <label>
                  Región de cultivo
                  <select value={regionFiltro} onChange={evento => setRegionFiltro(evento.target.value)}>
                    <option value="">Todas las regiones</option>
                    {regiones.map(region => <option key={region}>{region}</option>)}
                  </select>
                </label>
              )}
            </div>
            <div className="catalogo-resultados">
              <p role="status">
                {resultados.length === 0 ? 'No hay empresas que coincidan con tu búsqueda.'
                  : resultados.length === 1 ? '1 empresa' : `${resultados.length} empresas`}
              </p>
              {(busqueda || regionFiltro) && (
                <button type="button" className="origen-editar" onClick={() => {
                  setBusqueda('');
                  setRegionFiltro('');
                }}>Limpiar filtros</button>
              )}
            </div>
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
                  <p className="origen-hortalizas">
                    {!administracion && <strong>Hortalizas</strong>}
                    {registro.hortalizas}
                  </p>
                  {administracion && editando !== registro.id && (
                    <button type="button" className="origen-editar" aria-label={`Editar ficha de ${registro.vendedor}`} onClick={() => {
                      setGuardado(false);
                      setEditando(registro.id);
                    }}>Editar ficha</button>
                  )}
                </div>
                {!administracion && ((registro.comuna || registro.region)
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
      {administracion && autorizado && (
        <details className="panel-admin-herramientas">
          <summary>Mediciones de agua</summary>
          <ActualizacionesAgua autorizado={autorizado} />
        </details>
      )}
    </section>
  );
}

const productosOrigen = catalogoOrigen.trim().split(/\r?\n/).map(linea => {
  const [producto, origen] = linea.split('|');
  const [, tipo = 'local'] = origen.split(' · ');
  return { producto, origen, tipo, texto: normalizarBusqueda(`${producto} ${origen}`) };
});

export function CatalogoOrigen() {
  const [busqueda, setBusqueda] = useState('');
  const [tipo, setTipo] = useState('');
  const terminos = normalizarBusqueda(busqueda.trim()).split(/\s+/);
  const resultados = productosOrigen.filter(producto =>
    (!tipo || producto.tipo === tipo) && terminos.every(termino => producto.texto.includes(termino))
  );

  return (
    <section className="catalogo-origen" aria-labelledby="titulo-catalogo-origen">
      <header>
        <h1 id="titulo-catalogo-origen">¿De dónde vienen?</h1>
        <p>Origen de nuestras frutas y verduras, informado por los productores</p>
      </header>
      <div className="catalogo-origen-controles">
        <label>
          Buscar por producto o región
          <input type="search" value={busqueda} onChange={evento => setBusqueda(evento.target.value)} />
        </label>
        <label>
          Tipo de origen
          <select value={tipo} onChange={evento => setTipo(evento.target.value)}>
            <option value="">Todos</option>
            <option value="riego con agua de pozo">Riego con agua de pozo</option>
            <option value="importado">Importado</option>
            <option value="local">Región/Comuna</option>
          </select>
        </label>
      </div>
      <p role="status">{resultados.length ? `${resultados.length} de ${productosOrigen.length} productos` : 'No se encontraron productos con estos filtros.'}</p>
      <table aria-labelledby="titulo-catalogo-origen">
        <thead><tr><th scope="col">Producto</th><th scope="col">Origen</th></tr></thead>
        <tbody>
          {resultados.map(({ producto, origen }) => (
            <tr key={producto}><th scope="row">{producto}</th><td>{origen}</td></tr>
          ))}
        </tbody>
      </table>
      <footer>Información al 24 de diciembre de 2026 · El origen puede cambiar según la temporada · <a href="https://frest.cl">frest.cl</a></footer>
    </section>
  );
}
