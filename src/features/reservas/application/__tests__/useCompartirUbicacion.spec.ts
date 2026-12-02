import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { ApiError } from '@/core/http/apiError'
import { viajesApi } from '@/features/viajes/api/viajesApi'
import { useCompartirUbicacion } from '../useCompartirUbicacion'

vi.mock('@/features/viajes/api/viajesApi', () => ({
  viajesApi: {
    compartirUbicacion: vi.fn<(id: string, lat: number, lng: number) => Promise<void>>(),
  },
}))

const compartirUbicacion = vi.mocked(viajesApi.compartirUbicacion)

/** Monta la composable dentro de un componente real para que onBeforeUnmount tenga contexto. */
function montarComposable() {
  let expuesto: ReturnType<typeof useCompartirUbicacion> | undefined
  const Host = defineComponent({
    setup() {
      expuesto = useCompartirUbicacion(() => 'v1')
      return () => h('div')
    },
  })
  const wrapper = mount(Host)
  return { wrapper, api: expuesto! }
}

describe('useCompartirUbicacion (HU-08)', () => {
  let watchPosition: ReturnType<typeof vi.fn>
  let clearWatch: ReturnType<typeof vi.fn>

  beforeEach(() => {
    compartirUbicacion.mockReset()
    watchPosition = vi.fn<(...args: unknown[]) => number>().mockReturnValue(7)
    clearWatch = vi.fn<(id: number) => void>()
    vi.stubGlobal('navigator', {
      ...navigator,
      geolocation: { watchPosition, clearWatch },
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('sin soporte de geolocalización, avisa y no intenta observar la posición', () => {
    vi.stubGlobal('navigator', {})
    const { api } = montarComposable()

    api.iniciar()

    expect(api.compartiendo.value).toBe(false)
    expect(api.error.value).toBe('Tu dispositivo no permite compartir la ubicación.')
  })

  it('al iniciar, observa la posición y vuelve a iniciar no hace nada si ya estaba activo', () => {
    const { api } = montarComposable()

    api.iniciar()
    expect(api.compartiendo.value).toBe(true)
    expect(watchPosition).toHaveBeenCalledTimes(1)

    api.iniciar()
    expect(watchPosition).toHaveBeenCalledTimes(1)
  })

  it('al recibir una posición, la envía y registra la hora del último envío', async () => {
    compartirUbicacion.mockResolvedValue(undefined)
    const { api } = montarComposable()
    api.iniciar()
    const alRecibirPosicion = watchPosition.mock.calls[0]![0]

    await alRecibirPosicion({ coords: { latitude: 20.05, longitude: -99.3 } })

    expect(compartirUbicacion).toHaveBeenCalledWith('v1', 20.05, -99.3)
    expect(api.ultimoEnvio.value).toBeInstanceOf(Date)
    expect(api.error.value).toBeNull()
  })

  it('descarta posiciones demasiado seguidas (antes de los 10 s mínimos)', async () => {
    compartirUbicacion.mockResolvedValue(undefined)
    const { api } = montarComposable()
    api.iniciar()
    const alRecibirPosicion = watchPosition.mock.calls[0]![0]

    await alRecibirPosicion({ coords: { latitude: 20.05, longitude: -99.3 } })
    await alRecibirPosicion({ coords: { latitude: 20.06, longitude: -99.31 } })

    expect(compartirUbicacion).toHaveBeenCalledTimes(1)
  })

  it('si la API rechaza el envío, muestra el error sin dejar de observar', async () => {
    compartirUbicacion.mockRejectedValue(new ApiError(500, 'ERROR_SERVIDOR', 'No se pudo enviar.'))
    const { api } = montarComposable()
    api.iniciar()
    const alRecibirPosicion = watchPosition.mock.calls[0]![0]

    await alRecibirPosicion({ coords: { latitude: 20.05, longitude: -99.3 } })

    expect(api.error.value).toBe('No se pudo enviar.')
    expect(api.compartiendo.value).toBe(true)
  })

  it('si el permiso de ubicación fue negado, avisa y deja de observar', () => {
    const { api } = montarComposable()
    api.iniciar()
    const alFallar = watchPosition.mock.calls[0]![1]

    alFallar({ code: 1, PERMISSION_DENIED: 1 })

    expect(api.error.value).toBe(
      'No diste permiso de ubicación. Actívalo en la configuración de tu navegador.',
    )
    expect(api.compartiendo.value).toBe(false)
    expect(clearWatch).toHaveBeenCalledWith(7)
  })

  it('si el GPS falla por otra razón, muestra un aviso genérico', () => {
    const { api } = montarComposable()
    api.iniciar()
    const alFallar = watchPosition.mock.calls[0]![1]

    alFallar({ code: 2, PERMISSION_DENIED: 1 })

    expect(api.error.value).toBe('No pudimos obtener tu ubicación. Revisa que el GPS esté activo.')
  })

  it('detener() dos veces seguidas no falla, y limpia la observación al desmontar', () => {
    const { wrapper, api } = montarComposable()
    api.iniciar()

    api.detener()
    api.detener()
    expect(clearWatch).toHaveBeenCalledTimes(1)

    api.iniciar()
    wrapper.unmount()
    expect(clearWatch).toHaveBeenCalledTimes(2)
  })
})
