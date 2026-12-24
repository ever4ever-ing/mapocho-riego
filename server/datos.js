// TRAZADOS APROXIMADOS dibujados a mano. Reemplazar por la capa de canales de la CNR.
// Coordenadas [lat, lon]. "desde" = tramo aguas arriba. "bocatomaCerrada": null = sin dato.
import { GEOMETRIA_OSM } from './geometria-osm.js';
import { GEOMETRIA_ESTEROS } from './geometria-esteros.js';
import { GEOMETRIA_CANALES } from './geometria-canales.js';
import { GEOMETRIA_ACONCAGUA } from './geometria-aconcagua.js';

export const ORIGEN = { nombre: 'Mina Los Bronces', pos: [-33.15, -70.283] };
export const ORIGEN_ANDINA = {
  nombre: 'Codelco División Andina',
  pos: [-33.1444620, -70.2587257],
  evento: 'Incidente con relaves',
};
export const DESTINO = { nombre: 'Desembocadura del Maipo', pos: GEOMETRIA_OSM.maipoBajo.at(-1) };
export const DESTINO_ACONCAGUA = { nombre: 'Desembocadura del Aconcagua', pos: GEOMETRIA_ACONCAGUA.aconcaguaBajo.at(-1) };
const T = (id, nombre, tipo, desde, comunas, linea, extra = {}) => ({ id, nombre, tipo, desde, comunas, linea, ...extra });
const cerrada = { bocatomaCerrada: '2026-12-21' };
const perfil = (cotas) => ({ perfilElevacion: cotas, caudal: null, fuenteCaudal: null });

const fuenteCanales = {
  nombre: 'Sociedad del Canal de Maipo · Administración de canales',
  url: 'https://www.scmaipo.cl/canalistas/administracion-de-canales/',
};

const recorridosDocumentados = {
  'la-punta': {
    origen: 'Bocatoma en el río Mapocho.',
    recorrido: 'El tramo administrado llega al partidor aguas abajo de la canoa sobre el estero Lampa. El canal alimenta las tomas de Pinto Solar, Lo Boza y Romeral.',
    fuentes: [fuenteCanales],
  },
  'san-carlos': {
    origen: 'Captación en el río Maipo.',
    recorrido: 'La red pasa por el Complejo Florida. Desde su descarga, el tramo San Carlos Nuevo desemboca en el río Mapocho.',
    fuentes: [fuenteCanales, {
      nombre: 'Sociedad del Canal de Maipo · Historia y bocatomas',
      url: 'https://www.scmaipo.cl/canalistas/nuestra-historia/',
    }],
  },
};

export const tramos = [
  T('san-francisco','Río San Francisco','río',null,['Lo Barnechea'],[[-33.15,-70.283],[-33.24,-70.33],[-33.30,-70.36],[-33.3737,-70.3972]],{ evidenciaGeometria: 'aproximada', ...perfil([3469, 1701, 1129]) }),
  T('mapocho-alto','Mapocho alto','río','san-francisco',['Lo Barnechea','Las Condes','Vitacura','Providencia'],GEOMETRIA_OSM.mapochoAlto,{ evidenciaGeometria: 'OSM', ...perfil([1129, 765, 586]) }),
  T('mapocho-medio','Mapocho medio','río','mapocho-alto',['Santiago','Pudahuel','Maipú'],GEOMETRIA_OSM.mapochoMedio,{ evidenciaGeometria: 'OSM', ...perfil([586, 464, 417]) }),
  T('mapocho-bajo','Mapocho bajo','río','mapocho-medio',['Padre Hurtado','Peñaflor','Talagante','El Monte'],GEOMETRIA_OSM.mapochoBajo,{ evidenciaGeometria: 'OSM', ...perfil([417, 335, 245]) }),
  T('la-punta','Canal La Punta','canal','mapocho-medio',['Pudahuel'],GEOMETRIA_CANALES.laPunta,{ evidenciaGeometria: 'OSM', bocatomaCerrada: null, ...perfil([500, 480, 479]) }),
  T('las-mercedes','Canal Las Mercedes','canal','mapocho-medio',['Curacaví','María Pinto'],GEOMETRIA_CANALES.lasMercedes,{ evidenciaGeometria: 'OSM', ...cerrada, ...perfil([480, 204, 157]) }),
  T('esperanza-alto','Canal Esperanza Alto','canal','mapocho-medio',['Padre Hurtado'],GEOMETRIA_CANALES.esperanzaAlto,{ evidenciaGeometria: 'OSM', ...cerrada, ...perfil([456, 460, 398]) }),
  T('mallarauco','Canal Mallarauco','canal','mapocho-bajo',['Mallarauco','Melipilla'],GEOMETRIA_CANALES.mallarauco,{ evidenciaGeometria: 'OSM', ...cerrada, ...perfil([415, 461, 214]) }),
  T('san-carlos','Canal San Carlos','canal',null,['Providencia','Las Condes','La Florida','Peñalolén'],GEOMETRIA_CANALES.sanCarlos,{ evidenciaGeometria: 'OSM', contexto: true, perfilElevacion: [], caudal: null, fuenteCaudal: null }),
  T('santa-marta','Canal Santa Marta','canal',null,['Maipú','Pudahuel'],GEOMETRIA_CANALES.santaMarta,{ evidenciaGeometria: 'OSM', contexto: true, perfilElevacion: [], caudal: null, fuenteCaudal: null }),
  T('huidobro','Canal Huidobro','canal',null,['Puente Alto','Pirque'],GEOMETRIA_CANALES.huidobro,{ evidenciaGeometria: 'OSM', contexto: true, perfilElevacion: [], caudal: null, fuenteCaudal: null }),
  T('la-florida','Canal La Florida','canal',null,['La Florida','Puente Alto','Peñalolén'],GEOMETRIA_CANALES.laFlorida,{ evidenciaGeometria: 'OSM', contexto: true, perfilElevacion: [], caudal: null, fuenteCaudal: null }),
  T('puangue','Canal Puangue','canal',null,['Melipilla','María Pinto'],GEOMETRIA_CANALES.puangue,{ evidenciaGeometria: 'OSM', contexto: true, perfilElevacion: [], caudal: null, fuenteCaudal: null }),
  T('maipo-confluencia','Confluencia Mapocho–Maipo','río','mapocho-bajo',['El Monte','Talagante'],GEOMETRIA_OSM.confluenciaMaipo,{ evidencia: 'inferencia', evidenciaGeometria: 'OSM', ...perfil([245, 208, 164]) }),
  T('maipo-bajo','Río Maipo bajo','río','maipo-confluencia',['Melipilla','San Antonio'],GEOMETRIA_OSM.maipoBajo,{ evidencia: 'inferencia', evidenciaGeometria: 'OSM', ...perfil([164, 61, 0]) }),
  T('estero-yerba-loca','Estero Yerba Loca','estero',null,['Lo Barnechea'],GEOMETRIA_ESTEROS.yerbaLoca,{ evidenciaGeometria: 'OSM', contexto: true, perfilElevacion: [], caudal: null, fuenteCaudal: null }),
  T('estero-covarrubias','Estero Covarrubias','estero',null,['Vitacura','Las Condes'],GEOMETRIA_ESTEROS.covarrubias,{ evidenciaGeometria: 'OSM', contexto: true, perfilElevacion: [], caudal: null, fuenteCaudal: null }),
  T('estero-el-manzano','Quebrada El Manzano','estero',null,['Lo Barnechea'],GEOMETRIA_ESTEROS.elManzano,{ evidenciaGeometria: 'OSM', contexto: true, perfilElevacion: [], caudal: null, fuenteCaudal: null }),
  T('estero-lampa','Estero Lampa','estero',null,['Tiltil','Lampa','Renca','Pudahuel'],GEOMETRIA_ESTEROS.lampa,{ evidenciaGeometria: 'OSM', contexto: true, perfilElevacion: [], caudal: null, fuenteCaudal: null }),
  T('rio-blanco','Río Blanco','río',null,['Los Andes','Rinconada'],[ORIGEN_ANDINA.pos, ...GEOMETRIA_ACONCAGUA.rioBlanco],{
    evidencia: 'incidente',
    evidenciaGeometria: 'OSM',
    evento: 'andina',
    incidente: true,
    ...perfil([3538, 3489, 1276]),
  }),
  T('aconcagua-bajo','Río Aconcagua aguas abajo','río','rio-blanco',['Los Andes','San Felipe','Llay Llay','Catemu','Quillota','Concón'],GEOMETRIA_ACONCAGUA.aconcaguaBajo,{
    evidencia: 'inferencia',
    evidenciaGeometria: 'OSM',
    evento: 'andina',
    ...perfil([1276, 635, 0]),
  }),
].map(tramo => ({ ...tramo, recorridoDocumentado: recorridosDocumentados[tramo.id] ?? null }));

// Mediciones en mg/L o mg/kg. Agregar solo datos con fuente verificable.
export const mediciones = [
  { tramo: 'mapocho-alto', fecha: '2026-12-04', matriz: 'agua', metal: 'manganeso', valor: 18.772,
    fuente: 'Estudio informado por el Gobierno de Santiago (muestra en Lo Barnechea)' },
];

export const INCIDENTES = [
  {
    tramo: 'rio-blanco',
    fecha: '2026-11-05',
    titulo: 'Derrame de relaves bajo fiscalización de la SMA',
    detalle: 'La SMA inició fiscalización por un derrame derivado de una obstrucción en el sistema de transporte de relaves. Solicitó cuantificar el material, verificar su impacto y presentar monitoreos de calidad del agua.',
    fuente: 'Superintendencia del Medio Ambiente',
    url: 'https://portal.sma.gob.cl/index.php/sma-requiere-informacion-a-la-division-andina-de-codelco-e-inicia-fiscalizacion-en-terreno-tras-incidente-con-relaves-en-faena-minera/',
  },
];
