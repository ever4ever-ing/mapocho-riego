import { regions } from '@clregions/data/array/regions';
import { communes } from '@clregions/data/array/communes';

const ordenarPorNombre = (a, b) => a.localeCompare(b, 'es-CL');

export const regionesChile = regions.map(region => ({
  nombre: region.name,
  comunas: communes
    .filter(comuna => comuna.provinceId.startsWith(region.id))
    .map(comuna => comuna.name)
    .sort(ordenarPorNombre),
})).sort((a, b) => ordenarPorNombre(a.nombre, b.nombre));
