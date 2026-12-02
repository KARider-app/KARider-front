import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { viajesApi } from '@/features/viajes/api/viajesApi'
import CompartirUbicacion from '../CompartirUbicacion.vue'

vi.mock('@/features/viajes/api/viajesApi', () => ({
  viajesApi: {
    compartirUbicacion: vi.fn<(id: string, lat: number, lng: number) => Promise<void>>(),
  },
}))

const compartirUbicacion = vi.mocked(viajesApi.compartirUbicacion)

describe('CompartirUbicacion (HU-08)', () => {
  let watchPosition: ReturnType<typeof vi.fn>

  beforeEach(() => {
    compartirUbicacion.mockReset().mockResolvedValue(undefined)
    watchPosition = vi.fn<(...args: unknown[]) => number>().mockReturnValue(1)
    vi.stubGlobal('navigator', {
      ...navigator,
      geolocation: { watchPosition, clearWatch: vi.fn<(id: number) => void>() },
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('antes de compartir, muestra el botón para iniciar sin la hora de última actualización', () => {
    const wrapper = mount(CompartirUbicacion, { props: { viajeId: 'v1' } })

    expect(wrapper.text()).toContain('Compartir mi ubicación')
    expect(wrapper.text()).not.toContain('última actualización')
  })

  it('al compartir, cambia al botón de detener y muestra la hora del último envío', async () => {
    const wrapper = mount(CompartirUbicacion, { props: { viajeId: 'v1' } })

    await wrapper.get('button').trigger('click')
    const alRecibirPosicion = watchPosition.mock.calls[0]![0]
    await alRecibirPosicion({ coords: { latitude: 20.05, longitude: -99.3 } })
    await wrapper.vm.$nextTick()

    expect(wrapper.text()).toContain('Dejar de compartir')
    expect(wrapper.text()).toContain('última actualización')

    await wrapper.get('button').trigger('click')
    expect(wrapper.text()).toContain('Compartir mi ubicación')
  })

  it('si el GPS falla, muestra el error', async () => {
    const wrapper = mount(CompartirUbicacion, { props: { viajeId: 'v1' } })

    await wrapper.get('button').trigger('click')
    const alFallar = watchPosition.mock.calls[0]![1]
    alFallar({ code: 1, PERMISSION_DENIED: 1 })
    await wrapper.vm.$nextTick()

    expect(wrapper.text()).toContain('No diste permiso de ubicación.')
  })
})
