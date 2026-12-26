import { asc, eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/netlify-db';
import { empresasHorticolas, solicitudesOrigen } from '../../db/schema.ts';

export const config = { path: '/origenes-verificados' };

export default async function listarOrigenes(request: Request) {
  if (request.method !== 'GET') {
    return new Response(null, { status: 405, headers: { Allow: 'GET' } });
  }

  const headers = { 'Cache-Control': 'no-store' };
  try {
    const { vendedor, hortalizas, comuna, region, estado } = solicitudesOrigen;
    const empresa = empresasHorticolas;
    const db = drizzle();
    const [empresas, registros] = await Promise.all([
      db.select({
        id: empresa.id,
        vendedor: empresa.vendedor,
        hortalizas: empresa.hortalizas,
        predio: sql<string | null>`nullif(coalesce(${empresa.predio}, ${empresa.sector}), '')`,
        comuna: empresa.comuna,
        region: sql<string | null>`nullif(coalesce(${empresa.region}, ${empresa.regionesDeclaradas}), '')`,
        correo: empresa.correo,
        instagram: empresa.instagram,
        clicsInstagram: empresa.clicsInstagram,
        fuenteAgua: sql<string | null>`nullif(nullif(btrim(${empresa.fuenteAgua}), ''), 'Sin antecedentes confirmados')`,
      }).from(empresa).orderBy(asc(empresa.vendedor)),
      db.selectDistinct({ vendedor, hortalizas, comuna, region })
        .from(solicitudesOrigen)
        .where(eq(estado, 'verificado'))
        .orderBy(asc(vendedor), asc(hortalizas), asc(region), asc(comuna)),
    ]);

    return Response.json([...empresas, ...registros], { headers });
  } catch {
    console.error('No se pudo consultar el listado de orígenes verificados.');
    return Response.json({ error: 'No se pudo cargar el listado.' }, { status: 503, headers });
  }
}
