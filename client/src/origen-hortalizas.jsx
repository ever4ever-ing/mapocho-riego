import { useState } from 'react';
import { regionesChile } from '../../compartido/territorio-chile.js';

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
    <section className="origen-contenido" aria-labelledby="origen-titulo">
      <div className="origen-intro">
        <h1 id="origen-titulo">Origen de las hortalizas</h1>
        <p>Si vendes hortalizas, inscríbete y declara dónde se cultivaron para solicitar la certificación de su origen.</p>
        <p>La declaración queda pendiente de revisión. El folio es un comprobante de recepción.</p>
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
