import { computed, ref } from 'vue'
import { comoApiError, type ApiError } from '@/core/http/apiError'
import { recortarPagina, totalPaginas } from '@/core/utils/paginacion'
import { viajesApi } from '../api/viajesApi'
import { agruparRutasActivas } from '../domain/rutasActivas'
import type { ViajeResumen } from '../domain/tipos'

/** La API ordena de la salida más lejana a la más antigua: las activas siempre vienen primero. */
const RUTAS_CONSULTADAS = 50
/** De las activas, el conductor ve como máximo las 20 más próximas (la que va en curso, primero). */
export const MAXIMO_RUTAS = 20

/**
 * Viajes publicados por el conductor (sin borradores), para seguir el mapa de su ruta (HU-08).
 * HU-24: solo se muestran las rutas activas (en curso o por salir), agrupadas por día; las
 * pasadas desaparecen de aquí y siguen en Perfil › Historial. HU-26: se ven por páginas.
 */
export function useMisRutas() {
  const rutas = ref<ViajeResumen[]>([])
  const totalPublicadas = ref(0)
  const paginaElegida = ref(1)
  const cargando = ref(false)
  const error = ref<ApiError | null>(null)

  const activas = computed(() => agruparRutasActivas(rutas.value).flatMap((g) => g.rutas))
  const visibles = computed(() => activas.value.slice(0, MAXIMO_RUTAS))
  const totalActivas = computed(() => visibles.value.length)
  /** Si una ruta deja de estar activa y la última página se vacía, se regresa a la anterior. */
  const pagina = computed(() => Math.min(paginaElegida.value, totalPaginas(totalActivas.value)))
  /** Rutas de la página actual, agrupadas: en curso, hoy, mañana, … */
  const grupos = computed(() => agruparRutasActivas(recortarPagina(visibles.value, pagina.value)))
  /** Rutas completadas, canceladas o vencidas que ya no se muestran aquí. */
  const pasadas = computed(() => totalPublicadas.value - activas.value.length)

  async function cargar() {
    cargando.value = true
    error.value = null
    try {
      const { items, total } = await viajesApi.misPublicados(undefined, 1, RUTAS_CONSULTADAS)
      rutas.value = items.filter((v) => v.estado !== 'Borrador')
      totalPublicadas.value = total - (items.length - rutas.value.length)
    } catch (e) {
      error.value = comoApiError(e)
    } finally {
      cargando.value = false
    }
  }

  function irAPagina(destino: number) {
    paginaElegida.value = destino
  }

  return { rutas, grupos, pagina, totalActivas, pasadas, cargando, error, cargar, irAPagina }
}
