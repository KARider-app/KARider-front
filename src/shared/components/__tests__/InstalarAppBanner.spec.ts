import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { eventoInstalacion } from '@/__tests__/apoyo/eventoInstalarPwa'
import InstalarAppBanner from '../InstalarAppBanner.vue'

describe('InstalarAppBanner (HU-14)', () => {
  beforeEach(() => {
    localStorage.clear()
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('no se muestra mientras el navegador no ofrezca instalar', () => {
    const wrapper = mount(InstalarAppBanner)
    expect(wrapper.find('[role="region"]').exists()).toBe(false)
  })

  it('se muestra y el botón Instalar dispara el prompt nativo', async () => {
    const wrapper = mount(InstalarAppBanner)
    const evento = eventoInstalacion()
    window.dispatchEvent(evento)
    await wrapper.vm.$nextTick()

    expect(wrapper.text()).toContain('Instala KARider en tu celular')
    await wrapper.get('button[type="button"]').trigger('click')
    expect(evento.prompt).toHaveBeenCalledOnce()
  })

  it('en iPhone, invita a usar «Agregar a pantalla de inicio» en vez del botón nativo', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)',
    )
    const wrapper = mount(InstalarAppBanner)

    expect(wrapper.find('[role="region"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('Agregar a pantalla de inicio')
    expect(wrapper.text()).not.toContain('Accede más rápido')
  })

  it('el botón de cerrar oculta el banner y recuerda la preferencia', async () => {
    const wrapper = mount(InstalarAppBanner)
    window.dispatchEvent(eventoInstalacion())
    await wrapper.vm.$nextTick()

    await wrapper.get('button[aria-label="Cerrar aviso de instalación"]').trigger('click')
    await wrapper.vm.$nextTick()

    expect(wrapper.find('[role="region"]').exists()).toBe(false)
    expect(localStorage.getItem('karider.instalar.descartado')).toBe('1')
  })
})
