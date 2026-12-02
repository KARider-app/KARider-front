import { ref } from 'vue'
import { comoApiError } from '@/core/http/apiError'
import { recortarPagina, type PaginaDatos } from '@/core/utils/paginacion'
import { useListaPaginada } from '@/shared/composables/useListaPaginada'
import { reservasApi } from '../api/reservasApi'
import type { Reserva } from '../domain/tipos'

const CLAVE_CACHE = 'karider.misReservas'
/** HU-15: reservas más recientes que se guardan para verlas sin conexión (máximo de la API). */
const RESERVAS_SIN_CONEXION = 50

function leerCache(): Reserva[] | null {
  try {
    const guardado = localStorage.getItem(CLAVE_CACHE)
    return guardado ? (JSON.parse(guardado) as Reserva[]) : null
  } catch {
    return null
  }
}

function guardarCache(r: Reserva[]) {
  try {
    localStorage.setItem(CLAVE_CACHE, JSON.stringify(r))
  } catch {
    /* sin almacenamiento disponible: no es crítico */
  }
}

/** La copia sin conexión incluye las demás páginas, aunque el usuario no las haya abierto. */
async function actualizarCache(primera: PaginaDatos<Reserva>) {
  guardarCache(primera.items)
  if (primera.total <= primera.items.length) return
  try {
    guardarCache((await reservasApi.misReservas(undefined, 1, RESERVAS_SIN_CONEXION)).items)
  } catch {
    /* queda guardada la primera página */
  }
}

/** Reservas del usuario (HU-26: por páginas): de aquí se entra al mapa (P8) de las confirmadas. */
export function useMisReservas() {
  /** HU-15: se están mostrando datos guardados localmente, sin conexión al servidor. */
  const sinConexion = ref(false)

  const lista = useListaPaginada<Reserva>(async (pagina) => {
    try {
      const datos = await reservasApi.misReservas(undefined, pagina)
      sinConexion.value = false
      if (pagina === 1) void actualizarCache(datos)
      return datos
    } catch (e) {
      const err = comoApiError(e)
      const cache = err.code === 'SIN_CONEXION' ? leerCache() : null
      sinConexion.value = cache !== null
      if (!cache) throw err
      return { items: recortarPagina(cache, pagina), pagina, total: cache.length }
    }
  })

  return {
    reservas: lista.items,
    pagina: lista.pagina,
    total: lista.total,
    cargando: lista.cargando,
    error: lista.error,
    sinConexion,
    cargar: lista.cargar,
  }
}
