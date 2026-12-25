# Mejoras propuestas para `main.jsx`

Documento de revisión del archivo `client/src/main.jsx` realizado el 24 de diciembre de 2026.

## Mejoras importantes

### 1. Evitar divisiones por cero o límites inexistentes

- `PerfilLongitudinal` divide por `cotas.length - 1`. Si solo existe una elevación, el cálculo produce `NaN`.
- `Detalle` usa `limites[m.metal]` sin comprobar que el límite exista.
- Se debe validar que exista al menos una elevación y que el límite correspondiente esté definido antes de realizar los cálculos.

### 2. Proteger datos incompletos

- `estadoTramo` puede devolver `undefined` si aparece un estado desconocido.
- `ResultadoTerritorial` hace lo mismo al consultar `ESTADOS[tramo.estado]`.
- Conviene normalizar los datos recibidos de la API o usar funciones con valores predeterminados seguros.

### 3. Mejorar las consultas asíncronas

- `consultarTerritorio` podría mostrar respuestas obsoletas si el usuario realiza varias consultas seguidas.
- Añadir `AbortController` para cancelar consultas anteriores.
- Verificar `response.ok` antes de interpretar el contenido JSON.
- Deshabilitar consultas concurrentes mientras una consulta está en curso.

### 4. Cancelar solicitudes al desmontar componentes

- `App` podría actualizar el estado después de que el componente haya sido desmontado.
- Usar `AbortController` o comprobar si la solicitud sigue activa antes de modificar el estado.

## Mejoras de estructura

### 5. Dividir el componente principal

`client/src/main.jsx` concentra rutas, mapa, consultas, mediciones y perfiles en un solo archivo. Conviene separar la funcionalidad en:

- `components/mapa/`
- `components/detalle/`
- `components/consulta/`
- `components/layout/`
- `hooks/useDatosMapa.js`
- `hooks/useConsultaTerritorial.js`

### 6. Centralizar la configuración visual

Colores como `ESTADOS`, `FLUJO`, estilos de paneles y niveles de precaución están distribuidos entre componentes y CSS. Sería más fácil mantenerlos en módulos o constantes centrales.

### 7. Usar un sistema de rutas

La selección manual mediante `window.location.pathname` funciona, pero es frágil para autenticación, redirecciones y nuevas páginas. React Router sería una mejora si el proyecto seguirá creciendo.

## Mejoras de experiencia y accesibilidad

### 8. Mejorar validación del formulario

- Añadir `required` al campo de consulta.
- Incorporar `aria-invalid` cuando exista un error.
- Mantener el anuncio del error mediante `role="alert"`.

### 9. Mostrar el diálogo de ingreso una sola vez

`AvisoDeIngreso` muestra el aviso cada vez que `App` se monta.

Conviene mostrarlo una vez por sesión mediante `sessionStorage` o respetar una preferencia persistente del usuario.

### 10. Añadir títulos a todas las rutas

Solo algunas rutas modifican `document.title`.

Faltan títulos explícitos para al menos:

- `/`
- `/aporte`

## Priorización sugerida

1. Validar límites y elevaciones.
2. Normalizar estados y datos de la API.
3. Cancelar solicitudes obsoletas.
4. Mejorar accesibilidad y validación del formulario.
5. Separar componentes y hooks.
6. Incorporar un router si la cantidad de páginas continúa creciendo.

## Validación realizada

- La suite existente pasó 16 pruebas.
- 2 pruebas fallaron por dependencias no instaladas en el entorno: `serverless-http` y `fast-xml-parser`.
- El build no pudo ejecutarse porque `node_modules` no está disponible y `vite` no está instalado en el entorno actual.
- No se realizaron cambios de código durante la revisión inicial.
