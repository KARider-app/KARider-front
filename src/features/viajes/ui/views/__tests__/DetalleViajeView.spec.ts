import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ApiError } from '@/core/http/apiError'
import { viajesApi } from '../../../api/viajesApi'
import { reservasApi } from '@/features/reservas/api/reservasApi'
import type { ViajeDetalle } from '../../../domain/tipos'
import type { Reserva } from '@/features/reservas/domain/tipos'
import DetalleViajeView from '../DetalleViajeView.vue'

vi.mock('../../../api/viajesApi', () => ({
  viajesApi: {
    detalle: vi.fn<(id: string) => Promise<ViajeDetalle>>(),
    publicarBorrador: vi.fn<(id: string) => Promise<ViajeDetalle>>(),
    iniciar: vi.fn<(id: string) => Promise<ViajeDetalle>>(),
    finalizar: vi.fn<(id: string) => Promise<ViajeDetalle>>(),
  },
}))
vi.mock('@/features/reservas/api/reservasApi', () => ({
  reservasApi: { crear: vi.fn<(viajeId: string, asientos: number) => Promise<Reserva>>() },
}))

const detalle = vi.mocked(viajesApi.detalle)
const publicarBorrador = vi.mocked(viajesApi.publicarBorrador)
const iniciar = vi.mocked(viajesApi.iniciar)
const finalizar = vi.mocked(viajesApi.finalizar)
const crear = vi.mocked(reservasApi.crear)

const Vacia = { template: '<div />' }

function viaje(p: Partial<ViajeDetalle> = {}): ViajeDetalle {
  return {
    id: 'v1',
    conductor: {
      id: 'c1',
      nombreCompleto: 'Dueño',
      carrera: 'ISC',
      fotoUrl: null,
      calificacion: 0,
      totalCalificaciones: 0,
      verificado: true,
      telefono: null,
    },
    vehiculo: { modelo: 'Versa', color: 'Azul', anio: 2022, placas: 'HNX-421-C', verificado: true },
    puntoEncuentro: { id: 1, nombre: 'Entrada UTTT', descripcion: '', latitud: 0, longitud: 0 },
    destino: 'Centro de Tula',
    destinoLatitud: null,
    destinoLongitud: null,
    paradas: [],
    fechaSalida: '2026-12-01T20:30:00.000Z',
    gastoTotal: 160,
    aportePorAsiento: 40,
    asientosDisponibles: 3,
    asientosOfrecidos: 3,
    notas: null,
    estado: 'Programado',
    esPropietario: true,
    miReserva: null,
    ...p,
  }
}

async function montar(query = '') {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'inicio', component: Vacia },
      { path: '/viajes/:id', name: 'viaje', component: DetalleViajeView },
      { path: '/viajes/:id/editar', name: 'viaje-editar', component: Vacia },
      { path: '/viajes', name: 'buscar', component: Vacia },
      { path: '/reservas/:id/mapa', name: 'mapa-reserva', component: Vacia },
    ],
  })
  await router.push(`/viajes/v1${query}`)
  await router.isReady()

  const wrapper = mount(DetalleViajeView, { global: { plugins: [router] } })
  await flushPromises()
  return { wrapper, router }
}

describe('DetalleViajeView (HU-09: entrada a edición)', () => {
  beforeEach(() => {
    detalle.mockReset()
  })

  it('el dueño ve EDITAR VIAJE en un viaje programado y lo lleva a la edición', async () => {
    detalle.mockResolvedValue(viaje())
    const { wrapper, router } = await montar()

    const boton = wrapper.findAll('button').find((b) => b.text() === 'EDITAR VIAJE')
    expect(boton).toBeTruthy()

    await boton!.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.name).toBe('viaje-editar')
  })

  it('no muestra EDITAR VIAJE si el viaje ya no se puede modificar', async () => {
    detalle.mockResolvedValue(viaje({ estado: 'EnCurso' }))
    const { wrapper } = await montar()

    expect(wrapper.findAll('button').find((b) => b.text() === 'EDITAR VIAJE')).toBeUndefined()
  })

  it('no muestra EDITAR VIAJE a quien no es el dueño del viaje', async () => {
    detalle.mockResolvedValue(viaje({ esPropietario: false }))
    const { wrapper } = await montar()

    expect(wrapper.findAll('button').find((b) => b.text() === 'EDITAR VIAJE')).toBeUndefined()
  })

  it('avisa "Cambios guardados." al volver de editar con ?editado=1', async () => {
    detalle.mockResolvedValue(viaje())
    const { wrapper } = await montar('?editado=1')

    expect(wrapper.text()).toContain('Cambios guardados.')
  })
})

describe('DetalleViajeView (legado: viajes que quedaron en Borrador antes de quitar esa opción)', () => {
  beforeEach(() => {
    detalle.mockReset()
    publicarBorrador.mockReset()
  })

  it('el dueño puede publicar un viaje que quedó en Borrador', async () => {
    detalle.mockResolvedValue(viaje({ estado: 'Borrador' }))
    publicarBorrador.mockResolvedValue(viaje({ estado: 'Programado' }))
    const { wrapper } = await montar()

    const boton = wrapper.findAll('button').find((b) => b.text() === 'Publicar ahora')
    expect(boton).toBeTruthy()

    await boton!.trigger('click')
    await flushPromises()

    expect(publicarBorrador).toHaveBeenCalledWith('v1')
    expect(wrapper.findAll('button').find((b) => b.text() === 'Publicar ahora')).toBeUndefined()
  })
})

describe('DetalleViajeView (HU-11: iniciar y finalizar viaje)', () => {
  beforeEach(() => {
    detalle.mockReset()
    iniciar.mockReset()
    finalizar.mockReset()
  })

  it('el dueño ve Iniciar viaje en un viaje programado y lo pasa a En curso', async () => {
    detalle.mockResolvedValue(viaje({ estado: 'Programado' }))
    iniciar.mockResolvedValue(viaje({ estado: 'EnCurso' }))
    const { wrapper } = await montar()

    const boton = wrapper.findAll('button').find((b) => b.text() === 'Iniciar viaje')
    expect(boton).toBeTruthy()

    await boton!.trigger('click')
    await flushPromises()
    expect(iniciar).toHaveBeenCalledWith('v1')
    expect(wrapper.text()).toContain('En curso')
  })

  it('no muestra Iniciar viaje a quien no es el dueño', async () => {
    detalle.mockResolvedValue(viaje({ estado: 'Programado', esPropietario: false }))
    const { wrapper } = await montar()

    expect(wrapper.findAll('button').find((b) => b.text() === 'Iniciar viaje')).toBeUndefined()
  })

  it('el dueño ve Finalizar viaje en un viaje en curso y lo marca como completado', async () => {
    detalle.mockResolvedValue(viaje({ estado: 'EnCurso' }))
    finalizar.mockResolvedValue(viaje({ estado: 'Completado' }))
    const { wrapper } = await montar()

    const boton = wrapper.findAll('button').find((b) => b.text() === 'Finalizar viaje')
    expect(boton).toBeTruthy()

    await boton!.trigger('click')
    await flushPromises()
    expect(finalizar).toHaveBeenCalledWith('v1')
    expect(wrapper.text()).toContain('Completado')
  })

  it('no muestra Finalizar viaje en un viaje programado', async () => {
    detalle.mockResolvedValue(viaje({ estado: 'Programado' }))
    const { wrapper } = await montar()

    expect(wrapper.findAll('button').find((b) => b.text() === 'Finalizar viaje')).toBeUndefined()
  })
})

describe('DetalleViajeView (HU-07: apartar un lugar desde el detalle)', () => {
  beforeEach(() => {
    detalle.mockReset()
    crear.mockReset()
  })

  it('al confirmarse la reserva, entra directo al mapa', async () => {
    detalle.mockResolvedValue(viaje({ esPropietario: false }))
    crear.mockResolvedValue({
      id: 'r1',
      folio: 'KAR-UTTT-2026-0001',
      estado: 'Confirmada',
      asientos: 1,
      montoAporte: 40,
      aportePagado: false,
      creadoEn: '2026-12-01T00:00:00.000Z',
    } as never)
    const { wrapper, router } = await montar()

    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(router.currentRoute.value.name).toBe('mapa-reserva')
    expect(router.currentRoute.value.params.id).toBe('r1')
  })

  it('si la reserva queda pendiente, muestra el folio y vuelve a pedir el viaje', async () => {
    detalle.mockResolvedValue(viaje({ esPropietario: false }))
    crear.mockResolvedValue({
      id: 'r2',
      folio: 'KAR-UTTT-2026-0002',
      estado: 'Pendiente',
      asientos: 1,
      montoAporte: 40,
      aportePagado: false,
      creadoEn: '2026-12-01T00:00:00.000Z',
    } as never)
    const { wrapper, router } = await montar()

    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(router.currentRoute.value.query.folio).toBe('KAR-UTTT-2026-0002')
    expect(detalle).toHaveBeenCalledTimes(2)
  })

  it('si otro pasajero se queda con el cupo, vuelve a pedir el viaje', async () => {
    detalle.mockResolvedValue(viaje({ esPropietario: false }))
    crear.mockRejectedValue(new ApiError(409, 'VIAJE_SIN_CUPO', 'Ya no hay cupo.'))
    const { wrapper } = await montar()

    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(detalle).toHaveBeenCalledTimes(2)
  })
})

describe('DetalleViajeView: avisos y datos de la ruta', () => {
  beforeEach(() => {
    detalle.mockReset()
  })

  it('si el viaje no existe o falla la carga, muestra el error', async () => {
    detalle.mockRejectedValue({ response: undefined })
    const { wrapper } = await montar()

    expect(wrapper.find('[role="alert"]').exists()).toBe(true)
  })

  it('al volver de publicar, celebra la publicación', async () => {
    detalle.mockResolvedValue(viaje({ estado: 'Programado' }))
    const { wrapper } = await montar('?publicado=1')

    expect(wrapper.text()).toContain('¡Tu ruta ya está publicada en el campus UTTT!')
  })

  it('tras reservar y volver con folio, muestra la solicitud enviada', async () => {
    detalle.mockResolvedValue(
      viaje({
        esPropietario: false,
        miReserva: {
          id: 'r2',
          folio: 'KAR-UTTT-2026-0002',
          estado: 'Pendiente',
          asientos: 1,
          montoAporte: 40,
        } as never,
      }),
    )
    const { wrapper } = await montar('?folio=KAR-UTTT-2026-0002')

    expect(wrapper.text()).toContain('Solicitud enviada. Tu folio es KAR-UTTT-2026-0002.')
  })

  it('muestra las paradas intermedias del itinerario', async () => {
    detalle.mockResolvedValue(viaje({ paradas: [{ orden: 1, nombre: 'El Crucero' }] }))
    const { wrapper } = await montar()

    expect(wrapper.text()).toContain('El Crucero')
  })

  it('con una reserva confirmada, ofrece ver la ubicación en tiempo real', async () => {
    detalle.mockResolvedValue(
      viaje({
        esPropietario: false,
        miReserva: { id: 'r3', estado: 'Confirmada', folio: 'KAR-UTTT-2026-0003' } as never,
      }),
    )
    const { wrapper } = await montar()

    expect(wrapper.text()).toContain('Ver Ubicación y Mapa en Tiempo Real')
  })

  it('cuando el punto de partida tiene descripción, la muestra', async () => {
    detalle.mockResolvedValue(
      viaje({
        puntoEncuentro: {
          id: 1,
          nombre: 'Entrada UTTT',
          descripcion: 'Junto a la caseta',
          latitud: 0,
          longitud: 0,
        },
      }),
    )
    const { wrapper } = await montar()

    expect(wrapper.text()).toContain('Junto a la caseta')
  })

  it('cuando el vehículo no está verificado, no muestra la insignia', async () => {
    detalle.mockResolvedValue(
      viaje({
        vehiculo: {
          modelo: 'Versa',
          color: 'Azul',
          anio: 2022,
          placas: 'HNX-421-C',
          verificado: false,
        },
      }),
    )
    const { wrapper } = await montar()

    const seccionVehiculo = wrapper
      .findAll('section')
      .find((s) => s.text().includes('Vehículo de Traslado'))!
    expect(seccionVehiculo.text()).not.toContain('Verificado')
  })

  it('cuando el conductor dejó una nota, la muestra', async () => {
    detalle.mockResolvedValue(viaje({ notas: 'Favor de llegar 10 min antes.' }))
    const { wrapper } = await montar()

    expect(wrapper.text()).toContain('Nota del conductor')
    expect(wrapper.text()).toContain('Favor de llegar 10 min antes.')
  })

  describe('en pantallas de escritorio', () => {
    beforeEach(() => {
      vi.stubGlobal('matchMedia', (query: string) => ({
        matches: true,
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      }))
    })

    afterEach(() => {
      vi.unstubAllGlobals()
    })

    it('muestra el panel de reserva en la columna lateral en vez de fijo abajo', async () => {
      detalle.mockResolvedValue(viaje({ estado: 'Programado', esPropietario: false }))
      const { wrapper } = await montar()

      expect(wrapper.find('form').exists()).toBe(true)
    })
  })

  it('al salir de la pantalla no pide un viaje sin identificador', async () => {
    detalle.mockResolvedValue(viaje())
    const { router } = await montar()
    detalle.mockClear()

    await router.push('/')
    await flushPromises()

    expect(detalle).not.toHaveBeenCalled()
  })
})
