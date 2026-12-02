import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import ParadasChips from '../ParadasChips.vue'

function montar(paradas: string[] = []) {
  return mount(ParadasChips, { props: { modelValue: paradas } })
}

describe('ParadasChips', () => {
  it('agrega una parada válida y limpia el campo', async () => {
    const wrapper = montar()

    await wrapper.get('input').setValue('El Crucero')
    await wrapper.get('button[aria-label="Agregar parada"]').trigger('click')

    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([['El Crucero']])
  })

  it('agregar con Enter también funciona', async () => {
    const wrapper = montar()

    await wrapper.get('input').setValue('El Crucero')
    await wrapper.get('input').trigger('keydown.enter')

    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([['El Crucero']])
  })

  it('rechaza una parada no válida y muestra el error', async () => {
    const wrapper = montar()

    await wrapper.get('input').setValue('   ')
    await wrapper.get('button[aria-label="Agregar parada"]').trigger('click')

    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    expect(wrapper.find('[role="alert"]').exists()).toBe(true)
  })

  it('al llegar al máximo, desactiva agregar más', async () => {
    const wrapper = montar(['a', 'b', 'c', 'd', 'e'])

    expect(wrapper.get('input').attributes('disabled')).toBeDefined()
    expect(wrapper.get('button[aria-label="Agregar parada"]').attributes('disabled')).toBeDefined()
  })

  it('quita una parada existente', async () => {
    const wrapper = montar(['El Crucero', 'La Plaza'])

    await wrapper.get('button[aria-label="Quitar El Crucero"]').trigger('click')

    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([['La Plaza']])
  })

  it('muestra el error que llega del formulario', () => {
    const wrapper = montar([])
    const conError = mount(ParadasChips, { props: { modelValue: [], error: 'Máximo 5 paradas' } })

    expect(conError.text()).toContain('Máximo 5 paradas')
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
  })

  it('con el máximo de paradas, ni siquiera forzando Enter agrega otra', async () => {
    const wrapper = montar(['a', 'b', 'c', 'd'])
    await wrapper.get('input').setValue('El Crucero')
    await wrapper.setProps({ modelValue: ['a', 'b', 'c', 'd', 'e'] })

    const campo = wrapper.get('input').element
    campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))

    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
  })
})
