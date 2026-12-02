import { afterEach, describe, expect, it, vi } from 'vitest'
import { authApi } from '../../api/authApi'
import type { RegistroForm } from '../../domain/esquemas'
import type { RegistroRequest, RegistroResponse } from '../../domain/tipos'
import { cuenta } from '../cuenta'

vi.mock('../../api/authApi', () => ({
  authApi: { registro: vi.fn<(datos: RegistroRequest) => Promise<RegistroResponse>>() },
}))

const registro = vi.mocked(authApi.registro)

describe('cuenta.registrar', () => {
  afterEach(() => {
    registro.mockReset()
  })

  const base = {
    nombreCompleto: 'Carlos Mendoza',
    matricula: '22300630',
    telefono: '7731234567',
    carreraId: 1,
    cuatrimestre: 5,
    correoInstitucional: 'carlos@uttt.edu.mx',
    password: 'Clave-Segura1',
    confirmarPassword: 'Clave-Segura1',
  } as unknown as RegistroForm

  it('como Conductor con vehículo, pone las placas en mayúsculas', async () => {
    registro.mockResolvedValue({
      usuarioId: 'u1',
      correoInstitucional: base.correoInstitucional,
      codigoExpiraEn: '2026-12-01T00:10:00.000Z',
      mensaje: 'ok',
    })

    await cuenta.registrar({
      ...base,
      rol: 'Conductor',
      vehiculo: { modelo: 'Versa', placas: 'hnx421bcd', color: 'Azul', anio: 2022, capacidad: 4 },
    } as unknown as RegistroForm)

    expect(registro).toHaveBeenCalledWith(
      expect.objectContaining({
        vehiculo: expect.objectContaining({ placas: 'HNX421BCD' }),
      }),
    )
  })

  it('como Pasajero, nunca manda datos de vehículo aunque vengan en el formulario', async () => {
    registro.mockResolvedValue({
      usuarioId: 'u1',
      correoInstitucional: base.correoInstitucional,
      codigoExpiraEn: '2026-12-01T00:10:00.000Z',
      mensaje: 'ok',
    })

    await cuenta.registrar({
      ...base,
      rol: 'Pasajero',
      vehiculo: { modelo: 'Versa', placas: 'hnx421bcd', color: 'Azul', anio: 2022, capacidad: 4 },
    } as unknown as RegistroForm)

    expect(registro).toHaveBeenCalledWith(expect.objectContaining({ vehiculo: undefined }))
  })

  it('como Conductor sin datos de vehículo, no manda vehículo', async () => {
    registro.mockResolvedValue({
      usuarioId: 'u1',
      correoInstitucional: base.correoInstitucional,
      codigoExpiraEn: '2026-12-01T00:10:00.000Z',
      mensaje: 'ok',
    })

    await cuenta.registrar({ ...base, rol: 'Conductor' } as unknown as RegistroForm)

    expect(registro).toHaveBeenCalledWith(expect.objectContaining({ vehiculo: undefined }))
  })
})
