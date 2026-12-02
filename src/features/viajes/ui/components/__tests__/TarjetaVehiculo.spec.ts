import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import TarjetaVehiculo from '../TarjetaVehiculo.vue'

const auto = { modelo: 'Nissan Versa', color: 'Gris', placas: 'HNX421BCD' }

describe('TarjetaVehiculo', () => {
  it('HU-23: sin revisión dice «Registrado», y el año es opcional', () => {
    const w = mount(TarjetaVehiculo, { props: { ...auto, verificado: false } })
    expect(w.text()).toContain('Nissan Versa')
    expect(w.text()).not.toContain('2022')
    expect(w.text()).toContain('Registrado')
  })

  it('con el año lo muestra junto al modelo; revisado dice «Verificado»', () => {
    const w = mount(TarjetaVehiculo, { props: { ...auto, anio: 2022, verificado: true } })
    expect(w.text()).toContain('Nissan Versa 2022')
    expect(w.text()).toContain('Verificado')
  })
})
