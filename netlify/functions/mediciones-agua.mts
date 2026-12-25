import { getUser, verifyRequestOrigin } from '@netlify/identity';
import { asc, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/netlify-db';
import { medicionesAgua } from '../../db/schema.ts';
import { tramos } from '../../server/datos.js';
import { LIMITES } from '../../server/estado.js';

const idAdministrador = '45414981-5994-40c8-a95d-0c3f40873460';
const correoAdministrador = 'everardo.alh@gmail.com';

export const config = { path: ['/mediciones-agua', '/mediciones-agua/:id'] };

function responder(datos: object, status = 200) {
  return Response.json(datos, { status, headers: { 'Cache-Control': 'no-store' } });
}

// Código de Postgres (p. ej. 42P01: la tabla no existe), sin exponer la conexión.
function motivo(error: any) {
  return error?.cause?.code ?? error?.code ?? error?.name ?? 'desconocido';
}

async function esAdministrador() {
  const usuario = await getUser();
  if (!usuario) return { permitida: false, status: 401, error: 'Inicia sesión para actualizar mediciones.' };
  if (usuario.id !== idAdministrador || usuario.email?.toLowerCase() !== correoAdministrador) {
    return { permitida: false, status: 403, error: 'Esta cuenta no tiene permiso para actualizar mediciones.' };
  }
  return { permitida: true };
}

export default async function medicionesAgua(request: Request, context: { params: { id?: string } }) {
  if (!['GET', 'POST', 'DELETE'].includes(request.method)) {
    return new Response(null, { status: 405, headers: { Allow: 'GET, POST, DELETE' } });
  }

  if (request.method === 'GET') {
    try {
      const mediciones = await drizzle().select().from(medicionesAgua).orderBy(asc(medicionesAgua.fecha));
      return responder(mediciones);
    } catch (error) {
      console.error('No se pudieron consultar las mediciones de agua:', motivo(error));
      return responder({ error: 'No se pudieron cargar las mediciones.' }, 503);
    }
  }

  const acceso = await esAdministrador();
  if (!acceso.permitida) return responder({ error: acceso.error }, acceso.status);

  try {
    verifyRequestOrigin(request);
  } catch {
    return responder({ error: 'Origen de la solicitud inválido.' }, 403);
  }

  if (request.method === 'DELETE') {
    const id = context.params.id;
    if (!id) return responder({ error: 'Selecciona una medición.' }, 400);
    const [eliminada] = await drizzle().delete(medicionesAgua)
      .where(eq(medicionesAgua.id, id))
      .returning({ id: medicionesAgua.id });
    if (!eliminada) return responder({ error: 'No se encontró la medición.' }, 404);
    return responder({ eliminado: true, id: eliminada.id });
  }

  if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') {
    return responder({ error: 'Formato de envío inválido.' }, 415);
  }

  let datos;
  try {
    const cuerpo = await request.text();
    if (cuerpo.length > 4096) return responder({ error: 'La medición es demasiado extensa.' }, 413);
    datos = JSON.parse(cuerpo);
  } catch {
    return responder({ error: 'Formato de envío inválido.' }, 400);
  }

  const tramo = typeof datos?.tramo === 'string' ? datos.tramo.trim() : '';
  const fecha = typeof datos?.fecha === 'string' ? datos.fecha.trim() : '';
  const metal = typeof datos?.metal === 'string' ? datos.metal.trim() : '';
  const fuente = typeof datos?.fuente === 'string' ? datos.fuente.trim() : '';
  const puntoMuestreo = typeof datos?.puntoMuestreo === 'string' ? datos.puntoMuestreo.trim() : '';
  const observaciones = typeof datos?.observaciones === 'string' ? datos.observaciones.trim() : '';
  const valor = Number(datos?.valor);

  if (!tramos.some(item => item.id === tramo && !item.contexto)) {
    return responder({ error: 'Selecciona un tramo válido.' }, 400);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    return responder({ error: 'Ingresa una fecha válida.' }, 400);
  }
  if (!Object.prototype.hasOwnProperty.call(LIMITES, metal)) {
    return responder({ error: 'Selecciona un metal válido.' }, 400);
  }
  if (!Number.isFinite(valor) || valor < 0) {
    return responder({ error: 'Ingresa una concentración válida.' }, 400);
  }
  if (!fuente || fuente.length > 500) {
    return responder({ error: 'Indica una fuente verificable.' }, 400);
  }
  if (puntoMuestreo.length > 200 || observaciones.length > 1000) {
    return responder({ error: 'Revisa el punto de muestreo y las observaciones.' }, 400);
  }

  try {
    const [medicion] = await drizzle().insert(medicionesAgua).values({
      tramo,
      fecha,
      matriz: 'agua',
      metal,
      valor,
      fuente,
      puntoMuestreo: puntoMuestreo || null,
      observaciones: observaciones || null,
    }).returning();
    return responder(medicion, 201);
  } catch (error) {
    console.error('No se pudo guardar la medición de agua:', motivo(error));
    return responder({ error: 'No se pudo guardar la medición.' }, 503);
  }
}
