import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { aFechaInput, sumarDias } from '@/core/utils/fechas'
import { viajesApi } from '../../api/viajesApi'
import type { PublicarViajeRequest, Vehiculo, ViajeDetalle } from '../../domain/tipos'
import { usePublicarViajeStore } from '../usePublicarViajeStore'

vi.mock('../../api/viajesApi', () => ({
  viajesApi: {
    publicar: vi.fn<(p: PublicarViajeRequest) => Promise<ViajeDetalle>>(),
    misVehiculos: vi.fn<() => Promise<Vehiculo[]>>(),
  },
}))

const publicar = vi.mocked(viajesApi.publicar)
const misVehiculos = vi.mocked(viajesApi.misVehiculos)

describe('usePublicarViajeStore (HU-22)', () => {
  beforeEach(() => {
    sessionStorage.clear()
    setActivePinia(createPinia())
    publicar.mockReset()
    publicar.mockResolvedValue({ id: 'v1' } as ViajeDetalle)
    misVehiculos.mockReset()
  })

  function llenarPaso1(coordenadas: {
    destinoLatitud: number | null
    destinoLongitud: number | null
  }) {
    const store = usePublicarViajeStore()
    Object.assign(store.borrador, {
      puntoEncuentroId: 1,
      destino: 'Tula Centro',
      ...coordenadas,
      paradas: [],
      fecha: aFechaInput(sumarDias(new Date(), 1)),
      hora: '14:30',
      asientos: 3,
    })
    return store
  }

  it('envía a la API las coordenadas del lugar elegido en el mapa', async () => {
    const store = llenarPaso1({ destinoLatitud: 20.0539, destinoLongitud: -99.3412 })

    await store.enviar({ gastoTotal: 150, notas: '', vehiculoId: 'veh1' })

    expect(publicar).toHaveBeenCalledWith(
      expect.objectContaining({
        destino: 'Tula Centro',
        destinoLatitud: 20.0539,
        destinoLongitud: -99.3412,
        publicar: true,
      }),
    )
    // Al terminar, el borrador queda vacío y sin ubicación.
    expect(store.borrador.destinoLatitud).toBeNull()
  })

  it('sin lugar elegido envía null y la API ubica el texto', async () => {
    const store = llenarPaso1({ destinoLatitud: null, destinoLongitud: null })

    await store.enviar({ gastoTotal: 150, notas: '', vehiculoId: '' })

    expect(publicar).toHaveBeenCalledWith(
      expect.objectContaining({ destinoLatitud: null, destinoLongitud: null, publicar: true }),
    )
  })

  it('un borrador guardado antes de la HU-22 se recupera sin ubicación', () => {
    sessionStorage.setItem('karider.borrador-viaje', JSON.stringify({ destino: 'Tula' }))

    const store = usePublicarViajeStore()

    expect(store.borrador.destino).toBe('Tula')
    expect(store.borrador.destinoLatitud).toBeNull()
    expect(store.borrador.destinoLongitud).toBeNull()
  })

  it('con un borrador corrupto en sessionStorage, empieza con uno vacío en vez de fallar', () => {
    sessionStorage.setItem('karider.borrador-viaje', '{esto no es JSON válido')

    const store = usePublicarViajeStore()

    expect(store.borrador.destino).toBe('')
    expect(store.borrador.asientos).toBe(3)
  })

  it('si falla la carga de vehículos, expone el error', async () => {
    misVehiculos.mockRejectedValue(new Error('sin conexión'))
    const store = usePublicarViajeStore()

    await store.cargarVehiculos()

    expect(store.errorVehiculos).not.toBeNull()
    expect(store.vehiculosCargados).toBe(false)
  })

  it('si el vehículo lleva menos pasajeros que los elegidos, ajusta los asientos', async () => {
    const store = llenarPaso1({ destinoLatitud: null, destinoLongitud: null })
    misVehiculos.mockResolvedValue([{ id: 'veh1', capacidad: 2 } as Vehiculo])

    await store.cargarVehiculos()

    expect(store.capacidad).toBe(2)
    expect(store.borrador.asientos).toBe(2)
  })
})
