import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent } from 'vue'
import { eventoInstalacion } from '@/__tests__/apoyo/eventoInstalarPwa'
import { useInstalarApp } from '../useInstalarApp'

const Anfitrion = defineComponent({
  setup() {
    return useInstalarApp()
  },
  template: '<div />',
})

describe('useInstalarApp (HU-14)', () => {
  beforeEach(() => {
    localStorage.clear()
  })
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('en modo standalone (ya instalada), lo detecta por matchMedia', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    const wrapper = mount(Anfitrion)

    expect(wrapper.vm.instalada).toBe(true)
  })

  it('en iPhone y sin modo standalone, avisa que no hay botón nativo de instalación', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)',
    )
    const wrapper = mount(Anfitrion)

    expect(wrapper.vm.esIosSinPrompt).toBe(true)
  })

  it('instalar() sin un evento capturado no hace nada', async () => {
    const wrapper = mount(Anfitrion)

    await wrapper.vm.instalar()

    expect(wrapper.vm.instalando).toBe(false)
  })

  it('si la persona rechaza el prompt, se recuerda para no volver a insistir', async () => {
    const wrapper = mount(Anfitrion)
    const evento = eventoInstalacion()
    evento.userChoice = Promise.resolve({ outcome: 'dismissed' })
    window.dispatchEvent(evento)
    await wrapper.vm.$nextTick()

    await wrapper.vm.instalar()

    expect(localStorage.getItem('karider.instalar.descartado')).toBe('1')
  })

  it('captura beforeinstallprompt y expone el botón de instalar', async () => {
    const wrapper = mount(Anfitrion)
    expect(wrapper.vm.puedeInstalar).toBe(false)

    window.dispatchEvent(eventoInstalacion())
    await wrapper.vm.$nextTick()

    expect(wrapper.vm.puedeInstalar).toBe(true)
  })

  it('al instalar, llama prompt() y oculta el banner', async () => {
    const wrapper = mount(Anfitrion)
    const evento = eventoInstalacion()
    window.dispatchEvent(evento)
    await wrapper.vm.$nextTick()

    await wrapper.vm.instalar()

    expect(evento.prompt).toHaveBeenCalledTimes(1)
    expect(wrapper.vm.puedeInstalar).toBe(false)
  })

  it('appinstalled marca la app como instalada', async () => {
    const wrapper = mount(Anfitrion)
    window.dispatchEvent(eventoInstalacion())
    await wrapper.vm.$nextTick()
    expect(wrapper.vm.puedeInstalar).toBe(true)

    window.dispatchEvent(new Event('appinstalled'))
    await wrapper.vm.$nextTick()

    expect(wrapper.vm.instalada).toBe(true)
    expect(wrapper.vm.puedeInstalar).toBe(false)
  })

  it('descartar() guarda la preferencia y ya no vuelve a mostrar el prompt capturado después', async () => {
    const wrapper = mount(Anfitrion)
    window.dispatchEvent(eventoInstalacion())
    await wrapper.vm.$nextTick()

    wrapper.vm.descartar()
    expect(wrapper.vm.puedeInstalar).toBe(false)
    expect(localStorage.getItem('karider.instalar.descartado')).toBe('1')

    const otro = mount(Anfitrion)
    window.dispatchEvent(eventoInstalacion())
    await otro.vm.$nextTick()
    expect(otro.vm.puedeInstalar).toBe(false)
  })
})
