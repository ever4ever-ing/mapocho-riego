import { correoAdministrador } from './administrador.mts';

export async function avisarRegistro(folio: string, vendedor: string, origen: string) {
  const clave = process.env.RESEND_API_KEY;
  const remitente = process.env.RESEND_FROM_EMAIL;
  if (!clave || !remitente) throw new Error('Resend sin configurar');

  const enlace = new URL('/admin', origen);
  enlace.searchParams.set('folio', folio);
  const respuesta = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + clave,
      'Content-Type': 'application/json',
      'Idempotency-Key': 'solicitud-origen/' + folio,
    },
    body: JSON.stringify({
      from: remitente,
      to: [correoAdministrador],
      subject: 'Verdura Segura: nuevo registro pendiente',
      text: `Empresa: ${vendedor}\nFolio: ${folio}\n\nInicia sesión para revisar y aprobar el registro:\n${enlace.href}`,
    }),
    signal: AbortSignal.timeout(5000),
  });
  if (!respuesta.ok) throw new Error('Resend rechazó el aviso');
}
