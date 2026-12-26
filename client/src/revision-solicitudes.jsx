import { useEffect, useState } from 'react';

export function RevisionSolicitudes() {
  const folioEnlace = new URLSearchParams(window.location.search).get('folio');
  const [solicitudes, setSolicitudes] = useState(null);
  const [aprobando, setAprobando] = useState('');
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');

  useEffect(() => {
    const controlador = new AbortController();
    fetch('/revisar-solicitudes', { signal: controlador.signal })
      .then(respuesta => {
        if (!respuesta.ok) throw new Error();
        return respuesta.json();
      })
      .then(setSolicitudes)
      .catch(() => {
        if (!controlador.signal.aborted) setError('No se pudieron cargar las solicitudes pendientes.');
      });
    return () => controlador.abort();
  }, []);

  async function aprobar(solicitud) {
    setAprobando(solicitud.folio);
    setError('');
    setMensaje('');
    try {
      const respuesta = await fetch('/revisar-solicitudes/' + encodeURIComponent(solicitud.folio), {
        method: 'PATCH',
      });
      const datos = await respuesta.json();
      if (!respuesta.ok) throw new Error(datos.error);
      setSolicitudes(actuales => actuales.filter(item => item.folio !== solicitud.folio));
      setMensaje('Registro aprobado: ' + solicitud.vendedor);
    } catch (fallo) {
      setError(fallo instanceof SyntaxError ? 'No se pudo aprobar el registro.' : fallo.message);
    } finally {
      setAprobando('');
    }
  }

  return (
    <section className="origen-formulario origen-resultados" aria-labelledby="solicitudes-titulo">
      <h2 id="solicitudes-titulo">Solicitudes pendientes</h2>
      {error && <p role="alert">{error}</p>}
      {mensaje && <p role="status">{mensaje}</p>}
      {!solicitudes && !error && <p>Cargando solicitudes…</p>}
      {solicitudes?.length === 0 && <p>No hay solicitudes pendientes.</p>}
      {folioEnlace && <p><a href="/admin">Ver todas las solicitudes pendientes</a></p>}
      {folioEnlace && solicitudes && !solicitudes.some(solicitud => solicitud.folio === folioEnlace) &&
        <p>La solicitud del enlace ya no está pendiente.</p>}
      {solicitudes?.filter(solicitud => !folioEnlace || solicitud.folio === folioEnlace).map(solicitud => (
        <article key={solicitud.folio}>
          <h3>{solicitud.vendedor}</h3>
          <p>{solicitud.hortalizas} · {solicitud.predio}, {solicitud.comuna}, {solicitud.region}</p>
          <p>{solicitud.correo}{solicitud.instagram && ' · @' + solicitud.instagram}</p>
          <p>Folio: {solicitud.folio}</p>
          <button type="button" disabled={Boolean(aprobando)} onClick={() => aprobar(solicitud)}>
            {aprobando === solicitud.folio ? 'Aprobando…' : 'Aprobar y publicar'}
          </button>
        </article>
      ))}
    </section>
  );
}
