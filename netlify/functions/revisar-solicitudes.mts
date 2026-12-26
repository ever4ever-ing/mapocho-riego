import { getUser, verifyRequestOrigin } from '@netlify/identity';
import { and, desc, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/netlify-db';
import { solicitudesOrigen } from '../../db/schema.ts';
import { esAdministrador } from '../lib/administrador.mts';

export const config = { path: ['/revisar-solicitudes', '/revisar-solicitudes/:folio'] };

function responder(datos: object, status = 200) {
  return Response.json(datos, { status, headers: { 'Cache-Control': 'no-store' } });
}

export default async function revisarSolicitudes(request: Request, context: { params: { folio?: string } }) {
  if (request.method !== 'GET' && request.method !== 'PATCH') {
    return new Response(null, { status: 405, headers: { Allow: 'GET, PATCH' } });
  }

  const usuario = await getUser();
  if (!usuario) return responder({ error: 'Inicia sesión para revisar solicitudes.' }, 401);
  if (!esAdministrador(usuario)) return responder({ error: 'Esta cuenta no tiene permiso para aprobar solicitudes.' }, 403);

  const tabla = solicitudesOrigen;
  const pendientes = eq(tabla.estado, 'pendiente');

  try {
    if (request.method === 'GET') {
      const solicitudes = await drizzle().select().from(tabla)
        .where(pendientes).orderBy(desc(tabla.recibidaEn));
      return responder(solicitudes);
    }

    try {
      verifyRequestOrigin(request);
    } catch {
      return responder({ error: 'Origen de la solicitud inválido.' }, 403);
    }

    const folio = context.params.folio;
    if (!folio || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(folio)) {
      return responder({ error: 'Selecciona una solicitud válida.' }, 400);
    }

    const db = drizzle();
    const [aprobada] = await db.update(tabla).set({ estado: 'verificado' })
      .where(and(eq(tabla.folio, folio), pendientes)).returning({ folio: tabla.folio });
    if (aprobada) return responder(aprobada);

    const [solicitud] = await db.select({ estado: tabla.estado }).from(tabla).where(eq(tabla.folio, folio));
    if (solicitud?.estado === 'verificado') return responder({ folio });
    return responder({ error: 'La solicitud ya no está pendiente.' }, 409);
  } catch {
    console.error('No se pudieron revisar las solicitudes de origen.');
    return responder({ error: 'No se pudo completar la solicitud. Inténtalo de nuevo.' }, 503);
  }
}
