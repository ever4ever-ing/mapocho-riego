import { asc, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/netlify-db';
import { solicitudesOrigen } from '../../db/schema.ts';

export const config = { path: '/origenes-verificados' };

export default async function listarOrigenes(request: Request) {
  if (request.method !== 'GET') {
    return new Response(null, { status: 405, headers: { Allow: 'GET' } });
  }

  const headers = { 'Cache-Control': 'no-store' };
  try {
    const { vendedor, hortalizas, comuna, region, estado } = solicitudesOrigen;
    const registros = await drizzle().selectDistinct({ vendedor, hortalizas, comuna, region })
      .from(solicitudesOrigen)
      .where(eq(estado, 'verificado'))
      .orderBy(asc(vendedor), asc(hortalizas), asc(region), asc(comuna));

    return Response.json(registros, { headers });
  } catch {
    console.error('No se pudo consultar el listado de orígenes verificados.');
    return Response.json({ error: 'No se pudo cargar el listado.' }, { status: 503, headers });
  }
}
