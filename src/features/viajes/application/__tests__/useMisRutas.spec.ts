import { beforeEach, describe, expect, it, vi } from 'vitest'
import { pagina, viajeResumen } from '@/__tests__/apoyo/montaje'
import { ApiError } from '@/core/http/apiError'
import { viajesApi } from '../../api/viajesApi'
import type { EstadoViaje, PagedResult, ViajeResumen } from '../../domain/tipos'
import { useMisRutas } from '../useMisRutas'

vi.mock('../../api/viajesApi', () => ({
  viajesApi: {
    misPublicados:
      vi.fn<
        (e?: EstadoViaje, pagina?: number, tamano?: number) => Promise<PagedResult<ViajeResumen>>
      >(),
  },
}))

const misPublicados = vi.mocked(viajesApi.misPublicados)

const enDias = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString()

/** `n` rutas programadas, de la más lejana a la más próxima, como las ordena la API. */
const programadas = (n: number) =>
  Array.from({ length: n }, (_, i) =>
    viajeResumen(`v${n - i}`, { fechaSalida: enDias(n - i) }),
  ) as unknown as ViajeResumen[]

const ids = (grupos: { rutas: { id: string }[] }[]) =>
  grupos.flatMap((g) => g.rutas.map((r) => r.id))

describe('useMisRutas (HU-24 y HU-26)', () => {
  beforeEach(() => {
    misPublicados.mockReset()
  })

  it('muestra las rutas activas de 6 en 6, de la más próxima a la más lejana', async () => {
    misPublicados.mockResolvedValue(pagina(programadas(8)))
    const { grupos, totalActivas, irAPagina, cargar } = useMisRutas()

    await cargar()
    expect(misPublicados).toHaveBeenCalledWith(undefined, 1, 50)
    expect(totalActivas.value).toBe(8)
    expect(ids(grupos.value)).toEqual(['v1', 'v2', 'v3', 'v4', 'v5', 'v6'])

    irAPagina(2)
    expect(ids(grupos.value)).toEqual(['v7', 'v8'])
  })

  it('muestra como máximo las 20 rutas más próximas, con la que va en curso primero', async () => {
    const enCurso = viajeResumen('curso', {
      estado: 'EnCurso',
      fechaSalida: enDias(0),
    }) as unknown as ViajeResumen
    misPublicados.mockResolvedValue(pagina([...programadas(25), enCurso]))
    const { grupos, totalActivas, pasadas, irAPagina, cargar } = useMisRutas()

    await cargar()
    expect(totalActivas.value).toBe(20)
    expect(ids(grupos.value)).toEqual(['curso', 'v1', 'v2', 'v3', 'v4', 'v5'])

    irAPagina(4)
    expect(ids(grupos.value)).toEqual(['v18', 'v19'])
    // Las que no caben en el límite siguen activas: no se cuentan como pasadas.
    expect(pasadas.value).toBe(0)
  })

  it('si la última página se vacía al volver a cargar, regresa a la anterior', async () => {
    misPublicados.mockResolvedValueOnce(pagina(programadas(7)))
    const { pagina: actual, grupos, irAPagina, cargar } = useMisRutas()
    await cargar()
    irAPagina(2)
    expect(actual.value).toBe(2)

    misPublicados.mockResolvedValueOnce(pagina(programadas(6)))
    await cargar()

    expect(actual.value).toBe(1)
    expect(ids(grupos.value)).toHaveLength(6)
  })

  it('cuenta como pasadas también las que no vinieron en la consulta, sin borradores', async () => {
    const borrador = viajeResumen('b', { estado: 'Borrador' }) as unknown as ViajeResumen
    misPublicados.mockResolvedValue({ ...pagina([...programadas(2), borrador]), total: 60 })
    const { pasadas, cargar } = useMisRutas()

    await cargar()

    expect(pasadas.value).toBe(57)
  })

  it('si la consulta falla, deja el error', async () => {
    misPublicados.mockRejectedValue(new ApiError(500, 'ERROR_SERVIDOR', 'Falló.'))
    const { error, cargando, cargar } = useMisRutas()

    await cargar()

    expect(error.value?.code).toBe('ERROR_SERVIDOR')
    expect(cargando.value).toBe(false)
  })
})
