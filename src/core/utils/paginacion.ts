/** HU-26: tarjetas por página; con 6 se completan las filas de 1, 2 y 3 columnas. */
export const POR_PAGINA = 6

/** Lo que la interfaz necesita de una página de la API. */
export interface PaginaDatos<T> {
  items: T[]
  pagina: number
  total: number
}

export const totalPaginas = (total: number, porPagina = POR_PAGINA) =>
  Math.max(1, Math.ceil(total / porPagina))

/** Elementos de la página pedida de una lista que ya está completa en el dispositivo. */
export const recortarPagina = <T>(lista: T[], pagina: number, porPagina = POR_PAGINA) =>
  lista.slice((pagina - 1) * porPagina, pagina * porPagina)

/** Un número de página, o el hueco «…» antes (`salto-inicio`) o después (`salto-fin`) de la actual. */
export type CasillaPagina = number | 'salto-inicio' | 'salto-fin'

const rango = (desde: number, hasta: number) =>
  Array.from({ length: hasta - desde + 1 }, (_, i) => desde + i)

/**
 * Casillas del paginador: siempre la primera, la última y las cercanas a la actual.
 * Nunca pasan de 7, para que quepan en un celular: «1 2 3 4 5 … 25», «1 … 11 12 13 … 25».
 */
export function casillasDePaginas(actual: number, total: number): CasillaPagina[] {
  if (total <= 7) return rango(1, total)
  if (actual <= 4) return [...rango(1, 5), 'salto-fin', total]
  if (actual >= total - 3) return [1, 'salto-inicio', ...rango(total - 4, total)]
  return [1, 'salto-inicio', ...rango(actual - 1, actual + 1), 'salto-fin', total]
}
