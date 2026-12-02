import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import SelectorAsientos from '../SelectorAsientos.vue'

describe('SelectorAsientos', () => {
  it('marca el valor seleccionado y deshabilita los que exceden la capacidad', () => {
    const wrapper = mount(SelectorAsientos, { props: { modelValue: 2, capacidad: 3 } })

    const radios = wrapper.findAll('input[type="radio"]')
    expect(radios).toHaveLength(4)
    expect((radios[1]!.element as HTMLInputElement).checked).toBe(true)
    expect((radios[3]!.element as HTMLInputElement).disabled).toBe(true)
    expect(wrapper.text()).toContain('Tu vehículo admite hasta 3 pasajeros.')
  })

  it('al elegir otra opción, actualiza el valor seleccionado', async () => {
    const wrapper = mount(SelectorAsientos, { props: { modelValue: 1, capacidad: 4 } })

    await wrapper.findAll('input[type="radio"]')[2]!.setValue()

    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([3])
  })

  it('muestra el error en vez del aviso de capacidad', () => {
    const wrapper = mount(SelectorAsientos, {
      props: { modelValue: 1, capacidad: 4, error: 'Entre 1 y 4' },
    })

    expect(wrapper.text()).toContain('Entre 1 y 4')
    expect(wrapper.text()).not.toContain('admite hasta')
  })

  it('con un vehículo para una persona lo dice en singular', () => {
    const wrapper = mount(SelectorAsientos, { props: { capacidad: 1, modelValue: 1 } })
    expect(wrapper.text()).toContain('Tu vehículo admite hasta 1 pasajero.')
  })
})
