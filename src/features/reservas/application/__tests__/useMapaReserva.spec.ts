import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { ApiError } from '@/core/http/apiError'
import { reservasApi } from '../../api/reservasApi'
import { viajesApi } from '@/features/viajes/api/viajesApi'
import type {
  LlegadaConductor,
  RutaViaje,
  UbicacionConductor,
} from '@/features/viajes/domain/tipos'
import type { Reserva } from '../../domain/tipos'
import { useMapaReserva } from '../useMapaReserva'

vi.mock('../../api/reservasApi', () => ({
  reservasApi: { obtener: vi.fn<(id: string) => Promise<Reserva>>() },
}))
vi.mock('@/features/viajes/api/viajesApi', () => ({
  viajesApi: {
    ubicacion: vi.fn<(id: string) => Promise<UbicacionConductor>>(),
    ruta: vi.fn<(id: string) => Promise<RutaViaje>>(),
    llegada: vi.fn<(id: string) => Promise<LlegadaConductor>>(),
  },
}))

const obtener = vi.mocked(reservasApi.obtener)
const ruta = vi.mocked(viajesApi.ruta)
const ubicacionApi = vi.mocked(viajesApi.ubicacion)
const llegada = vi.mocked(viajesApi.llegada)

function reserva(estadoViaje: 'Programado' | 'Cancelado' = 'Programado'): Reserva {
  return {
    id: 'r1',
    folio: 'KAR-UTTT-2026-000123',
    estado: 'Confirmada',
    asientos: 1,
    montoAporte: 40,
    aportePagado: false,
    creadoEn: '2026-11-01T00:00:00.000Z',
    respondidaEn: '2026-11-01T00:05:00.000Z',
    viaje: {
      id: 'v1',
      destino: 'Centro de Tula',
      fechaSalida: '2026-11-01T20:00:00.000Z',
      estado: estadoViaje,
      puntoEncuentro: { id: 1, nombre: 'Entrada UTTT', descripcion: '', latitud: 0, longitud: 0 },
      conductor: {
        id: 'c1',
        nombreCompleto: 'Conductor de prueba',
        fotoUrl: null,
        calificacion: 0,
        telefono: '7731234567',
      },
      vehiculo: 'Nissan Versa',
      placas: 'HNX421BCD',
    },
  }
}

describe('useMapaReserva (HU-15: datos de la reserva sin conexión)', () => {
  beforeEach(() => {
    obtener.mockReset()
    ruta.mockReset()
    ubicacionApi.mockReset()
    llegada.mockReset()
    localStorage.clear()
  })
  afterEach(() => {
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  it('antes de cargar la reserva, la distancia y los minutos estimados son nulos', () => {
    const { distancia, minutos } = useMapaReserva()

    expect(distancia.value).toBeNull()
    expect(minutos.value).toBeNull()
  })

  it('guarda la reserva en caché al cargarla con éxito', async () => {
    // Viaje cancelado: evita entrar al flujo de polling de ubicación, fuera del alcance de esta prueba.
    obtener.mockResolvedValue(reserva('Cancelado'))
    ruta.mockRejectedValue(new Error('sin ruta'))
    const { reserva: r, sinConexionDatos, cargar } = useMapaReserva()

    await cargar('r1')

    expect(r.value?.folio).toBe('KAR-UTTT-2026-000123')
    expect(sinConexionDatos.value).toBe(false)
    expect(localStorage.getItem('karider.reserva.r1')).toContain('KAR-UTTT-2026-000123')
  })

  it('sin conexión y con caché previa, muestra folio, punto de encuentro y contacto guardados', async () => {
    obtener.mockResolvedValueOnce(reserva('Cancelado'))
    ruta.mockRejectedValue(new Error('sin ruta'))
    const primero = useMapaReserva()
    await primero.cargar('r1')

    obtener.mockRejectedValueOnce(new ApiError(0, 'SIN_CONEXION', 'No hay conexión.'))
    const { reserva: r, sinConexionDatos, error, cargar } = useMapaReserva()
    await cargar('r1')

    expect(sinConexionDatos.value).toBe(true)
    expect(error.value).toBeNull()
    expect(r.value?.folio).toBe('KAR-UTTT-2026-000123')
    expect(r.value?.viaje.puntoEncuentro.nombre).toBe('Entrada UTTT')
    expect(r.value?.viaje.conductor.telefono).toBe('7731234567')
  })

  it('sin conexión y sin caché previa, muestra el error normal', async () => {
    obtener.mockRejectedValue(new ApiError(0, 'SIN_CONEXION', 'No hay conexión.'))
    const { reserva: r, sinConexionDatos, error, cargar } = useMapaReserva()

    await cargar('r1')

    expect(sinConexionDatos.value).toBe(false)
    expect(error.value?.code).toBe('SIN_CONEXION')
    expect(r.value).toBeNull()
  })

  describe('con un viaje activo: consulta y sondea la ubicación del conductor', () => {
    it('sin conexión al pedir la ubicación, usa la última conocida en caché', async () => {
      localStorage.setItem(
        'karider.ubicacion.v1',
        JSON.stringify({ latitud: 20.05, longitud: -99.3 }),
      )
      obtener.mockResolvedValue(reserva('Programado'))
      ruta.mockRejectedValue(new Error('sin ruta'))
      ubicacionApi.mockRejectedValue(new ApiError(0, 'SIN_CONEXION', 'No hay conexión.'))
      const { ubicacion, sinConexion, esperandoConductor, error, cargar } = useMapaReserva()

      await cargar('r1')

      expect(sinConexion.value).toBe(true)
      expect(esperandoConductor.value).toBe(false)
      expect(error.value).toBeNull()
      expect(ubicacion.value).toEqual({ latitud: 20.05, longitud: -99.3 })
    })

    it('con una caché de ubicación corrupta, no revienta y queda sin ubicación', async () => {
      localStorage.setItem('karider.ubicacion.v1', '{esto no es JSON válido')
      obtener.mockResolvedValue(reserva('Programado'))
      ruta.mockRejectedValue(new Error('sin ruta'))
      ubicacionApi.mockRejectedValue(new ApiError(0, 'SIN_CONEXION', 'No hay conexión.'))
      const { ubicacion, sinConexion, cargar } = useMapaReserva()

      await cargar('r1')

      expect(sinConexion.value).toBe(true)
      expect(ubicacion.value).toBeNull()
    })

    it('con una caché de reserva corrupta, no revienta y cae al error normal', async () => {
      localStorage.setItem('karider.reserva.r1', '{esto no es JSON válido')
      obtener.mockRejectedValue(new ApiError(0, 'SIN_CONEXION', 'No hay conexión.'))
      const { reserva: r, error, cargar } = useMapaReserva()

      await cargar('r1')

      expect(r.value).toBeNull()
      expect(error.value?.code).toBe('SIN_CONEXION')
    })

    it('con un error que no es de conexión ni de ubicación no disponible, lo muestra', async () => {
      obtener.mockResolvedValue(reserva('Programado'))
      ruta.mockRejectedValue(new Error('sin ruta'))
      ubicacionApi.mockRejectedValue(new ApiError(500, 'ERROR_SERVIDOR', 'Error interno.'))
      const { error, sinConexion, esperandoConductor, cargar } = useMapaReserva()

      await cargar('r1')

      expect(error.value?.code).toBe('ERROR_SERVIDOR')
      expect(sinConexion.value).toBe(false)
      expect(esperandoConductor.value).toBe(false)
    })

    it('mientras la pantalla está visible, vuelve a consultar cada INTERVALO_MS', async () => {
      vi.useFakeTimers()
      Object.defineProperty(document, 'hidden', { value: false, configurable: true })
      obtener.mockResolvedValue(reserva('Programado'))
      ruta.mockRejectedValue(new Error('sin ruta'))
      llegada.mockRejectedValue(new Error('sin llegada'))
      ubicacionApi.mockResolvedValue({ latitud: 20.05, longitud: -99.3 } as never)
      const { cargar } = useMapaReserva()

      await cargar('r1')
      expect(ubicacionApi).toHaveBeenCalledTimes(1)

      await vi.advanceTimersByTimeAsync(12_000)
      expect(ubicacionApi).toHaveBeenCalledTimes(2)
    })

    it('con la pestaña oculta, no consulta pero sigue programando el siguiente intento', async () => {
      vi.useFakeTimers()
      obtener.mockResolvedValue(reserva('Programado'))
      ruta.mockRejectedValue(new Error('sin ruta'))
      llegada.mockRejectedValue(new Error('sin llegada'))
      ubicacionApi.mockResolvedValue({ latitud: 20.05, longitud: -99.3 } as never)
      const { cargar } = useMapaReserva()
      await cargar('r1')
      expect(ubicacionApi).toHaveBeenCalledTimes(1)

      Object.defineProperty(document, 'hidden', { value: true, configurable: true })
      await vi.advanceTimersByTimeAsync(12_000)
      expect(ubicacionApi).toHaveBeenCalledTimes(1)

      Object.defineProperty(document, 'hidden', { value: false, configurable: true })
      await vi.advanceTimersByTimeAsync(12_000)
      expect(ubicacionApi).toHaveBeenCalledTimes(2)
    })

    it('al desmontar antes de que la ubicación responda, no programa un siguiente intento', async () => {
      vi.useFakeTimers()
      Object.defineProperty(document, 'hidden', { value: false, configurable: true })
      obtener.mockResolvedValue(reserva('Programado'))
      ruta.mockRejectedValue(new Error('sin ruta'))
      llegada.mockRejectedValue(new Error('sin llegada'))
      let responder: (u: UbicacionConductor) => void = () => {}
      ubicacionApi.mockImplementationOnce(() => new Promise((r) => (responder = r)))

      let composable!: ReturnType<typeof useMapaReserva>
      const Anfitrion = defineComponent({
        setup() {
          composable = useMapaReserva()
          return () => null
        },
      })
      const wrapper = mount(Anfitrion)
      const cargando = composable.cargar('r1')
      await flushPromises()
      expect(ubicacionApi).toHaveBeenCalledTimes(1)

      wrapper.unmount()
      responder({ latitud: 20.05, longitud: -99.3 } as never)
      await cargando

      ubicacionApi.mockResolvedValue({ latitud: 20.06, longitud: -99.31 } as never)
      await vi.advanceTimersByTimeAsync(24_000)
      expect(ubicacionApi).toHaveBeenCalledTimes(1)
    })
  })
})
