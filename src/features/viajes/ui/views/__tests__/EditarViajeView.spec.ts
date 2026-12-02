import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ApiError } from '@/core/http/apiError'
import { useCatalogosStore } from '@/features/catalogos/application/useCatalogosStore'
import { aFechaInput, sumarDias } from '@/core/utils/fechas'
import { viajesApi } from '../../../api/viajesApi'
import type { EditarViajeRequest, ViajeDetalle } from '../../../domain/tipos'
import EditarViajeView from '../EditarViajeView.vue'

// Debe quedar siempre dentro de la ventana "futura y dentro de los próximos 30 días".
const FECHA_SALIDA_FUTURA = `${aFechaInput(sumarDias(new Date(), 2))}T20:30:00.000Z`

vi.mock('../../../api/viajesApi', () => ({
  viajesApi: {
    detalle: vi.fn<(id: string) => Promise<ViajeDetalle>>(),
    editar: vi.fn<(id: string, p: EditarViajeRequest) => Promise<ViajeDetalle>>(),
    buscarLugares: vi.fn<(texto: string) => Promise<unknown[]>>(),
  },
}))

const detalle = vi.mocked(viajesApi.detalle)
const editar = vi.mocked(viajesApi.editar)
const buscarLugares = vi.mocked(viajesApi.buscarLugares)

const Vacia = { template: '<div />' }

function viaje(p: Partial<ViajeDetalle> = {}): ViajeDetalle {
  return {
    id: 'v1',
    conductor: {
      id: 'c1',
      nombreCompleto: 'Dueño',
      carrera: 'ISC',
      fotoUrl: null,
      calificacion: 5,
      totalCalificaciones: 1,
      verificado: true,
      telefono: null,
    },
    vehiculo: { modelo: 'Versa', color: 'Azul', anio: 2022, placas: 'HNX-421-C', verificado: true },
    puntoEncuentro: { id: 1, nombre: 'Entrada UTTT', descripcion: '', latitud: 0, longitud: 0 },
    destino: 'Centro de Tula',
    destinoLatitud: null,
    destinoLongitud: null,
    paradas: [],
    fechaSalida: FECHA_SALIDA_FUTURA,
    gastoTotal: 160,
    aportePorAsiento: 40,
    asientosDisponibles: 1,
    asientosOfrecidos: 3,
    notas: '',
    estado: 'Programado',
    esPropietario: true,
    miReserva: null,
    ...p,
  }
}

async function montar() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/viajes/:id', name: 'viaje', component: Vacia },
      { path: '/viajes/:id/editar', name: 'viaje-editar', component: EditarViajeView },
    ],
  })
  await router.push('/viajes/v1/editar')
  await router.isReady()

  const catalogos = useCatalogosStore()
  catalogos.puntosEncuentro = [
    { id: 1, nombre: 'Entrada UTTT', descripcion: 'Caseta principal', latitud: 0, longitud: 0 },
    { id: 2, nombre: 'Puerta Norte', descripcion: 'Junto a vigilancia', latitud: 0, longitud: 0 },
  ]

  const wrapper = mount(EditarViajeView, { global: { plugins: [router] } })
  await flushPromises()
  return { wrapper, router }
}

function campoPor(wrapper: ReturnType<typeof mount>, etiqueta: string) {
  const label = wrapper.findAll('label.campo__etiqueta').find((l) => l.text() === etiqueta)
  const id = label!.attributes('for')
  return wrapper.get(`#${id}`)
}

describe('EditarViajeView (HU-09)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    detalle.mockReset()
    editar.mockReset()
    buscarLugares.mockReset()
  })

  it('si no se puede cargar el viaje, muestra el error', async () => {
    detalle.mockRejectedValue(new ApiError(404, 'VIAJE_NO_ENCONTRADO', 'No existe.'))
    const { wrapper } = await montar()

    expect(wrapper.text()).toContain('No existe.')
    expect(wrapper.find('form').exists()).toBe(false)
  })

  it('carga el viaje y muestra el formulario con los datos actuales', async () => {
    detalle.mockResolvedValue(viaje())
    const { wrapper } = await montar()

    expect(wrapper.find('form').exists()).toBe(true)
    expect((campoPor(wrapper, 'Destino final').element as HTMLInputElement).value).toBe(
      'Centro de Tula',
    )
    expect(wrapper.text()).not.toContain('serán notificados')
  })

  it('avisa que se notificará a los pasajeros al cambiar un dato relevante con asientos reservados', async () => {
    detalle.mockResolvedValue(viaje({ asientosOfrecidos: 3, asientosDisponibles: 1 }))
    const { wrapper } = await montar()

    await campoPor(wrapper, 'Hora de salida').setValue('21:00')

    expect(wrapper.text()).toContain('2 asientos reservados')
    expect(wrapper.text()).toContain('serán notificados')
  })

  it('no avisa si el cambio no afecta a los pasajeros (ej. notas)', async () => {
    detalle.mockResolvedValue(viaje({ asientosOfrecidos: 3, asientosDisponibles: 1 }))
    const { wrapper } = await montar()

    await wrapper.get('#notas').setValue('Favor de llegar puntual')

    expect(wrapper.text()).not.toContain('serán notificados')
  })

  it('no deja editar un viaje que ya arrancó o terminó', async () => {
    detalle.mockResolvedValue(viaje({ estado: 'EnCurso' }))
    const { wrapper } = await montar()

    expect(wrapper.text()).toContain('Este viaje ya no se puede editar.')
    expect(wrapper.find('form').exists()).toBe(false)
  })

  it('guarda los cambios y regresa al detalle del viaje', async () => {
    detalle.mockResolvedValue(viaje())
    editar.mockResolvedValue(viaje({ destino: 'Nuevo destino' }))
    const { wrapper, router } = await montar()

    await campoPor(wrapper, 'Destino final').setValue('Nuevo destino')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(editar).toHaveBeenCalledWith('v1', expect.objectContaining({ destino: 'Nuevo destino' }))
    expect(router.currentRoute.value.name).toBe('viaje')
    expect(router.currentRoute.value.query.editado).toBe('1')
  })

  it('permite elegir un lugar exacto en el mapa para el destino', async () => {
    detalle.mockResolvedValue(viaje())
    editar.mockResolvedValue(viaje())
    buscarLugares.mockResolvedValue([
      { nombre: 'Centro', direccion: 'Centro de Tula', latitud: 20.05, longitud: -99.34 },
    ])
    const { wrapper } = await montar()

    await wrapper
      .findAll('button')
      .find((b) => b.text().includes('Buscar lugar'))!
      .trigger('click')
    await flushPromises()
    await wrapper.get('button.lugar').trigger('click')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(editar).toHaveBeenCalledWith(
      'v1',
      expect.objectContaining({ destinoLatitud: 20.05, destinoLongitud: -99.34 }),
    )
  })

  it('permite editar el punto de encuentro, la fecha, los asientos y el gasto total', async () => {
    detalle.mockResolvedValue(viaje())
    editar.mockResolvedValue(viaje())
    const { wrapper } = await montar()

    await wrapper.get('select').setValue('2')
    await wrapper.get('input[placeholder="Ej. Plaza Galerías Pachuca"]').trigger('blur')
    await wrapper.get('input[placeholder="Ej. Crucero de Tlahuelilpan"]').setValue('El Crucero')
    await wrapper.get('button[aria-label="Agregar parada"]').trigger('click')
    await wrapper.get('input[type="date"]').setValue(aFechaInput(sumarDias(new Date(), 3)))
    await wrapper.get('input[type="radio"][value="2"]').setValue()
    await wrapper.get('input[type="number"]').setValue(200)
    await wrapper.get('input[type="number"]').trigger('blur')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(editar).toHaveBeenCalledWith(
      'v1',
      expect.objectContaining({
        puntoEncuentroId: 2,
        asientos: 2,
        gastoTotal: 200,
        paradas: ['El Crucero'],
      }),
    )
  })

  it('muestra el error general si la API rechaza el guardado', async () => {
    detalle.mockResolvedValue(viaje())
    editar.mockRejectedValue(new ApiError(409, 'VIAJE_SIN_CUPO', 'Ya no hay cupo suficiente.'))
    const { wrapper } = await montar()

    await campoPor(wrapper, 'Destino final').setValue('Nuevo destino')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain('Ya no hay cupo suficiente.')
  })

  it('con un solo asiento reservado lo dice en singular', async () => {
    detalle.mockResolvedValue(viaje({ asientosDisponibles: 2 }))
    const { wrapper } = await montar()

    await wrapper.get('input[type="time"]').setValue('08:15')

    expect(wrapper.text()).toContain('1 asiento reservado.')
  })

  it('marca las notas cuando la API las rechaza', async () => {
    detalle.mockResolvedValue(viaje())
    editar.mockRejectedValue(
      new ApiError(400, 'VALIDACION_FALLIDA', 'Datos inválidos.', { notas: ['Notas muy largas.'] }),
    )
    const { wrapper } = await montar()
    await wrapper.get('textarea').setValue('Otra nota')

    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.get('textarea').classes()).toContain('border-red-300')
    expect(wrapper.text()).toContain('Notas muy largas.')
  })
})
