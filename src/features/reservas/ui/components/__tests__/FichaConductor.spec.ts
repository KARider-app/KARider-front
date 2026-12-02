import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import type { ViajeDetalle } from '@/features/viajes/domain/tipos'
import FichaConductor from '../FichaConductor.vue'

const conductor = (p: Partial<ViajeDetalle['conductor']> = {}): ViajeDetalle['conductor'] => ({
  id: 'c1',
  nombreCompleto: 'Carlos Mendoza',
  carrera: 'ISC',
  fotoUrl: null,
  calificacion: 0,
  totalCalificaciones: 0,
  verificado: false,
  telefono: null,
  ...p,
})

describe('FichaConductor', () => {
  it('sin calificaciones todavía, muestra el aviso en vez de estrellas', () => {
    const wrapper = mount(FichaConductor, { props: { conductor: conductor(), esPasajero: false } })

    expect(wrapper.text()).toContain('Sin calificaciones todavía')
  })

  it('con calificaciones, muestra el promedio y el conteo en singular y en plural', () => {
    const unaCalificacion = mount(FichaConductor, {
      props: {
        conductor: conductor({ calificacion: 5, totalCalificaciones: 1 }),
        esPasajero: false,
      },
    })
    const variasCalificaciones = mount(FichaConductor, {
      props: {
        conductor: conductor({ calificacion: 4.567, totalCalificaciones: 8 }),
        esPasajero: false,
      },
    })

    expect(unaCalificacion.text()).toContain('★ 5.0')
    expect(unaCalificacion.text()).toContain('1')
    expect(unaCalificacion.text()).toContain('valoración')
    expect(unaCalificacion.text()).not.toContain('valoraciones')
    expect(variasCalificaciones.text()).toContain('★ 4.6')
    expect(variasCalificaciones.text()).toContain('valoraciones')
  })

  it('cuando el conductor está verificado, muestra la insignia', () => {
    const wrapper = mount(FichaConductor, {
      props: { conductor: conductor({ verificado: true }), esPasajero: false },
    })

    expect(wrapper.text()).toContain('Comunidad UTTT Verificada')
  })

  it('cuando no está verificado, no muestra la insignia', () => {
    const wrapper = mount(FichaConductor, { props: { conductor: conductor(), esPasajero: false } })

    expect(wrapper.text()).not.toContain('Comunidad UTTT Verificada')
  })

  it('con teléfono disponible, muestra los botones de WhatsApp y llamar', () => {
    const wrapper = mount(FichaConductor, {
      props: { conductor: conductor({ telefono: '7731234567' }), esPasajero: true },
    })

    expect(wrapper.text()).toContain('Enviar Mensaje')
    expect(wrapper.text()).toContain('Llamar')
    expect(wrapper.find('a[href*="wa.me"]').exists()).toBe(true)
    expect(wrapper.find('a[href^="tel:"]').exists()).toBe(true)
  })

  it('sin teléfono, el pasajero ve el aviso de que el contacto se habilita al confirmarse', () => {
    const wrapper = mount(FichaConductor, { props: { conductor: conductor(), esPasajero: true } })

    expect(wrapper.text()).toContain('El contacto del conductor se habilita')
    expect(wrapper.text()).not.toContain('Enviar Mensaje')
  })

  it('sin teléfono y sin ser el pasajero (p. ej. es el propio conductor), no muestra ningún aviso de contacto', () => {
    const wrapper = mount(FichaConductor, { props: { conductor: conductor(), esPasajero: false } })

    expect(wrapper.text()).not.toContain('El contacto del conductor se habilita')
    expect(wrapper.text()).not.toContain('Enviar Mensaje')
  })
})
