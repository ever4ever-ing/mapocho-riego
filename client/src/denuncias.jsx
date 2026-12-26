import React, { useEffect, useState } from 'react';
import './denuncias.css';

const fecha = new Intl.DateTimeFormat('es-CL', { dateStyle: 'medium', timeZone: 'America/Santiago' });
const campos = [
  ['empresa', 'Empresa o marca'],
  ['producto', 'Producto'],
  ['supermercado', 'Supermercado'],
  ['sucursal', 'Sucursal o comuna (opcional)'],
];

async function consultar(ruta, opciones) {
  const respuesta = await fetch('/datos-denuncias' + ruta, opciones);
  const datos = await respuesta.json();
  if (!respuesta.ok) throw new Error(datos.error);
  return datos;
}

export function MuroDenuncias() {
  const [publicaciones, setPublicaciones] = useState([]);
  const [siguiente, setSiguiente] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [errorMuro, setErrorMuro] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [estado, setEstado] = useState('');

  async function cargar(antes = null, signal) {
    setCargando(true);
    setErrorMuro('');
    try {
      const datos = await consultar(antes ? '?antes=' + antes : '', { signal });
      setPublicaciones(actuales => {
        const porId = new Map([...actuales, ...datos.publicaciones].map(fila => [fila.id, fila]));
        return [...porId.values()].sort((a, b) => b.id - a.id);
      });
      setSiguiente(datos.siguiente);
    } catch {
      if (!signal?.aborted) setErrorMuro('No pudimos cargar las publicaciones.');
    } finally {
      if (!signal?.aborted) setCargando(false);
    }
  }

  useEffect(() => {
    const controlador = new AbortController();
    cargar(null, controlador.signal);
    return () => controlador.abort();
  }, []);

  async function publicar(evento) {
    evento.preventDefault();
    const formulario = evento.currentTarget;
    setEstado('');
    setEnviando(true);
    try {
      const publicacion = await consultar('', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(formulario))),
      });
      setPublicaciones(actuales => [publicacion, ...actuales.filter(fila => fila.id !== publicacion.id)]);
      formulario.reset();
      setEstado('Tu denuncia se publicó en el muro.');
    } catch (error) {
      setEstado(error instanceof SyntaxError ? 'No pudimos publicar tu denuncia.' : error.message || 'No pudimos publicar tu denuncia.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <section className="denuncias">
      <header className="denuncias-intro">
        <h1>Muro de denuncias</h1>
        <p>Comparte sospechas de contaminación en alimentos e indica en qué supermercado encontraste el producto.</p>
        <p>Los testimonios son públicos y la comunidad los publica sin verificación previa.</p>
      </header>
      <div className="denuncias-columnas">
        <form className="denuncias-formulario" onSubmit={publicar}>
          <h2>Publicar una denuncia</h2>
          {campos.map(([nombre, etiqueta]) => (
            <label key={nombre}>{etiqueta}
              <input name={nombre} maxLength={150} required={nombre !== 'sucursal'} />
            </label>
          ))}
          <label>¿Qué observaste?
            <textarea name="comentario" rows={5} maxLength={1500} required aria-describedby="denuncias-ayuda" />
          </label>
          <p id="denuncias-ayuda">Describe lo que observaste. Si conoces el lote o la fecha de compra, inclúyelos. Evita compartir datos personales.</p>
          <button type="submit" disabled={enviando}>{enviando ? 'Publicando…' : 'Publicar en el muro'}</button>
          <div role="status">{estado}</div>
        </form>
        <section aria-labelledby="denuncias-publicaciones">
          <h2 id="denuncias-publicaciones">Publicaciones recientes</h2>
          {publicaciones.map(fila => (
            <article className="denuncias-publicacion" key={fila.id}>
              <time dateTime={fila.publicadaEn}>{fecha.format(new Date(fila.publicadaEn))}</time>
              <h3>{fila.producto}</h3>
              <dl>
                <dt>Empresa o marca</dt><dd>{fila.empresa}</dd>
                <dt>Supermercado</dt><dd>{fila.supermercado}{fila.sucursal && ' · ' + fila.sucursal}</dd>
              </dl>
              <p>{fila.comentario}</p>
            </article>
          ))}
          {cargando && <p role="status">Cargando publicaciones…</p>}
          {errorMuro && <p role="alert">{errorMuro}</p>}
          {!cargando && !errorMuro && publicaciones.length === 0 && <p>Todavía no hay denuncias publicadas.</p>}
          {!cargando && (siguiente !== null || errorMuro) && (
            <button type="button" onClick={() => cargar(siguiente)}>{errorMuro ? 'Reintentar' : 'Ver más denuncias'}</button>
          )}
        </section>
      </div>
    </section>
  );
}
