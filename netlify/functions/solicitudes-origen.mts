import { avisarRegistro } from '../lib/aviso-registro.mts';
import { drizzle } from 'drizzle-orm/netlify-db';
import { solicitudesOrigen } from '../../db/schema.ts';
import { regionesChile } from '../../compartido/territorio-chile.js';

const limites = {
  vendedor: 150,
  correo: 254,
  hortalizas: 500,
  predio: 150,
  comuna: 100,
  region: 100,
} as const;

export const config = { path: '/solicitudes-origen' };

export default async function recibirSolicitud(request: Request, context: { waitUntil: (tarea: Promise<void>) => void }) {
  if (request.method !== 'POST') {
    return new Response(null, { status: 405, headers: { Allow: 'POST' } });
  }

  if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') {
    return Response.json({ error: 'Formato de envío inválido.' }, { status: 415 });
  }

  let datos;
  try {
    const cuerpo = await request.text();
    if (cuerpo.length > 8192) {
      return Response.json({ error: 'La solicitud es demasiado extensa.' }, { status: 413 });
    }
    datos = JSON.parse(cuerpo);
  } catch {
    return Response.json({ error: 'Formato de envío inválido.' }, { status: 400 });
  }

  const campos = {} as Record<keyof typeof limites, string>;
  for (const campo of Object.keys(limites) as (keyof typeof limites)[]) {
    const valor = typeof datos?.[campo] === 'string' ? datos[campo].trim() : '';
    if (!valor || valor.length > limites[campo] || valor.includes('\0')) {
      return Response.json({ error: 'Completa todos los campos respetando sus límites.' }, { status: 400 });
    }
    campos[campo] = valor;
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(campos.correo) || datos.declaraOrigen !== true) {
    return Response.json({ error: 'Revisa el correo y confirma la declaración de origen.' }, { status: 400 });
  }

  const region = regionesChile.find(opcion => opcion.nombre === campos.region);
  if (!region?.comunas.includes(campos.comuna)) {
    return Response.json({ error: 'Selecciona una comuna que pertenezca a la región de cultivo.' }, { status: 400 });
  }

  const instagram = typeof datos.instagram === 'string' ? datos.instagram.trim() : '';
  if ((datos.instagram != null && typeof datos.instagram !== 'string')
    || (instagram && !/^@?[a-zA-Z0-9._]{1,30}$/.test(instagram))) {
    return Response.json({ error: 'Ingresa un usuario de Instagram válido, como @usuario.' }, { status: 400 });
  }

  try {
    const db = drizzle();
    const [solicitud] = await db.insert(solicitudesOrigen)
      .values({ ...campos, instagram: instagram.replace(/^@/, '') || null })
      .returning({ folio: solicitudesOrigen.folio });
    const origen = new URL(request.url);
    const sitio = /^deploy-preview-\d+--mapochoriego\.netlify\.app$/.test(origen.hostname)
      ? origen.origin
      : 'https://verdurasegura.cl';
    context.waitUntil(avisarRegistro(solicitud.folio, campos.vendedor, sitio).catch(() => {
      console.error('No se pudo enviar el aviso de registro.');
    }));
    return Response.json(solicitud, { status: 201, headers: { 'Cache-Control': 'no-store' } });
  } catch {
    console.error('No se pudo guardar la solicitud de origen.');
    return Response.json({ error: 'No pudimos guardar la solicitud. Inténtalo de nuevo.' }, { status: 503 });
  }
}
