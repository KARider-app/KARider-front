import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { aFechaInput, sumarDias } from '@/core/utils/fechas'
import {
  errorApi,
  instalarApiFalsa,
  montar,
  pagina,
  punto,
  vehiculo,
  viajeResumen,
} from '@/__tests__/apoyo/montaje'
import BuscarViajesView from '../BuscarViajesView.vue'
import PublicarRutaPaso1View from '../PublicarRutaPaso1View.vue'

const punto2 = { ...punto, id: 2, nombre: 'Edificio B (IDGS)' }

afterEach(() => {
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

describe('BuscarViajesView (HU-06)', () => {
  const abrir = (rol: 'Pasajero' | 'Conductor' = 'Pasajero') =>
    montar(BuscarViajesView, { ruta: '/viajes', nombre: 'buscar', rol })

  it('lista los viajes con su conductor, horario, ruta y cupos', async () => {
    instalarApiFalsa([
      ['/catalogos/puntos-encuentro', [punto, punto2]],
      [
        '/viajes',
        pagina([
          viajeResumen('v1'),
          viajeResumen('v2', {
            paradas: [],
            conductor: {
              id: 'c2',
              nombreCompleto: 'Rodrigo Salinas',
              carrera: 'Docente IDGS',
              fotoUrl: 'https://example.com/r.png',
              calificacion: 0,
              totalCalificaciones: 0,
            },
          }),
        ]),
      ],
    ])
    const { wrapper } = await abrir()
    const texto = wrapper.text()
    expect(texto).toContain('2 disponibles')
    expect(texto).toContain('Valeria Gómez Ramírez')
    expect(texto).toContain('★ 4.8')
    expect(texto).toContain('Sin calificaciones')
    expect(texto).toContain('Destino: Pachuca de Soto (Plaza Galerías)')
    expect(texto).toContain('Paradas:')
    expect(texto).toContain('2 de 3 cupos libres')
    expect(texto).toContain('Edificio B (IDGS)')
    expect(wrapper.find('img[alt="Rodrigo Salinas"]').exists()).toBe(true)
  })

  it('vuelve a buscar al cambiar orden, punto de encuentro o destino', async () => {
    const buscar = vi.fn<() => unknown>(() => pagina([viajeResumen()]))
    instalarApiFalsa([
      ['/catalogos/puntos-encuentro', [punto, punto2]],
      ['/viajes', buscar],
    ])
    const { wrapper } = await abrir()
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Menor Aporte')!
      .trigger('click')
    await flushPromises()
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Edificio B (IDGS)')!
      .trigger('click')
    await flushPromises()
    await wrapper.get('#buscar-destino').setValue('Tula')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    await wrapper.get('button[aria-label="Limpiar búsqueda"]').trigger('click')
    await flushPromises()
    expect(buscar.mock.calls.length).toBeGreaterThanOrEqual(5)
  })

  it('el conductor sin resultados puede publicar la ruta', async () => {
    instalarApiFalsa([
      ['/catalogos/puntos-encuentro', []],
      ['/viajes', pagina([])],
    ])
    const { wrapper, router } = await abrir('Conductor')
    expect(wrapper.text()).toContain('No se encontraron viajes')
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Publicar Ruta')!
      .trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.name).toBe('publicar-1')
  })

  it('el pasajero sin resultados ve la sugerencia de cuenta de conductor', async () => {
    instalarApiFalsa([
      ['/catalogos/puntos-encuentro', []],
      ['/viajes', pagina([])],
    ])
    const { wrapper } = await abrir()
    await wrapper.get('#buscar-destino').setValue('Tepeji')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.text()).toContain('hacia "Tepeji"')
    expect(wrapper.text()).toContain('Regístralo en tu perfil')
  })

  it('HU-18: un viaje recién publicado aparece solo, sin recargar la página', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] })
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible')
    try {
      let publicados = [viajeResumen('v1')]
      instalarApiFalsa([
        ['/catalogos/puntos-encuentro', []],
        ['/viajes', () => pagina(publicados)],
      ])
      const { wrapper } = await abrir()
      expect(wrapper.findAll('a[href^="/viajes/v"]')).toHaveLength(1)

      publicados = [viajeResumen('v2', { destino: 'Tula de Allende' }), ...publicados]
      vi.advanceTimersByTime(20_000)
      await flushPromises()

      expect(wrapper.text()).toContain('Tula de Allende')
      expect(wrapper.text()).toContain('Se publicó 1 viaje nuevo.')
      expect(wrapper.text()).toContain('2 disponibles')

      publicados = [viajeResumen('v4'), viajeResumen('v3'), ...publicados]
      vi.advanceTimersByTime(20_000)
      await flushPromises()

      expect(wrapper.text()).toContain('Se publicaron 2 viajes nuevos.')
    } finally {
      vi.useRealTimers()
    }
  })

  it('carga más viajes cuando hay otra página', async () => {
    const primera = { ...pagina([viajeResumen('v1')]), tieneSiguiente: true, total: 2 }
    const buscar = vi.fn<(url: string) => unknown>(() => primera)
    instalarApiFalsa([
      ['/catalogos/puntos-encuentro', []],
      ['/viajes', buscar],
    ])
    const { wrapper } = await abrir()
    buscar.mockImplementation(() => ({ ...pagina([viajeResumen('v2')]), total: 2 }))
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Ver más viajes')!
      .trigger('click')
    await flushPromises()
    expect(wrapper.findAll('li')).toHaveLength(2)
  })

  it('muestra el error de búsqueda', async () => {
    instalarApiFalsa([
      ['/catalogos/puntos-encuentro', []],
      ['/viajes', errorApi(500, 'ERROR_SERVIDOR')],
    ])
    const { wrapper } = await abrir()
    expect(wrapper.find('[role="alert"]').exists()).toBe(true)
  })

  it('sin resultados, quien no tiene vehículo va a su perfil para registrarlo', async () => {
    instalarApiFalsa([
      ['/catalogos/puntos-encuentro', [punto]],
      ['/viajes', pagina([])],
    ])
    const { wrapper, router } = await abrir('Pasajero')

    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Quiero ser conductor')!
      .trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.name).toBe('perfil')
  })
})

describe('PublicarRutaPaso1View (HU-04)', () => {
  const abrir = () =>
    montar(PublicarRutaPaso1View, { ruta: '/publicar', nombre: 'publicar-1', rol: 'Conductor' })

  it('muestra las secciones del formulario y la descripción del punto elegido', async () => {
    instalarApiFalsa([
      ['/catalogos/puntos-encuentro', [punto, punto2]],
      ['/vehiculos', [vehiculo]],
    ])
    const { wrapper } = await abrir()
    expect(wrapper.text()).toContain('1. Puntos de la Ruta')
    expect(wrapper.text()).toContain('2. Horario y Capacidad')
    await wrapper.get('select').setValue('1')
    await flushPromises()
    expect(wrapper.text()).toContain('Junto a la caseta de vigilancia principal.')
  })

  it('valida antes de continuar', async () => {
    instalarApiFalsa([
      ['/catalogos/puntos-encuentro', [punto]],
      ['/vehiculos', [vehiculo]],
    ])
    const { wrapper, router } = await abrir()
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(router.currentRoute.value.name).toBe('publicar-1')
    expect(wrapper.findAll('[role="alert"]').length).toBeGreaterThan(0)
  })

  it('avisa si el conductor no tiene vehículo o si fallan los catálogos', async () => {
    instalarApiFalsa([
      ['/catalogos/puntos-encuentro', errorApi(500, 'ERROR_SERVIDOR')],
      ['/vehiculos', []],
    ])
    const { wrapper } = await abrir()
    expect(wrapper.text()).toContain('Aún no tienes un vehículo registrado')
    expect(wrapper.text()).toContain('No pudimos cargar los puntos de encuentro.')
  })

  it('si falla la carga de vehículos, muestra el error', async () => {
    instalarApiFalsa([
      ['/catalogos/puntos-encuentro', [punto]],
      ['/vehiculos', errorApi(500, 'ERROR_SERVIDOR')],
    ])
    const { wrapper } = await abrir()

    expect(wrapper.find('[role="alert"]').exists()).toBe(true)
  })

  it('llena la ruta completa y continúa al paso 2', async () => {
    instalarApiFalsa([
      ['/catalogos/puntos-encuentro', [punto]],
      ['/vehiculos', [vehiculo]],
      [
        '/mapas/lugares',
        [{ nombre: 'Centro', direccion: 'Centro de Tula', latitud: 20.05, longitud: -99.34 }],
      ],
    ])
    const { wrapper, router } = await abrir()

    await wrapper.get('select').setValue('1')
    await wrapper.get('input[placeholder="Ej. Plaza Galerías Pachuca"]').setValue('Centro de Tula')
    await wrapper.get('input[placeholder="Ej. Plaza Galerías Pachuca"]').trigger('blur')
    await wrapper
      .findAll('button')
      .find((b) => b.text().includes('Buscar lugar'))!
      .trigger('click')
    await flushPromises()
    await wrapper.get('button.lugar').trigger('click')
    await wrapper.get('input[placeholder="Ej. Crucero de Tlahuelilpan"]').setValue('El Crucero')
    await wrapper.get('button[aria-label="Agregar parada"]').trigger('click')
    await wrapper.get('input[type="date"]').setValue(aFechaInput(sumarDias(new Date(), 1)))
    await wrapper.get('input[type="time"]').setValue('14:30')
    await wrapper.get('input[type="radio"][value="2"]').setValue()
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(router.currentRoute.value.name).toBe('publicar-2')
  })
})
