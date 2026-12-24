import React from 'react';

const noticias = [
  {
    fecha: '2026-12-04',
    tipo: 'Medición en el Mapocho',
    titulo: 'Medición de manganeso en Lo Barnechea',
    resumen: 'El visor registra una muestra de agua del Mapocho alto con 18,772 mg/L de manganeso, atribuida a un estudio informado por el Gobierno de Santiago. La fecha corresponde a la medición registrada.',
    fuente: 'Registro de mediciones del visor',
    enlace: '/',
    accion: 'Consultar el visor',
  },
  {
    fecha: '2026-11-05',
    tipo: 'Contexto regional · Cuenca del Aconcagua',
    titulo: 'La SMA fiscaliza un incidente con relaves en División Andina',
    resumen: 'La Superintendencia del Medio Ambiente informó una fiscalización en terreno y solicitó antecedentes a Codelco tras un incidente con relaves. El visor ubica este antecedente en el río Blanco, en la cuenca del Aconcagua.',
    fuente: 'Superintendencia del Medio Ambiente',
    enlace: 'https://portal.sma.gob.cl/index.php/sma-requiere-informacion-a-la-division-andina-de-codelco-e-inicia-fiscalizacion-en-terreno-tras-incidente-con-relaves-en-faena-minera/',
    accion: 'Leer comunicado de la SMA',
  },
];

const formatoFecha = new Intl.DateTimeFormat('es-CL', { dateStyle: 'long', timeZone: 'UTC' });

export function NavegacionVisor({ pagina }) {
  return (
    <nav className="pestanas-visor" aria-label="Secciones del visor">
      <a href="/" aria-current={pagina === 'mapa' ? 'page' : undefined}>Mapa</a>
      <a href="/noticias" aria-current={pagina === 'noticias' ? 'page' : undefined}>Noticias</a>
    </nav>
  );
}

export function NoticiasMapocho() {
  return (
    <section className="noticias-mapocho" aria-labelledby="titulo-noticias">
      <h1 id="titulo-noticias">Noticias de la causa Mapocho</h1>
      <p>Mediciones en el río y comunicados oficiales de contexto regional.</p>
      <ul className="lista-noticias">
        {noticias.map(noticia => (
          <li key={noticia.titulo}>
            <article>
              <div className="noticia-meta">
                <span>{noticia.tipo}</span>
                <time dateTime={noticia.fecha}>{formatoFecha.format(new Date(noticia.fecha))}</time>
              </div>
              <h2>{noticia.titulo}</h2>
              <p>{noticia.resumen}</p>
              <footer>
                <span>{noticia.fuente}</span>
                <a href={noticia.enlace}>{noticia.accion} <span aria-hidden="true">→</span></a>
              </footer>
            </article>
          </li>
        ))}
      </ul>
    </section>
  );
}
