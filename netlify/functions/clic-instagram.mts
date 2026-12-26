import { and, eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/netlify-db';
import { empresasHorticolas as empresa } from '../../db/schema.ts';

export const config = { path: '/clic-instagram/:id' };

export default async function registrarClic(request: Request, context: { params: { id: string } }) {
  const headers = { 'Cache-Control': 'no-store' };
  if (request.method !== 'POST') {
    return new Response(null, { status: 405, headers: { ...headers, Allow: 'POST' } });
  }
  if (request.headers.get('Origin') !== new URL(request.url).origin) {
    return new Response(null, { status: 403, headers });
  }

  try {
    const [resultado] = await drizzle().update(empresa)
      .set({ clicsInstagram: sql`${empresa.clicsInstagram} + 1` })
      .where(and(
        eq(empresa.id, context.params.id),
        sql`${empresa.instagram} ~* '^@?[a-z0-9._]{1,30}$'`,
      ))
      .returning({ clicsInstagram: empresa.clicsInstagram });
    if (!resultado) return new Response(null, { status: 404, headers });
    return Response.json(resultado, { headers });
  } catch {
    console.error('No se pudo registrar el clic a Instagram.');
    return new Response(null, { status: 503, headers });
  }
}
