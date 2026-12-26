import { desc, lt } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/netlify-db';
import { denuncias } from '../../db/schema.ts';

export const config = { path: '/datos-denuncias' };

function responder(datos: object, status = 200) {
  return Response.json(datos, { status, headers: { 'Cache-Control': 'no-store' } });
}

function campo(valor: unknown, maximo: number) {
  if (typeof valor !== 'string') return null;
  const texto = valor.trim();
  return texto.length <= maximo && !texto.includes('\u0000') ? texto : null;
}

export default async function muro(request: Request) {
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

    const [publicacion] = await drizzle().insert(denuncias)
      .values({ empresa, producto, supermercado, sucursal: sucursal || null, comentario }).returning();
    return responder(publicacion, 201);
  } catch {
    return responder({ error: 'El muro no está disponible en este momento. Inténtalo de nuevo.' }, 503);
  }
}
