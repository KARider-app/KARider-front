import { ref, shallowRef } from 'vue'
import { comoApiError, type ApiError } from '@/core/http/apiError'
import type { PaginaDatos } from '@/core/utils/paginacion'

/**
 * HU-26: lista que se pide a la API página por página. Mientras llega la nueva (o si falla)
 * se conserva la que ya se veía, para que la pantalla no salte.
 */
export function useListaPaginada<T>(pedir: (pagina: number) => Promise<PaginaDatos<T>>) {
  const items = shallowRef<T[]>([])
  const pagina = ref(1)
  const total = ref(0)
  const cargando = ref(false)
  const error = ref<ApiError | null>(null)

  // Si se cambia de filtro o de página antes de que llegue una respuesta, esa respuesta se descarta.
  let consulta = 0

  function mostrar(datos: PaginaDatos<T>) {
    items.value = datos.items
    pagina.value = datos.pagina
    total.value = datos.total
  }

  async function cargar(destino = 1) {
    const id = ++consulta
    cargando.value = true
    error.value = null
    try {
      const datos = await pedir(destino)
      if (id === consulta) mostrar(datos)
    } catch (e) {
      if (id === consulta) error.value = comoApiError(e)
    } finally {
      if (id === consulta) cargando.value = false
    }
  }

  return { items, pagina, total, cargando, error, cargar }
}
