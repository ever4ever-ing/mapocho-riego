import React, { useEffect, useState } from 'react';
import rioMapocho from './rio-mapocho-noticias.webp';

const INTERVALO_MS = 15 * 60 * 1000;
const formatoFecha = new Intl.DateTimeFormat('es-CL', { dateStyle: 'long', timeZone: 'America/Santiago' });
const formatoActualizacion = new Intl.DateTimeFormat('es-CL', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Santiago' });

export function NavegacionVisor({ pagina }) {
  return (
    <nav className="pestanas-visor" aria-label="Secciones del visor">
      <a href="/" aria-current={pagina === 'mapa' ? 'page' : undefined}>Mapa</a>
      <a href="/noticias" aria-current={pagina === 'noticias' ? 'page' : undefined}>Noticias</a>
      <a href="/registrate" aria-current={pagina === 'origen' ? 'page' : undefined}>Regístrate</a>
      <a href="/cultivos-verificados" aria-current={pagina === 'directorio' ? 'page' : undefined}>Dónde comprar</a>
      <a href="/de-donde-vienen" aria-current={pagina === 'catalogo' ? 'page' : undefined}>¿De dónde vienen?</a>
    </nav>
  );
}

export function NoticiasMapocho() {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(true);
  const [reintento, setReintento] = useState(0);

  useEffect(() => {
    let activo = true;
    let proximaConsulta = 0;
    let controlador;
    let temporizador;
    let enCurso = false;
    async function cargar() {
      if (enCurso) return;
      enCurso = true;
      controlador = new AbortController();
      setCargando(true);
      setError('');
      try {
        const respuesta = await fetch('/api/noticias', { signal: controlador.signal });
        if (!respuesta.ok) throw new Error('No fue posible actualizar las noticias. Inténtalo más tarde.');
        const resultado = await respuesta.json();
        if (!resultado || !Array.isArray(resultado.noticias) || !Number.isFinite(Date.parse(resultado.actualizado))) {
          throw new Error('La respuesta de noticias no es válida.');
        }
        if (activo) {
          setDatos(resultado);
          proximaConsulta = Math.max(Date.now() + 1000, Date.parse(resultado.actualizado) + INTERVALO_MS + 1000);
        }
      } catch (fallo) {
        if (activo && fallo.name !== 'AbortError') {
          setError('No fue posible actualizar las noticias. Inténtalo más tarde.');
          proximaConsulta = Date.now() + INTERVALO_MS;
        }
      } finally {
        enCurso = false;
        if (activo) {
          setCargando(false);
          clearTimeout(temporizador);
          temporizador = setTimeout(cargar, Math.max(1000, proximaConsulta - Date.now()));
        }
      }
    }
    function alVolver() {
      if (document.visibilityState === 'visible' && Date.now() >= proximaConsulta) cargar();
    }
    cargar();
    document.addEventListener('visibilitychange', alVolver);
    return () => {
      activo = false;
      controlador?.abort();
      clearTimeout(temporizador);
      document.removeEventListener('visibilitychange', alVolver);
    };
  }, [reintento]);

  return (
    <section className="noticias-mapocho" aria-labelledby="titulo-noticias">
      <h1 id="titulo-noticias">Noticias de la causa Mapocho</h1>
      <img
        className="noticias-banner"
        src={rioMapocho}
        alt="Río Mapocho en Santiago, con la Gran Torre al fondo"
        width={1200}
        height={675}
      />
      {datos && <p className="noticias-actualizacion">Consulta actualizada: <time dateTime={datos.actualizado}>{formatoActualizacion.format(new Date(datos.actualizado))}</time> (hora de Chile).</p>}
      {cargando && <p role="status">Actualizando noticias…</p>}
      {error && <div role="alert"><p>{error} {datos && 'Se muestran los resultados de la última consulta exitosa.'}</p><button className="reintentar-noticias" onClick={() => setReintento(valor => valor + 1)}>Reintentar</button></div>}
      {datos && !datos.noticias.length && !error && <p>No se encontraron noticias para esta búsqueda.</p>}
      {datos?.noticias.length > 0 && (
        <ul className="lista-noticias">
          {datos.noticias.map(noticia => (
            <li key={noticia.enlace}>
              <article>
                <div className="noticia-meta">
                  <span>{noticia.fuente}</span>
                  <time dateTime={noticia.fecha}>{formatoFecha.format(new Date(noticia.fecha))}</time>
                </div>
                <h2>{noticia.titulo}</h2>
                <footer><a href={noticia.enlace} target="_blank" rel="noopener noreferrer">Ver noticia en Google Noticias <span aria-hidden="true">↗</span></a></footer>
              </article>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
