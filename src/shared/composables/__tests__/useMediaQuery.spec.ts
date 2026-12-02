import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h, nextTick } from 'vue'
import { useEsEscritorio } from '../useMediaQuery'

const Pantalla = defineComponent({
  setup() {
    const escritorio = useEsEscritorio()
    return () => h('p', escritorio.value ? 'escritorio' : 'celular')
  },
})

type AlCambiar = (e: { matches: boolean }) => void

describe('useMediaQuery', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('sigue el cambio de tamaño de la pantalla y deja de escuchar al salir', async () => {
    const oyentes = new Set<AlCambiar>()
    vi.stubGlobal('matchMedia', (media: string) => ({
      media,
      matches: false,
      addEventListener: (_: string, fn: AlCambiar) => oyentes.add(fn),
      removeEventListener: (_: string, fn: AlCambiar) => oyentes.delete(fn),
    }))
    const w = mount(Pantalla)
    expect(w.text()).toBe('celular')

    oyentes.forEach((fn) => fn({ matches: true }))
    await nextTick()
    expect(w.text()).toBe('escritorio')

    w.unmount()
    expect(oyentes.size).toBe(0)
  })

  it('en un navegador sin matchMedia se comporta como celular', () => {
    vi.stubGlobal('matchMedia', undefined)
    const w = mount(Pantalla)
    expect(w.text()).toBe('celular')
    w.unmount()
  })
})
