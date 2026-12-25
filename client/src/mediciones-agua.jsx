import { useEffect, useState } from 'react';
import { tramos } from '../../server/datos.js';
import { LIMITES } from '../../server/estado.js';

const tramosMedibles = tramos.filter(tramo => !tramo.contexto);

export function ActualizacionesAgua({ autorizado }) {
  const [mediciones, setMediciones] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');

  async function cargar() {
    try {
      const respuesta = await fetch('/mediciones-agua');
      const datos = await respuesta.json();
      if (!respuesta.ok) throw new Error(datos.error || 'No se pudieron cargar las mediciones.');
      setMediciones(datos);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    if (autorizado) cargar();
  }, [autorizado]);

  async function enviar(evento) {
    evento.preventDefault();
    const formulario = evento.currentTarget;
    const datos = Object.fromEntries(new FormData(formulario));
    datos.valor = Number(datos.valor);
    setEnviando(true);
    setMensaje('');
    setError('');
    try {
      const respuesta = await fetch('/mediciones-agua', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datos),
      });
      const resultado = await respuesta.json();
      if (!respuesta.ok) throw new Error(resultado.error || 'No se pudo guardar la medición.');
      setMensaje('Medición guardada y publicada en el mapa.');
      formulario.reset();
      await cargar();
    } catch (err) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  }

  async function eliminar(id) {
    if (!window.confirm('¿Eliminar esta medición de agua?')) return;
    setError('');
    setMensaje('');
    try {
      const respuesta = await fetch(`/mediciones-agua/${encodeURIComponent(id)}`, { method: 'DELETE' });
      const resultado = await respuesta.json();
      if (!respuesta.ok) throw new Error(resultado.error || 'No se pudo eliminar la medición.');
      setMensaje('Medición eliminada.');
      await cargar();
    } catch (err) {
      setError(err.message);
    }
  }

  if (!autorizado) return null;

  return (
    <section className="origen-formulario mediciones-admin" aria-labelledby="mediciones-admin-titulo">
      <h2 id="mediciones-admin-titulo">Actualizaciones de mediciones de agua</h2>
      <form className="mediciones-formulario" onSubmit={enviar}>
        <fieldset disabled={enviando}>
          <label>Tramo
            <select name="tramo" required>
              <option value="">Selecciona un tramo</option>
              {tramosMedibles.map(tramo => <option key={tramo.id} value={tramo.id}>{tramo.nombre}</option>)}
            </select>
          </label>
          <label>Fecha de muestreo
            <input name="fecha" type="date" required />
          </label>
          <label>Metal o parámetro
            <select name="metal" required>
              <option value="">Selecciona un parámetro</option>
              {Object.keys(LIMITES).map(metal => <option key={metal} value={metal}>{metal}</option>)}
            </select>
          </label>
          <label>Concentración (mg/L)
            <input name="valor" type="number" min="0" step="0.000001" required />
          </label>
          <label>Punto de muestreo
            <input name="puntoMuestreo" maxLength={200} placeholder="Ej. Río Mapocho, sector Los Almendros" />
          </label>
          <label className="mediciones-fuente">Fuente verificable
            <textarea name="fuente" rows={2} maxLength={500} required placeholder="Institución, informe, laboratorio y enlace o identificador" />
          </label>
          <label className="mediciones-observaciones">Observaciones
            <textarea name="observaciones" rows={2} maxLength={1000} />
          </label>
        </fieldset>
        <button type="submit" disabled={enviando}>{enviando ? 'Guardando…' : 'Registrar medición'}</button>
      </form>
      {mensaje && <p className="mediciones-mensaje" role="status">{mensaje}</p>}
      {error && <p className="origen-error" role="alert">{error}</p>}
      <div className="mediciones-historial">
        <h3>Historial registrado</h3>
        {mediciones === null && <p role="status">Cargando mediciones…</p>}
        {mediciones?.length === 0 && <p>Aún no hay mediciones administrativas.</p>}
        {mediciones?.length > 0 && (
          <ul>
            {mediciones.map(medicion => (
              <li key={medicion.id}>
                <div>
                  <strong>{medicion.metal}: {medicion.valor} mg/L</strong>
                  <span>{tramos.find(tramo => tramo.id === medicion.tramo)?.nombre || medicion.tramo} • {medicion.fecha}</span>
                  {medicion.puntoMuestreo && <small>Punto: {medicion.puntoMuestreo}</small>}
                  <small>Fuente: {medicion.fuente}</small>
                </div>
                <button type="button" onClick={() => eliminar(medicion.id)}>Eliminar</button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
