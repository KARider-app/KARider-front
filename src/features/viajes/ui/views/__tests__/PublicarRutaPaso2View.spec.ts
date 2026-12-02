import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ApiError } from '@/core/http/apiError'
import { aFechaInput, sumarDias } from '@/core/utils/fechas'
import { usePublicarViajeStore } from '../../../application/usePublicarViajeStore'
import type { ViajeDetalle } from '../../../domain/tipos'
import PublicarRutaPaso2View from '../PublicarRutaPaso2View.vue'

const Vacia = { template: '<div />' }

function crearRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'inicio', component: Vacia },
      { path: '/publicar', name: 'publicar-1', component: Vacia },
      { path: '/publicar/paso-2', name: 'publicar-2', component: PublicarRutaPaso2View },
      { path: '/viajes/:id', name: 'viaje', component: Vacia },
    ],
  })
}

/** Deja el paso 1 completo y válido, para que la pantalla no redirija de vuelta. */
function completarPaso1() {
  const store = usePublicarViajeStore()
  Object.assign(store.borrador, {
    puntoEncuentroId: 1,
    destino: 'Tula Centro',
    destinoLatitud: null,
    destinoLongitud: null,
    paradas: [],
    fecha: aFechaInput(sumarDias(new Date(), 1)),
    hora: '14:30',
    asientos: 2,
    gastoTotal: '',
    notas: '',
    vehiculoId: '',
  })
  return store
}

async function montar() {
  const router = crearRouter()
  await router.push('/publicar/paso-2')
  await router.isReady()
  const wrapper = mount(PublicarRutaPaso2View, {
    global: { plugins: [router] },
    attachTo: document.body,
  })
  await flushPromises()
  return { wrapper, router }
}

describe('PublicarRutaPaso2View', () => {
  beforeEach(() => {
    sessionStorage.clear()
    setActivePinia(createPinia())
  })
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('si falta el paso 1, regresa a la pantalla anterior sin pedir vehículos', async () => {
    const store = usePublicarViajeStore()
    const cargar = vi.fn<() => Promise<void>>()
    store.cargarVehiculos = cargar
    const { router } = await montar()

    expect(router.currentRoute.value.name).toBe('publicar-1')
    expect(cargar).not.toHaveBeenCalled()
  })

  it('con el paso 1 completo, pide los vehículos si todavía no se han cargado', async () => {
    const store = completarPaso1()
    const cargar = vi.fn<() => Promise<void>>(async () => {
      store.vehiculosCargados = true
    })
    store.cargarVehiculos = cargar
    const { router } = await montar()

    expect(cargar).toHaveBeenCalledOnce()
    expect(router.currentRoute.value.name).toBe('publicar-2')
  })

  it('no vuelve a pedir los vehículos si ya se habían cargado', async () => {
    const store = completarPaso1()
    store.vehiculosCargados = true
    const cargar = vi.fn<() => Promise<void>>()
    store.cargarVehiculos = cargar
    await montar()

    expect(cargar).not.toHaveBeenCalled()
  })

  it('sin vehículos activos, avisa en vez de mostrar el formulario de selección', async () => {
    const store = completarPaso1()
    store.vehiculosCargados = true
    store.vehiculos = []
    const { wrapper } = await montar()

    expect(wrapper.text()).toContain('No tienes vehículos activos registrados.')
  })

  it('con un solo vehículo, muestra su tarjeta directamente', async () => {
    const store = completarPaso1()
    store.vehiculosCargados = true
    store.vehiculos = [
      {
        id: 'v1',
        modelo: 'Nissan Versa',
        color: 'Azul',
        anio: 2022,
        placas: 'HNX-421-C',
        capacidad: 4,
        verificado: true,
      },
    ]
    const { wrapper } = await montar()

    expect(wrapper.find('fieldset').exists()).toBe(false)
    expect(wrapper.text()).toContain('Nissan Versa')
  })

  it('con varios vehículos, cada opción tiene un nombre accesible con modelo, placas y verificación', async () => {
    const store = completarPaso1()
    store.vehiculosCargados = true
    store.vehiculos = [
      {
        id: 'v1',
        modelo: 'Nissan Versa',
        color: 'Azul',
        anio: 2022,
        placas: 'HNX-421-C',
        capacidad: 4,
        verificado: true,
      },
      {
        id: 'v2',
        modelo: 'Chevrolet Aveo',
        color: 'Gris',
        anio: 2019,
        placas: 'HKL-100-A',
        capacidad: 4,
        verificado: false,
      },
    ]
    const { wrapper } = await montar()

    const opciones = wrapper.findAll('label.vehiculos__opcion')
    expect(opciones).toHaveLength(2)
    expect(opciones[0]!.get('span.sr-only').text()).toContain('Nissan Versa Azul, placas HNX-421-C')
    expect(opciones[0]!.get('span.sr-only').text()).toContain('verificado')
    expect(opciones[1]!.get('span.sr-only').text()).toContain('registrado')
    // HU-23: la tarjeta visible ya no dice «Sin verificar».
    expect(opciones[1]!.get('.vehiculos__tarjeta').text()).toContain('Registrado')
    expect(wrapper.text()).not.toContain('Sin verificar')
    expect(opciones[0]!.get('.vehiculos__tarjeta').attributes('aria-hidden')).toBe('true')

    await opciones[1]!.get('input[type="radio"]').setValue()
    expect(store.borrador.vehiculoId).toBe('v2')
  })

  it('si falla la carga de vehículos, muestra el error', async () => {
    const store = completarPaso1()
    store.cargarVehiculos = vi.fn<() => Promise<void>>(async () => {
      store.errorVehiculos = new ApiError(500, 'ERROR_SERVIDOR', 'No se pudieron cargar.')
    })
    const { wrapper } = await montar()

    expect(wrapper.text()).toContain('No se pudieron cargar.')
  })

  it('al publicar con éxito, entra al detalle del viaje recién creado', async () => {
    const store = completarPaso1()
    store.vehiculosCargados = true
    store.vehiculos = [
      {
        id: 'v1',
        modelo: 'Nissan Versa',
        color: 'Azul',
        anio: 2022,
        placas: 'HNX-421-C',
        capacidad: 4,
        verificado: true,
      },
    ]
    store.enviar = vi
      .fn<() => Promise<ViajeDetalle>>()
      .mockResolvedValue({ id: 'v99' } as ViajeDetalle)
    const { wrapper, router } = await montar()

    await wrapper.get('input[type="number"]').setValue(100)
    await wrapper.get('input[type="number"]').trigger('blur')
    await wrapper.get('textarea').setValue('Espacio en cajuela')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(store.borrador.notas).toBe('Espacio en cajuela')
    expect(router.currentRoute.value.name).toBe('viaje')
    expect(router.currentRoute.value.params.id).toBe('v99')
    expect(router.currentRoute.value.query.publicado).toBe('1')
  })

  it('un error del paso 1 (por código) muestra el aviso y el enlace para corregir la ruta', async () => {
    const store = completarPaso1()
    store.vehiculosCargados = true
    store.vehiculos = [
      {
        id: 'v1',
        modelo: 'Nissan Versa',
        color: 'Azul',
        anio: 2022,
        placas: 'HNX-421-C',
        capacidad: 4,
        verificado: true,
      },
    ]
    store.enviar = vi
      .fn<() => Promise<ViajeDetalle>>()
      .mockRejectedValue(new ApiError(409, 'VIAJE_FECHA_PASADA', 'La fecha ya pasó.'))
    const { wrapper, router } = await montar()

    await wrapper.get('input[type="number"]').setValue(100)
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain('La fecha ya pasó.')
    expect(wrapper.get('a.font-bold.underline').text()).toBe('Corregir ruta y horario')
    expect(router.currentRoute.value.name).toBe('publicar-2')
  })

  it('un error con campos ajenos al paso 2 también se trata como error del paso 1', async () => {
    const store = completarPaso1()
    store.vehiculosCargados = true
    store.vehiculos = [
      {
        id: 'v1',
        modelo: 'Nissan Versa',
        color: 'Azul',
        anio: 2022,
        placas: 'HNX-421-C',
        capacidad: 4,
        verificado: true,
      },
    ]
    store.enviar = vi.fn<() => Promise<ViajeDetalle>>().mockRejectedValue(
      new ApiError(400, 'ERROR_VALIDACION', 'Revisa el punto de encuentro.', {
        puntoEncuentroId: ['El punto de encuentro ya no existe.'],
      }),
    )
    const { wrapper } = await montar()

    await wrapper.get('input[type="number"]').setValue(100)
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain('El punto de encuentro ya no existe.')
    expect(wrapper.text()).toContain('Corregir ruta y horario')
  })

  it('un error general del paso 2 se muestra sin el enlace para corregir la ruta', async () => {
    const store = completarPaso1()
    store.vehiculosCargados = true
    store.vehiculos = [
      {
        id: 'v1',
        modelo: 'Nissan Versa',
        color: 'Azul',
        anio: 2022,
        placas: 'HNX-421-C',
        capacidad: 4,
        verificado: true,
      },
    ]
    store.enviar = vi
      .fn<() => Promise<ViajeDetalle>>()
      .mockRejectedValue(new ApiError(500, 'ERROR_SERVIDOR', 'Intenta de nuevo.'))
    const { wrapper } = await montar()

    await wrapper.get('input[type="number"]').setValue(100)
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain('Intenta de nuevo.')
    expect(wrapper.text()).not.toContain('Corregir ruta y horario')
  })

  it('marca las notas cuando la API las rechaza', async () => {
    const store = completarPaso1()
    store.vehiculosCargados = true
    store.enviar = vi
      .fn<typeof store.enviar>()
      .mockRejectedValue(
        new ApiError(400, 'VALIDACION_FALLIDA', 'Inválido.', { notas: ['Notas muy largas.'] }),
      )
    const { wrapper } = await montar()
    await wrapper.get('input[inputmode="decimal"], input[type="number"]').setValue('150')

    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.get('textarea').classes()).toContain('border-red-300')
    expect(wrapper.text()).toContain('Notas muy largas.')
  })
})
