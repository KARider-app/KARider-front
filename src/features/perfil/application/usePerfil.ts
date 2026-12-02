import { ref } from 'vue'
import { comoApiError, type ApiError } from '@/core/http/apiError'
import { useListaPaginada } from '@/shared/composables/useListaPaginada'
import { perfilApi } from '../api/perfilApi'
import type {
  CalificacionPendiente,
  CalificarRequest,
  Credenciales,
  FiltroRolHistorial,
  HistorialItem,
  Perfil,
  Reputacion,
} from '../domain/tipos'

/** Datos del perfil del usuario autenticado: estadísticas, historial, reputación y credenciales (P13-P15). */
export function usePerfil() {
  const perfil = ref<Perfil | null>(null)
  const cargandoPerfil = ref(false)
  const errorPerfil = ref<ApiError | null>(null)

  const filtroRol = ref<FiltroRolHistorial>('Todos')
  const historial = useListaPaginada<HistorialItem>((pagina) =>
    perfilApi.historial(filtroRol.value, pagina),
  )

  const reputacion = ref<Reputacion | null>(null)
  const cargandoReputacion = ref(false)
  const errorReputacion = ref<ApiError | null>(null)

  const credenciales = ref<Credenciales | null>(null)
  const cargandoCredenciales = ref(false)
  const errorCredenciales = ref<ApiError | null>(null)

  const pendientes = ref<CalificacionPendiente[]>([])

  async function cargarPerfil() {
    cargandoPerfil.value = true
    errorPerfil.value = null
    try {
      perfil.value = await perfilApi.obtener()
    } catch (e) {
      errorPerfil.value = comoApiError(e)
    } finally {
      cargandoPerfil.value = false
    }
  }

  /** HU-26: al cambiar de filtro se empieza en la primera página. */
  function cargarHistorial(rol: FiltroRolHistorial) {
    filtroRol.value = rol
    return historial.cargar(1)
  }

  /** HU-26: `pagina` es la de las reseñas; el promedio y las etiquetas no cambian. */
  async function cargarReputacion(pagina = 1) {
    cargandoReputacion.value = true
    errorReputacion.value = null
    try {
      reputacion.value = await perfilApi.calificaciones(pagina)
    } catch (e) {
      errorReputacion.value = comoApiError(e)
    } finally {
      cargandoReputacion.value = false
    }
  }

  async function cargarCredenciales() {
    cargandoCredenciales.value = true
    errorCredenciales.value = null
    try {
      credenciales.value = await perfilApi.credenciales()
    } catch (e) {
      errorCredenciales.value = comoApiError(e)
    } finally {
      cargandoCredenciales.value = false
    }
  }

  async function cargarPendientes() {
    try {
      pendientes.value = await perfilApi.pendientes()
    } catch {
      /* no bloquea la pantalla: solo oculta la acción de evaluar */
    }
  }

  /** Compañeros de ese viaje que el usuario aún no califica (un conductor puede tener varios). */
  function pendientesDe(viajeId: string): CalificacionPendiente[] {
    return pendientes.value.filter((p) => p.viajeId === viajeId)
  }

  async function calificar(request: CalificarRequest) {
    await perfilApi.calificar(request)
    pendientes.value = pendientes.value.filter(
      (p) => p.viajeId !== request.viajeId || p.evaluadoId !== request.evaluadoId,
    )
  }

  return {
    perfil,
    cargandoPerfil,
    errorPerfil,
    cargarPerfil,
    historial: historial.items,
    paginaHistorial: historial.pagina,
    totalHistorial: historial.total,
    cargandoHistorial: historial.cargando,
    errorHistorial: historial.error,
    irAPaginaHistorial: historial.cargar,
    filtroRol,
    cargarHistorial,
    reputacion,
    cargandoReputacion,
    errorReputacion,
    cargarReputacion,
    credenciales,
    cargandoCredenciales,
    errorCredenciales,
    cargarCredenciales,
    pendientes,
    cargarPendientes,
    pendientesDe,
    calificar,
  }
}
