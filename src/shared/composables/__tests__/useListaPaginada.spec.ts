import { describe, expect, it, vi } from 'vitest'
import { diferida } from '@/__tests__/apoyo/diferida'
import { ApiError } from '@/core/http/apiError'
import type { PaginaDatos } from '@/core/utils/paginacion'
import { useListaPaginada } from '../useListaPaginada'

type Pedir = (pagina: number) => Promise<PaginaDatos<string>>

const datos = (pagina: number): PaginaDatos<string> => ({
  items: [`elemento de la página ${pagina}`],
  pagina,
  total: 20,
})

const pendiente = () => diferida<PaginaDatos<string>>()

describe('useListaPaginada (HU-26)', () => {
  it('sin indicar página carga la primera, y luego la que se pida', async () => {
    const pedir = vi.fn<Pedir>(async (p) => datos(p))
    const lista = useListaPaginada(pedir)

    await lista.cargar()
    expect(pedir).toHaveBeenLastCalledWith(1)

    await lista.cargar(3)
    expect(lista.items.value).toEqual(['elemento de la página 3'])
    expect(lista.pagina.value).toBe(3)
    expect(lista.total.value).toBe(20)
    expect(lista.cargando.value).toBe(false)
  })

  it('si falla, conserva la página que ya se veía y muestra el error', async () => {
    const pedir = vi.fn<Pedir>(async (p) => datos(p))
    const lista = useListaPaginada(pedir)
    await lista.cargar()

    pedir.mockRejectedValueOnce(new ApiError(500, 'ERROR_SERVIDOR', 'Falló.'))
    await lista.cargar(2)

    expect(lista.error.value?.code).toBe('ERROR_SERVIDOR')
    expect(lista.pagina.value).toBe(1)
    expect(lista.items.value).toEqual(['elemento de la página 1'])
  })

  it('descarta una respuesta lenta si ya se pidió otra página', async () => {
    const lenta = pendiente()
    const rapida = pendiente()
    const pedir = vi
      .fn<Pedir>()
      .mockReturnValueOnce(lenta.promesa)
      .mockReturnValueOnce(rapida.promesa)
    const lista = useListaPaginada(pedir)

    const primera = lista.cargar(2)
    const segunda = lista.cargar(3)
    lenta.resolver(datos(2))
    await primera
    expect(lista.items.value).toEqual([])
    expect(lista.cargando.value).toBe(true)

    rapida.resolver(datos(3))
    await segunda
    expect(lista.pagina.value).toBe(3)
    expect(lista.cargando.value).toBe(false)
  })

  it('descarta también el error de una petición que ya no importa', async () => {
    const vieja = pendiente()
    const pedir = vi.fn<Pedir>().mockReturnValueOnce(vieja.promesa).mockResolvedValueOnce(datos(3))
    const lista = useListaPaginada(pedir)

    const primera = lista.cargar(2)
    await lista.cargar(3)
    vieja.rechazar(new ApiError(500, 'ERROR_SERVIDOR', 'Falló.'))
    await primera

    expect(lista.error.value).toBeNull()
    expect(lista.pagina.value).toBe(3)
  })
})
