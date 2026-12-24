import { getSettings, getUser, verifyRequestOrigin } from '@netlify/identity';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/netlify-db';
import { empresasHorticolas } from '../../db/schema.ts';

const correoAdministrador = 'everardo.alh@gmail.com';
const limites = {
  vendedor: 150,
  correo: 254,
  instagram: 31,
  hortalizas: 500,
  predio: 150,
  comuna: 100,
  region: 150,
} as const;

export const config = { path: ['/editar-empresa', '/editar-empresa/:id'] };

function responder(datos: object, status = 200) {
  return Response.json(datos, { status, headers: { 'Cache-Control': 'no-store' } });
}

export default async function editarEmpresa(request: Request, context: { params: { id?: string } }) {
  if (request.method !== 'GET' && request.method !== 'PATCH') {
    return new Response(null, { status: 405, headers: { Allow: 'GET, PATCH' } });
  }

  const usuario = await getUser();
  if (!usuario) return responder({ error: 'Inicia sesión para editar.' }, 401);

  try {
    const ajustes = await getSettings();
    if (ajustes.autoconfirm !== false || !usuario.confirmedAt || usuario.appMetadata?.provider !== 'email'
      || usuario.email?.toLowerCase() !== correoAdministrador) {
      return responder({ error: 'Esta cuenta no tiene permiso para editar.' }, 403);
    }

    if (request.method === 'GET') return responder({ autorizado: true });

    try {
      verifyRequestOrigin(request);
    } catch {
      return responder({ error: 'Origen de la solicitud inválido.' }, 403);
    }

    const id = context.params.id;
    if (!id) return responder({ error: 'Selecciona una empresa.' }, 400);
    if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') {
      return responder({ error: 'Formato de envío inválido.' }, 415);
    }

    let datos;
    try {
      const cuerpo = await request.text();
      if (cuerpo.length > 8192) return responder({ error: 'La ficha es demasiado extensa.' }, 413);
      datos = JSON.parse(cuerpo);
    } catch {
      return responder({ error: 'Formato de envío inválido.' }, 400);
    }

    const campos = {} as Record<keyof typeof limites, string>;
    for (const campo of Object.keys(limites) as (keyof typeof limites)[]) {
      const valor = typeof datos?.[campo] === 'string' ? datos[campo].trim() : null;
      if (valor === null || valor.length > limites[campo] || valor.includes('\0')) {
        return responder({ error: 'Revisa los campos y sus límites.' }, 400);
      }
      campos[campo] = valor;
    }

    if (!campos.vendedor || !campos.hortalizas) {
      return responder({ error: 'Completa el nombre y las hortalizas.' }, 400);
    }
    if (campos.correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(campos.correo)) {
      return responder({ error: 'Ingresa un correo válido.' }, 400);
    }
    if (campos.instagram && !/^@?[a-zA-Z0-9._]{1,30}$/.test(campos.instagram)) {
      return responder({ error: 'Ingresa un usuario de Instagram válido.' }, 400);
    }

    const ficha = {
      ...campos,
      comuna: campos.comuna || null,
      correo: campos.correo || null,
      instagram: campos.instagram ? '@' + campos.instagram.replace(/^@/, '') : null,
    };
    const [empresa] = await drizzle().update(empresasHorticolas)
      .set(ficha)
      .where(eq(empresasHorticolas.id, id))
      .returning({ id: empresasHorticolas.id });
    if (!empresa) return responder({ error: 'No se encontró la empresa.' }, 404);

    return responder({ ...empresa, ...ficha, predio: ficha.predio || null, region: ficha.region || null });
  } catch {
    console.error('No se pudo comprobar el acceso o guardar la ficha.');
    return responder({ error: 'No se pudo completar la solicitud. Inténtalo de nuevo.' }, 503);
  }
}
