import { describe, expect, it } from 'vitest'
import { casillasDePaginas, recortarPagina, totalPaginas } from '../paginacion'

describe('paginación (HU-26)', () => {
  it('calcula cuántas páginas hay, y siempre hay al menos una', () => {
    expect(totalPaginas(0)).toBe(1)
    expect(totalPaginas(6)).toBe(1)
    expect(totalPaginas(7)).toBe(2)
    expect(totalPaginas(25, 10)).toBe(3)
  })

  it('recorta la página pedida; la última puede venir incompleta', () => {
    const lista = [1, 2, 3, 4, 5, 6, 7, 8]
    expect(recortarPagina(lista, 1)).toEqual([1, 2, 3, 4, 5, 6])
    expect(recortarPagina(lista, 2)).toEqual([7, 8])
    expect(recortarPagina(lista, 2, 3)).toEqual([4, 5, 6])
  })

  it('hasta 7 páginas muestra todas', () => {
    expect(casillasDePaginas(3, 7)).toEqual([1, 2, 3, 4, 5, 6, 7])
  })

  it('con muchas páginas, al principio resume las del final', () => {
    expect(casillasDePaginas(2, 25)).toEqual([1, 2, 3, 4, 5, 'salto-fin', 25])
  })

  it('al final resume las del principio', () => {
    expect(casillasDePaginas(24, 25)).toEqual([1, 'salto-inicio', 21, 22, 23, 24, 25])
  })

  it('en medio muestra la anterior y la siguiente entre la primera y la última', () => {
    expect(casillasDePaginas(12, 25)).toEqual([1, 'salto-inicio', 11, 12, 13, 'salto-fin', 25])
  })

  it('nunca pasa de 7 casillas, para que quepa en un celular', () => {
    for (let pagina = 1; pagina <= 40; pagina++) {
      const casillas = casillasDePaginas(pagina, 40)
      expect(casillas).toHaveLength(7)
      expect(casillas).toContain(pagina)
    }
  })
})
