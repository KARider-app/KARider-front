import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import PaginadorLista from '../PaginadorLista.vue'

const montar = (props: { pagina: number; total: number; cargando?: boolean }) =>
  mount(PaginadorLista, { props: { elementos: 'reservas', ...props } })

type Paginador = ReturnType<typeof montar>
const boton = (w: Paginador, etiqueta: string) => w.get(`button[aria-label="${etiqueta}"]`)
const numeros = (w: Paginador) => w.findAll('li').map((li) => li.text())

describe('PaginadorLista (HU-26)', () => {
  it('no aparece si todo cabe en una página', () => {
    expect(montar({ pagina: 1, total: 6 }).find('nav').exists()).toBe(false)
  })

  it('muestra los números con «…» y marca la página actual', () => {
    const w = montar({ pagina: 2, total: 150 })

    expect(numeros(w)).toEqual(['Anterior', '1', '2', '3', '4', '5', '…', '25', 'Siguiente'])
    expect(w.findAll('[aria-current="page"]').map((b) => b.text())).toEqual(['2'])
    expect(w.get('[role="status"]').text()).toBe('Mostrando 7–12 de 150 reservas')
  })

  it('pide la página anterior, la siguiente o la del número', async () => {
    const w = montar({ pagina: 3, total: 40 })

    await boton(w, 'Página anterior').trigger('click')
    await boton(w, 'Página siguiente').trigger('click')
    await boton(w, 'Página 6').trigger('click')

    expect(w.emitted('cambiar')).toEqual([[2], [4], [6]])
  })

  it('en la primera página no hay anterior y en la última no hay siguiente', async () => {
    const w = montar({ pagina: 1, total: 8 })
    expect(boton(w, 'Página anterior').attributes('disabled')).toBeDefined()
    expect(boton(w, 'Página siguiente').attributes('disabled')).toBeUndefined()

    await w.setProps({ pagina: 2 })
    expect(boton(w, 'Página anterior').attributes('disabled')).toBeUndefined()
    expect(boton(w, 'Página siguiente').attributes('disabled')).toBeDefined()
    expect(w.get('[role="status"]').text()).toBe('Mostrando 7–8 de 8 reservas')
  })

  it('mientras carga una página no deja pedir otra', () => {
    const w = montar({ pagina: 2, total: 40, cargando: true })

    expect(w.findAll('button').every((b) => b.attributes('disabled') !== undefined)).toBe(true)
  })
})
