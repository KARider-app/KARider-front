import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { instalarNavegadorConPush } from '@/__tests__/apoyo/navegadorPush'
import {
  credenciales,
  errorApi,
  historial,
  instalarApiFalsa,
  montar,
  pagina,
  pendientes,
  perfil,
  reputacion,
  vehiculo,
  type MapaApi,
} from '@/__tests__/apoyo/montaje'
import { apiClient } from '@/core/http/apiClient'
import PerfilView from '../PerfilView.vue'

const base = (extra: MapaApi = []): MapaApi => [
  ...extra,
  ['/perfil', perfil('Conductor')],
  ['/perfil/historial', pagina(historial)],
  ['/perfil/calificaciones', reputacion],
  ['/perfil/credenciales', credenciales()],
  ['/calificaciones/pendientes', pendientes],
  ['/calificaciones', null],
]

const abrir = () => montar(PerfilView, { ruta: '/perfil', nombre: 'perfil', rol: 'Conductor' })

async function pestana(wrapper: Awaited<ReturnType<typeof abrir>>['wrapper'], texto: string) {
  await wrapper
    .findAll('button')
    .find((b) => b.text() === texto)!
    .trigger('click')
  await flushPromises()
}

describe('PerfilView (P13-P15)', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    document.body.innerHTML = ''
  })

  it('muestra los datos, estadísticas e historial del usuario', async () => {
    instalarApiFalsa(base())
    const { wrapper } = await abrir()
    const texto = wrapper.text()
    expect(texto).toContain('Carlos Mendoza López')
    expect(texto).toContain('Matrícula: 22300630')
    expect(texto).toContain('7° Cuatrimestre')
    expect(texto).toContain('Viajes Hechos')
    expect(texto).toContain('Registro Histórico de Viajes (2)')
    expect(texto).toContain('Como pasajero')
    expect(texto).toContain('Como conductor')
    expect(texto).toContain('Aporte de combustible liquidado')
  })

  it('con foto de perfil, muestra la imagen en vez de las iniciales', async () => {
    instalarApiFalsa(
      base([['/perfil', { ...perfil('Conductor'), fotoUrl: 'https://cdn.example.com/foto.jpg' }]]),
    )
    const { wrapper } = await abrir()
    const img = wrapper.find('header img')
    expect(img.exists()).toBe(true)
    expect(img.attributes('src')).toBe('https://cdn.example.com/foto.jpg')
  })

  it('con el correo sin verificar, no muestra la insignia UTTT Verificado', async () => {
    instalarApiFalsa(base([['/perfil', { ...perfil('Conductor'), correoVerificado: false }]]))
    const { wrapper } = await abrir()
    expect(wrapper.get('header').text()).not.toContain('UTTT Verificado')
  })

  it('sin nombre completo, no revienta al calcular las iniciales', async () => {
    instalarApiFalsa(base([['/perfil', { ...perfil('Conductor'), nombreCompleto: '' }]]))
    const { wrapper } = await abrir()
    expect(wrapper.find('header').exists()).toBe(true)
  })

  it('HU-17: un conductor en modo pasajero ve «Pasajero» en la cabecera, no «Conductor»', async () => {
    instalarApiFalsa(base())
    const { wrapper } = await montar(PerfilView, {
      ruta: '/perfil',
      nombre: 'perfil',
      rol: 'Conductor',
      modo: 'Pasajero',
    })

    const cabecera = wrapper.get('header').text()
    expect(cabecera).toContain('Pasajero')
    expect(cabecera).not.toContain('Conductor')
  })

  it('filtra el historial por rol', async () => {
    const historialPorRol = vi.fn<() => unknown>(() => pagina([historial[1]]))
    instalarApiFalsa(base([['/perfil/historial', historialPorRol]]))
    const { wrapper } = await abrir()
    await pestana(wrapper, 'Conductor')
    expect(historialPorRol).toHaveBeenCalledTimes(2)
    expect(wrapper.text()).toContain('Registro Histórico de Viajes (1)')
  })

  it('HU-10 criterio 3: sin viajes muestra el estado vacío y las estadísticas en cero', async () => {
    const sinViajes = {
      ...perfil('Conductor'),
      estadisticas: {
        viajesRealizados: 0,
        viajesComoConductor: 0,
        viajesComoPasajero: 0,
        ahorroCombustible: 0,
        co2EvitadoKg: 0,
      },
    }
    instalarApiFalsa(
      base([
        ['/perfil', sinViajes],
        ['/perfil/historial', pagina([])],
      ]),
    )
    const { wrapper } = await abrir()
    const texto = wrapper.text()
    expect(texto).toContain('Aún no tienes viajes registrados')
    expect(texto).toContain('Registro Histórico de Viajes (0)')
    const estadisticas = wrapper.get('[aria-label="Estadísticas"]').text()
    expect(estadisticas).toContain('0Viajes Hechos')
  })

  it('HU-23: la cabecera solo muestra los viajes hechos, sin ahorro de gasolina ni CO₂', async () => {
    instalarApiFalsa(base())
    const { wrapper } = await abrir()

    const estadisticas = wrapper.get('[aria-label="Estadísticas"]').text()
    expect(estadisticas).toContain('Viajes Hechos')
    expect(estadisticas).not.toContain('Ahorro')
    expect(estadisticas).not.toContain('CO₂')
    expect(estadisticas).not.toContain('kg')
    expect(estadisticas).not.toContain('$')
  })

  it('HU-10 criterio 2: el vacío de un filtro concreto nombra el rol', async () => {
    instalarApiFalsa(base([['/perfil/historial', pagina([])]]))
    const { wrapper } = await abrir()
    await pestana(wrapper, 'Pasajero')
    expect(wrapper.text()).toContain('Aún no tienes viajes como pasajero')
  })

  it('HU-10 criterio 1: las tarjetas muestran rol, fecha, monto, origen, destino y compañeros', async () => {
    instalarApiFalsa(base())
    const { wrapper } = await abrir()
    const [pasajero, conductor] = wrapper.findAll('li')
    expect(pasajero!.text()).toContain('Como pasajero')
    expect(pasajero!.text()).toContain('$45 MXN')
    expect(pasajero!.text()).toContain('Campus UTTT (Puerta 1)')
    expect(pasajero!.text()).toContain('Pachuca de Soto (Galerías)')
    expect(pasajero!.text()).toContain('Con: Valeria Gómez R. (Nissan Versa Azul)')
    expect(conductor!.text()).toContain('Como conductor')
    expect(conductor!.text()).toContain('Con: Marco Morales S., Ana Ruiz T.')
  })

  it('HU-10 regla 1: etiqueta los viajes cancelados y en curso sin ocultarlos', async () => {
    instalarApiFalsa(
      base([
        [
          '/perfil/historial',
          pagina([
            {
              ...historial[0],
              viajeId: 'x1',
              estadoViaje: 'Cancelado',
              estadoReserva: 'Cancelada',
            },
            { ...historial[1], viajeId: 'x2', estadoViaje: 'EnCurso' },
            { ...historial[1], viajeId: 'x3', nombresPasajeros: null, pasajeros: 1 },
            { ...historial[1], viajeId: 'x4', nombresPasajeros: [], pasajeros: 0 },
          ]),
        ],
      ]),
    )
    const { wrapper } = await abrir()
    const tarjetas = wrapper.findAll('li')
    expect(tarjetas).toHaveLength(4)
    expect(tarjetas[0]!.text()).toContain('Cancelado')
    expect(tarjetas[0]!.classes()).toContain('opacity-75')
    expect(tarjetas[0]!.find('.line-through').exists()).toBe(true)
    expect(tarjetas[1]!.text()).toContain('En curso')
    expect(tarjetas[1]!.classes()).not.toContain('opacity-75')
    expect(tarjetas[2]!.text()).toContain('Con: 1 pasajero')
    expect(tarjetas[3]!.text()).toContain('Con: Sin pasajeros')
  })

  it('HU-10: un conductor con varios pasajeros y sin nombres los cuenta en plural', async () => {
    instalarApiFalsa(
      base([
        [
          '/perfil/historial',
          pagina([{ ...historial[1], viajeId: 'x5', nombresPasajeros: undefined, pasajeros: 3 }]),
        ],
      ]),
    )
    const { wrapper } = await abrir()
    expect(wrapper.get('li').text()).toContain('Con: 3 pasajeros')
  })

  it('HU-10: un viaje como pasajero sin compañero asignado no muestra el bloque "Con:"', async () => {
    instalarApiFalsa(
      base([['/perfil/historial', pagina([{ ...historial[0], viajeId: 'x6', companero: null }])]]),
    )
    const { wrapper } = await abrir()
    expect(wrapper.get('li').text()).not.toContain('Con:')
  })

  it('HU-10 criterio 4: el conductor puede evaluar a cada pasajero pendiente', async () => {
    const dos = [
      { ...pendientes[0], viajeId: 'h2', evaluadoId: 'p1', evaluadoNombre: 'Marco Morales S.' },
      { ...pendientes[0], viajeId: 'h2', evaluadoId: 'p2', evaluadoNombre: 'Ana Ruiz T.' },
    ]
    instalarApiFalsa(base([['/calificaciones/pendientes', dos]]))
    const { wrapper } = await abrir()
    const botones = wrapper.findAll('button').map((b) => b.text())
    expect(botones).toContain('Evaluar a Marco Morales S.')
    expect(botones).toContain('Evaluar a Ana Ruiz T.')
    expect(botones).not.toContain('Evaluar compañero')
  })

  it('muestra la reputación y las reseñas en «Calificación Mutua»', async () => {
    instalarApiFalsa(base())
    const { wrapper } = await abrir()
    await pestana(wrapper, 'Calificación Mutua')
    const texto = wrapper.text()
    expect(texto).toContain('Reputación Institucional UTTT')
    expect(texto).toContain('Basado en 24 evaluaciones mutuas verificadas')
    expect(texto).toContain('Puntual × 12')
    expect(texto).toContain('"Muy puntual."')
  })

  it('una reseña sin comentario no muestra la cita en comillas', async () => {
    instalarApiFalsa(
      base([
        [
          '/perfil/calificaciones',
          {
            ...reputacion,
            resenas: pagina([{ ...reputacion.resenas.items[0], comentario: null, etiquetas: [] }]),
          },
        ],
      ]),
    )
    const { wrapper } = await abrir()
    await pestana(wrapper, 'Calificación Mutua')
    expect(wrapper.text()).not.toContain('"')
  })

  it('avisa cuando aún no hay reseñas', async () => {
    instalarApiFalsa(base([['/perfil/calificaciones', { ...reputacion, resenas: pagina([]) }]]))
    const { wrapper } = await abrir()
    await pestana(wrapper, 'Calificación Mutua')
    expect(wrapper.text()).toContain('Aún no tienes reseñas.')
  })

  it('muestra la ficha institucional y el vehículo en «Credenciales UTTT»', async () => {
    instalarApiFalsa(base())
    const { wrapper } = await abrir()
    await pestana(wrapper, 'Credenciales UTTT')
    const texto = wrapper.text()
    expect(texto).toContain('Ficha Institucional UTTT')
    expect(texto).toContain('Alumno Regular Activo')
    expect(texto).toContain('Vehículo para Carpooling')
    expect(texto).toContain('HNX-421-C')
    expect(texto).toContain('4 Pasajeros + Conductor')
  })

  it('HU-17: al registrar su vehículo, vuelve a cargar el perfil ya como conductor', async () => {
    const obtenerPerfil = vi.fn<() => ReturnType<typeof perfil>>(() => perfil('Pasajero'))
    instalarApiFalsa([
      ['/perfil', obtenerPerfil],
      ['/perfil/historial', pagina(historial)],
      ['/perfil/calificaciones', reputacion],
      ['/calificaciones/pendientes', pendientes],
      ['/vehiculos', vehiculo],
    ])
    const { wrapper } = await montar(PerfilView, {
      ruta: '/perfil',
      nombre: 'perfil',
      rol: 'Pasajero',
    })

    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Quiero ser conductor')!
      .trigger('click')
    const inputs = wrapper.findAll('input')
    await inputs[0]!.setValue('Nissan Versa')
    await inputs[1]!.setValue('HNX421BCD')
    await inputs[2]!.setValue('Gris')
    await inputs[3]!.setValue('2020')
    await wrapper.get('select').setValue('3')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(obtenerPerfil).toHaveBeenCalledTimes(2)
  })

  it('HU-17: si ya estaba en «Credenciales UTTT», vuelve a cargarlas tras registrar su vehículo', async () => {
    const obtenerCredenciales = vi.fn<() => ReturnType<typeof credenciales>>(() => credenciales())
    instalarApiFalsa([
      ['/perfil', () => perfil('Pasajero')],
      ['/perfil/historial', pagina(historial)],
      ['/perfil/calificaciones', reputacion],
      ['/calificaciones/pendientes', pendientes],
      ['/perfil/credenciales', obtenerCredenciales],
      ['/vehiculos', vehiculo],
    ])
    const { wrapper } = await montar(PerfilView, {
      ruta: '/perfil',
      nombre: 'perfil',
      rol: 'Pasajero',
    })
    await pestana(wrapper, 'Credenciales UTTT')
    expect(obtenerCredenciales).toHaveBeenCalledTimes(1)

    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Quiero ser conductor')!
      .trigger('click')
    const inputs = wrapper.findAll('input')
    await inputs[0]!.setValue('Nissan Versa')
    await inputs[1]!.setValue('HNX421BCD')
    await inputs[2]!.setValue('Gris')
    await inputs[3]!.setValue('2020')
    await wrapper.get('select').setValue('3')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(obtenerCredenciales).toHaveBeenCalledTimes(2)
  })

  describe('HU-12 · Credenciales UTTT', () => {
    async function abrirCredenciales(extra: MapaApi) {
      instalarApiFalsa(base(extra))
      const { wrapper } = await abrir()
      await pestana(wrapper, 'Credenciales UTTT')
      return wrapper
    }

    it('criterio 1: el pasajero solo ve su ficha institucional, sin bloque de vehículo', async () => {
      // Aunque llegara un vehículo, la regla 1 dice que solo se muestra a conductores.
      const wrapper = await abrirCredenciales([
        ['/perfil', perfil('Pasajero')],
        ['/perfil/credenciales', credenciales(true)],
      ])
      const texto = wrapper.text()
      expect(texto).toContain('carlos.mendoza@uttt.edu.mx')
      expect(texto).toContain('22300630')
      expect(texto).toContain('Ing. en Desarrollo y Gestión de Software')
      expect(texto).toContain('Alumno Regular Activo')
      expect(texto).not.toContain('Vehículo para Carpooling')
      expect(texto).not.toContain('Aún no tienes un vehículo registrado')
    })

    it('criterio 2: el conductor ve el vehículo con la insignia Verificado', async () => {
      const wrapper = await abrirCredenciales([])
      const texto = wrapper.text()
      expect(texto).toContain('Vehículo para Carpooling')
      expect(texto).toContain('Nissan Versa Sense (Azul Acero)')
      expect(texto).toContain('4 Pasajeros + Conductor')
      expect(texto).toContain('Verificado')
      expect(texto).not.toContain('Pendiente')
    })

    it('HU-23: un vehículo sin revisión aparece «Registrado», no pendiente, con sus datos', async () => {
      const wrapper = await abrirCredenciales([
        [
          '/perfil/credenciales',
          { ...credenciales(), vehiculos: [{ ...vehiculo, verificado: false }] },
        ],
      ])
      const bloque = wrapper.findAll('section').find((s) => s.text().includes('Vehículo'))!
      expect(bloque.text()).toContain('Registrado')
      expect(bloque.text()).not.toContain('Pendiente')
      expect(bloque.text()).not.toContain('Verificado')
      expect(bloque.text()).toContain('HNX-421-C')
      expect(bloque.text()).toContain('2022')
    })

    it('avisa al conductor que aún no registra vehículo', async () => {
      const wrapper = await abrirCredenciales([['/perfil/credenciales', credenciales(false)]])
      expect(wrapper.text()).toContain('Aún no tienes un vehículo registrado para carpooling.')
    })

    it('regla 2: el estatus refleja un correo aún no verificado', async () => {
      const wrapper = await abrirCredenciales([
        [
          '/perfil/credenciales',
          {
            ...credenciales(),
            estatus: 'Pendiente de verificación',
            correoVerificado: false,
          },
        ],
      ])
      const ficha = wrapper.findAll('section').find((s) => s.text().includes('Ficha'))!
      expect(ficha.text()).toContain('Pendiente de verificación')
      expect(ficha.text()).not.toContain('✓ Verificado')
    })
  })

  it('muestra los errores de cada sección', async () => {
    instalarApiFalsa([
      ['/perfil', errorApi(500, 'ERROR_SERVIDOR')],
      ['/perfil/historial', errorApi(500, 'ERROR_SERVIDOR')],
      ['/calificaciones/pendientes', errorApi(500, 'ERROR_SERVIDOR')],
    ])
    const { wrapper } = await abrir()
    expect(wrapper.find('[role="alert"]').exists()).toBe(true)
  })

  it('muestra el error del historial de viajes sin afectar el resto del perfil', async () => {
    instalarApiFalsa(base([['/perfil/historial', errorApi(500, 'ERROR_SERVIDOR')]]))
    const { wrapper } = await abrir()

    expect(wrapper.find('[role="alert"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('Carlos Mendoza López')
  })

  it('muestra el error de reputación y de credenciales', async () => {
    instalarApiFalsa(
      base([
        ['/perfil/calificaciones', errorApi(500, 'ERROR_SERVIDOR')],
        ['/perfil/credenciales', errorApi(500, 'ERROR_SERVIDOR')],
      ]),
    )
    const { wrapper } = await abrir()
    await pestana(wrapper, 'Calificación Mutua')
    expect(wrapper.find('[role="alert"]').exists()).toBe(true)
    await pestana(wrapper, 'Credenciales UTTT')
    expect(wrapper.find('[role="alert"]').exists()).toBe(true)
  })

  it('permite evaluar a un compañero desde el historial', async () => {
    const calificar = vi.fn<(url: string, cuerpo?: unknown) => null>(() => null)
    instalarApiFalsa(base([['/calificaciones', calificar]]))
    const { wrapper } = await abrir()

    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Evaluar compañero')!
      .trigger('click')
    await flushPromises()
    const dialogo = document.body.querySelector('[role="dialog"]') as HTMLFormElement
    expect(dialogo.textContent).toContain('Valeria Gómez R.')

    const estrellas = dialogo.querySelectorAll<HTMLButtonElement>('[role="radio"]')
    estrellas[3]!.click()
    const etiqueta = [...dialogo.querySelectorAll<HTMLButtonElement>('button')].find(
      (b) => b.textContent?.trim() === 'Puntual',
    )!
    etiqueta.click()
    etiqueta.click()
    etiqueta.click()
    const comentario = dialogo.querySelector('textarea')!
    comentario.value = 'Excelente'
    comentario.dispatchEvent(new Event('input'))
    await flushPromises()

    dialogo.dispatchEvent(new Event('submit'))
    await flushPromises()

    expect(calificar).toHaveBeenCalledWith(
      '/calificaciones',
      expect.objectContaining({
        viajeId: 'h1',
        evaluadoId: 'c1',
        estrellas: 4,
        etiquetas: ['Puntual'],
      }),
    )
  })

  it('muestra el error al calificar y permite cerrar el diálogo', async () => {
    instalarApiFalsa(base([['/calificaciones', errorApi(409, 'CALIFICACION_DUPLICADA')]]))
    const { wrapper } = await abrir()
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Evaluar compañero')!
      .trigger('click')
    await flushPromises()
    const dialogo = document.body.querySelector('[role="dialog"]') as HTMLFormElement
    dialogo.querySelectorAll<HTMLButtonElement>('[role="radio"]')[4]!.click()
    await flushPromises()
    dialogo.dispatchEvent(new Event('submit'))
    await flushPromises()
    expect(dialogo.querySelector('[role="alert"]')).not.toBeNull()

    ;[...dialogo.querySelectorAll<HTMLButtonElement>('button')]
      .find((b) => b.textContent?.trim() === 'Cancelar')!
      .click()
    await flushPromises()
    expect(document.body.querySelector('[role="dialog"]')).toBeNull()
  })

  it('el diálogo de evaluar se cierra con el botón ✕ o tocando fuera', async () => {
    instalarApiFalsa(base())
    const { wrapper } = await abrir()
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Evaluar compañero')!
      .trigger('click')
    await flushPromises()

    document.body.querySelector<HTMLButtonElement>('[aria-label="Cerrar"]')!.click()
    await flushPromises()
    expect(document.body.querySelector('[role="dialog"]')).toBeNull()

    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Evaluar compañero')!
      .trigger('click')
    await flushPromises()
    document.body.querySelector<HTMLElement>('.fixed.inset-0')!.click()
    await flushPromises()
    expect(document.body.querySelector('[role="dialog"]')).toBeNull()
  })

  describe('HU-13 · Notificaciones push', () => {
    afterEach(() => {
      Reflect.deleteProperty(navigator, 'serviceWorker')
      Reflect.deleteProperty(window, 'PushManager')
      Reflect.deleteProperty(window, 'Notification')
    })

    it('sin soporte del navegador, avisa que no admite notificaciones push', async () => {
      instalarApiFalsa(base())
      const { wrapper } = await abrir()
      await pestana(wrapper, 'Credenciales UTTT')
      expect(wrapper.text()).toContain('Notificaciones Push')
      expect(wrapper.text()).toContain('Tu navegador no admite notificaciones push.')
    })

    it('con soporte del navegador, activar pide permiso y se suscribe en el backend', async () => {
      instalarNavegadorConPush()
      instalarApiFalsa(
        base([
          [
            '/notificaciones/push/clave-publica',
            { publicKey: 'QVZQSUQtUFVCTElDLUtFWQ', habilitado: true },
          ],
          ['/notificaciones/push/suscripciones', null],
        ]),
      )
      const { wrapper } = await abrir()
      await pestana(wrapper, 'Credenciales UTTT')

      const boton = wrapper.findAll('button').find((b) => b.text() === 'Activar notificaciones')!
      await boton.trigger('click')
      await flushPromises()

      expect(wrapper.text()).toContain('Desactivar notificaciones')
    })

    it('con los permisos bloqueados, invita a activarlos desde el navegador', async () => {
      instalarNavegadorConPush()
      ;(window.Notification as unknown as { permission: string }).permission = 'denied'
      instalarApiFalsa(base())
      const { wrapper } = await abrir()
      await pestana(wrapper, 'Credenciales UTTT')

      expect(wrapper.text()).toContain('Bloqueaste los permisos de notificaciones')
    })

    it('si el backend no tiene VAPID configurada, muestra el error sin suscribirse', async () => {
      instalarNavegadorConPush()
      instalarApiFalsa(
        base([['/notificaciones/push/clave-publica', { publicKey: null, habilitado: false }]]),
      )
      const { wrapper } = await abrir()
      await pestana(wrapper, 'Credenciales UTTT')

      const boton = wrapper.findAll('button').find((b) => b.text() === 'Activar notificaciones')!
      await boton.trigger('click')
      await flushPromises()

      expect(wrapper.find('[role="alert"]').exists()).toBe(true)
    })
  })

  it('no envía la calificación si no se eligió ninguna estrella', async () => {
    const calificar = vi.fn<() => unknown>()
    instalarApiFalsa(base([['/calificaciones', calificar]]))
    const { wrapper } = await abrir()
    await pestana(wrapper, 'Evaluar compañero')

    document.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
    await flushPromises()

    expect(calificar).not.toHaveBeenCalled()
  })

  describe('HU-26: paginado', () => {
    const subir = vi.fn<(opciones?: unknown) => void>()
    const boton = (wrapper: Awaited<ReturnType<typeof abrir>>['wrapper'], etiqueta: string) =>
      wrapper.get(`button[aria-label="${etiqueta}"]`)
    const pedidas = (ruta: string) =>
      vi
        .mocked(apiClient.get)
        .mock.calls.filter(([url]) => url === ruta)
        .map(([, opciones]) => opciones!.params as Record<string, unknown>)

    beforeEach(() => {
      subir.mockClear()
      Element.prototype.scrollIntoView = subir
    })

    it('el historial se pide de 6 en 6 y dice el total de viajes', async () => {
      instalarApiFalsa(base([['/perfil/historial', { ...pagina(historial), total: 14 }]]))
      const { wrapper } = await abrir()
      expect(wrapper.text()).toContain('Registro Histórico de Viajes (14)')
      expect(wrapper.text()).toContain('de 14 viajes')

      await boton(wrapper, 'Página 3').trigger('click')
      await flushPromises()

      expect(pedidas('/perfil/historial')).toEqual([
        { rol: 'Todos', pagina: 1, tamanoPagina: 6 },
        { rol: 'Todos', pagina: 3, tamanoPagina: 6 },
      ])
      expect(subir).toHaveBeenCalledTimes(1)
    })

    it('al cambiar de filtro se vuelve a la primera página', async () => {
      instalarApiFalsa(
        base([['/perfil/historial', { ...pagina(historial), pagina: 2, total: 14 }]]),
      )
      const { wrapper } = await abrir()

      await pestana(wrapper, 'Conductor')

      expect(pedidas('/perfil/historial')[1]).toEqual({
        rol: 'Conductor',
        pagina: 1,
        tamanoPagina: 6,
      })
    })

    it('las reseñas también se ven por páginas', async () => {
      const resenas = { ...reputacion.resenas, total: 13 }
      instalarApiFalsa(base([['/perfil/calificaciones', { ...reputacion, resenas }]]))
      const { wrapper } = await abrir()
      await pestana(wrapper, 'Calificación Mutua')
      expect(wrapper.text()).toContain('de 13 reseñas')

      await boton(wrapper, 'Página siguiente').trigger('click')
      await flushPromises()

      expect(pedidas('/perfil/calificaciones')).toEqual([
        { pagina: 1, tamanoPagina: 6 },
        { pagina: 2, tamanoPagina: 6 },
      ])
      expect(subir).toHaveBeenCalledTimes(1)
    })
  })
})
