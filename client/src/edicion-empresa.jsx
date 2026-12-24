import { useEffect, useState } from 'react';
import { acceptInvite, handleAuthCallback, login, logout, requestPasswordRecovery, signup, updateUser } from '@netlify/identity';

export function AccesoEmpresas({ autorizado, cambiarAcceso }) {
  const [modo, setModo] = useState('login');
  const [invitacion, setInvitacion] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');

  async function comprobarAcceso() {
    const respuesta = await fetch('/editar-empresa');
    cambiarAcceso(respuesta.ok);
    return respuesta.status;
  }

  useEffect(() => {
    async function iniciar() {
      try {
        const callback = await handleAuthCallback();
        if (callback?.type === 'invite') {
          setInvitacion(callback.token);
          setModo('invite');
        } else if (callback?.type === 'recovery') {
          setModo('recovery');
        } else {
          const estado = await comprobarAcceso();
          if (callback && estado !== 200) setError('La cuenta no pudo acceder a la edición.');
        }
      } catch {
        setError('No se pudo comprobar el acceso de administrador.');
      }
    }
    iniciar();
  }, []);

  async function enviar(evento) {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget);
    const correo = datos.get('correo')?.trim();
    const clave = datos.get('clave');
    setOcupado(true);
    setError('');
    setMensaje('');
    try {
      if (modo === 'signup') {
        await signup(correo, clave);
        setMensaje('Revisa tu correo para confirmar la cuenta.');
      } else if (modo === 'solicitar') {
        await requestPasswordRecovery(correo);
        setMensaje('Si la cuenta existe, recibirás un enlace para cambiar la contraseña.');
      } else {
        if (modo === 'invite') await acceptInvite(invitacion, clave);
        else if (modo === 'recovery') await updateUser({ password: clave });
        else await login(correo, clave);

        const estado = await comprobarAcceso();
        if (estado === 403) {
          await logout();
          setError('Esta cuenta no tiene permiso para editar.');
        } else if (estado === 401) {
          setError('El servidor no reconoció la sesión. Vuelve a iniciar sesión.');
        } else if (estado !== 200) {
          setError('No se pudo comprobar el acceso de administrador. Inténtalo de nuevo.');
        }
        setModo('login');
      }
    } catch {
      setError('No se pudo completar el acceso. Revisa los datos e inténtalo de nuevo.');
    } finally {
      setOcupado(false);
    }
  }

  async function cerrarSesion() {
    try {
      await logout();
      cambiarAcceso(false);
    } catch {
      setError('No se pudo cerrar la sesión. Inténtalo de nuevo.');
    }
  }

  const definirClave = modo === 'invite' || modo === 'recovery';
  const acciones = {
    login: 'Iniciar sesión', signup: 'Crear cuenta', solicitar: 'Enviar enlace',
    invite: 'Aceptar invitación', recovery: 'Cambiar contraseña',
  };

  return (
    <div className={`origen-formulario origen-acceso${autorizado ? " origen-sesion" : ""}`}>
      {autorizado ? (
        <button type="button" onClick={cerrarSesion}>Cerrar sesión</button>
      ) : (
        <form onSubmit={enviar}>
          <fieldset disabled={ocupado}>
            <legend>{acciones[modo]}</legend>
            {!definirClave && <label>Correo electrónico
              <input name="correo" type="email" required autoComplete="email" />
            </label>}
            {modo !== 'solicitar' && <label>Contraseña
              <input name="clave" type="password" required minLength={modo === 'login' ? undefined : 8}
                autoComplete={modo === 'login' ? 'current-password' : 'new-password'} />
            </label>}
            <button type="submit">{acciones[modo]}</button>
          </fieldset>
          {!definirClave && (
            <div className="origen-acciones">
              {[
                ['login', 'Iniciar sesión'],
                ['signup', 'Crear cuenta'],
                ['solicitar', 'Recuperar contraseña'],
              ].filter(([opcion]) => opcion !== modo).map(([opcion, etiqueta]) => (
                <button key={opcion} type="button" disabled={ocupado} onClick={() => {
                  setModo(opcion);
                  setError('');
                  setMensaje('');
                }}>{etiqueta}</button>
              ))}
            </div>
          )}
        </form>
      )}
      {mensaje && <p role="status">{mensaje}</p>}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

export function EditarFicha({ registro, guardar, cancelar }) {
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');

  async function enviar(evento) {
    evento.preventDefault();
    const datos = Object.fromEntries(new FormData(evento.currentTarget));
    setOcupado(true);
    setError('');
    try {
      const respuesta = await fetch('/editar-empresa/' + encodeURIComponent(registro.id), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datos),
      });
      const ficha = await respuesta.json();
      if (!respuesta.ok) {
        setError(ficha.error || 'No se pudo guardar la ficha.');
        return;
      }
      guardar(ficha);
    } catch {
      setError('No se pudo guardar la ficha. Inténtalo de nuevo.');
    } finally {
      setOcupado(false);
    }
  }

  return (
    <form className="origen-edicion" onSubmit={enviar}>
      <fieldset disabled={ocupado}>
        <legend>Editar ficha de {registro.vendedor}</legend>
        <label>Nombre de la persona o negocio
          <input name="vendedor" maxLength={150} required defaultValue={registro.vendedor} />
        </label>
        <label>Hortalizas que vendes
          <textarea name="hortalizas" maxLength={500} rows={3} required defaultValue={registro.hortalizas} />
        </label>
        {[
          ['predio', 'Nombre del predio o sector de cultivo', 150],
          ['comuna', 'Comuna de cultivo', 100],
          ['region', 'Región de cultivo', 150],
          ['correo', 'Correo electrónico', 254],
          ['instagram', 'Instagram', 31],
        ].map(([campo, etiqueta, limite]) => (
          <label key={campo}>{etiqueta}
            <input name={campo} type={campo === 'correo' ? 'email' : 'text'}
              maxLength={limite} defaultValue={registro[campo] ?? ''} />
          </label>
        ))}
        <div className="origen-acciones">
          <button type="submit">{ocupado ? 'Guardando…' : 'Guardar cambios'}</button>
          <button type="button" onClick={cancelar}>Cancelar</button>
        </div>
      </fieldset>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
