const idAdministrador = '45414981-5994-40c8-a95d-0c3f40873460';
export const correoAdministrador = 'everardo.alh@gmail.com';

export function esAdministrador(usuario: { id: string; email?: string | null }) {
  return usuario.id === idAdministrador && usuario.email?.toLowerCase() === correoAdministrador;
}
