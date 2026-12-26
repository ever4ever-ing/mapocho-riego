import { isIP } from 'node:net';
import { desc, lt, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/netlify-db';
import { cuposDenuncias, denuncias } from '../../db/schema.ts';

export const config = { path: '/datos-denuncias' };

function responder(datos: object, status = 200) {
  return Response.json(datos, { status, headers: { 'Cache-Control': 'no-store' } });
}

function campo(valor: unknown, maximo: number) {
  if (typeof valor !== 'string') return null;
  const texto = valor.trim();
  return texto.length <= maximo && !texto.includes('\u0000') ? texto : null;
}

export default async function muro(request: Request, context: { ip: string }) {
  const url = new URL(request.url);
  try {
    if (request.method === 'GET') {
      const antes = url.searchParams.get('antes');
      if (antes !== null && (!/^\d{1,10}$/.test(antes) || Number(antes) > 2147483647)) {
        return responder({ error: 'Página inválida.' }, 400);
      }

      const filas = await drizzle().select().from(denuncias)
        .where(antes === null ? undefined : lt(denuncias.id, Number(antes)))
        .orderBy(desc(denuncias.id)).limit(21);
      return responder({ publicaciones: filas.slice(0, 20), siguiente: filas.length > 20 ? filas[19].id : null });
    }

    if (request.method !== 'POST') {
      return new Response(null, { status: 405, headers: { Allow: 'GET, POST' } });
    }

    if (request.headers.get('origin') !== url.origin) {
      return responder({ error: 'Origen inválido.' }, 403);
    }
    if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') {
      return responder({ error: 'Formato de envío inválido.' }, 415);
    }

    const cuerpo = await request.text();
    if (cuerpo.length > 16000) return responder({ error: 'El envío es demasiado extenso.' }, 413);

    let datos;
    try {
      datos = JSON.parse(cuerpo);
    } catch {
      return responder({ error: 'Formato de envío inválido.' }, 400);
    }

    const empresa = campo(datos?.empresa, 150);
    const producto = campo(datos?.producto, 150);
    const supermercado = campo(datos?.supermercado, 150);
    const sucursal = campo(datos?.sucursal ?? '', 150);
    const comentario = campo(datos?.comentario, 1500);
    if (!empresa || !producto || !supermercado || sucursal === null || !comentario) {
      return responder({ error: 'Revisa la empresa, el producto, el supermercado y el comentario.' }, 400);
    }

    const ip = context.ip?.replace(/^::ffff:(?=\d)/i, '');
    if (!ip || !isIP(ip)) {
      return responder({ error: 'No pudimos verificar tu conexión. Inténtalo de nuevo.' }, 503);
    }

    // El cupo y la publicación se guardan en la misma sentencia.
    const { rows: [publicacion] } = await drizzle().execute(sql`
      WITH cupo AS (
        INSERT INTO ${cuposDenuncias} (ip, dia, cantidad)
        VALUES (${ip}::inet, (statement_timestamp() AT TIME ZONE 'America/Santiago')::date, 1)
        ON CONFLICT (ip) DO UPDATE SET
          dia = EXCLUDED.dia,
          cantidad = CASE WHEN cupos_denuncias.dia = EXCLUDED.dia
                          THEN cupos_denuncias.cantidad + 1 ELSE 1 END
        WHERE cupos_denuncias.dia < EXCLUDED.dia
           OR (cupos_denuncias.dia = EXCLUDED.dia AND cupos_denuncias.cantidad < 3)
        RETURNING 1
      )
      INSERT INTO ${denuncias} (empresa, producto, supermercado, sucursal, comentario)
      SELECT ${empresa}, ${producto}, ${supermercado}, ${sucursal || null}, ${comentario}
      FROM cupo
      RETURNING id, empresa, producto, supermercado, sucursal, comentario, publicada_en AS "publicadaEn"
    `);
    if (!publicacion) {
      return responder({ error: 'Ya se alcanzó el límite de 3 publicaciones diarias para esta IP. Puedes volver a publicar mañana (hora de Santiago).' }, 429);
    }
    return responder(publicacion, 201);
  } catch {
    return responder({ error: 'El muro no está disponible en este momento. Inténtalo de nuevo.' }, 503);
  }
}
