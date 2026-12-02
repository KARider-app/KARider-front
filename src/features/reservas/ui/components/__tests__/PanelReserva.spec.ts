import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { ApiError } from '@/core/http/apiError'
import { reservasApi } from '../../../api/reservasApi'
import type { Reserva } from '../../../domain/tipos'
import type { ViajeDetalle } from '@/features/viajes/domain/tipos'
import PanelReserva from '../PanelReserva.vue'

vi.mock('../../../api/reservasApi', () => ({
  reservasApi: { crear: vi.fn<(viajeId: string, asientos: number) => Promise<Reserva>>() },
}))

const crear = vi.mocked(reservasApi.crear)

function viaje(p: Partial<ViajeDetalle> = {}): ViajeDetalle {
  return {
    id: 'v1',
    estado: 'Programado',
    asientosDisponibles: 3,
    asientosOfrecidos: 3,
    aportePorAsiento: 40,
    miReserva: null,
    ...p,
  } as unknown as ViajeDetalle
}

function reserva(p: Partial<Reserva> = {}): Reserva {
  return {
    id: 'r1',
    folio: 'KAR-UTTT-2026-0001',
    estado: 'Confirmada',
    asientos: 1,
    montoAporte: 40,
    aportePagado: false,
    creadoEn: '2026-12-01T00:00:00.000Z',
    ...p,
  } as Reserva
}

describe('PanelReserva (HU-07)', () => {
  beforeEach(() => {
    crear.mockReset()
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('al apartar con éxito, avisa con la reserva creada', async () => {
    const r = reserva({ estado: 'Confirmada' })
    crear.mockResolvedValue(r)
    const wrapper = mount(PanelReserva, { props: { viaje: viaje() } })

    await wrapper.get('input[type="radio"][value="2"]').setValue()
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(crear).toHaveBeenCalledWith('v1', 2)
    expect(wrapper.emitted('reservada')).toEqual([[r]])
  })

  it('si otro pasajero se queda con el cupo (409), avisa para refrescar el viaje', async () => {
    crear.mockRejectedValue(new ApiError(409, 'VIAJE_SIN_CUPO', 'Ya no hay cupo.'))
    const wrapper = mount(PanelReserva, { props: { viaje: viaje() } })

    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.emitted('actualizar')).toHaveLength(1)
    expect(wrapper.emitted('reservada')).toBeUndefined()
    expect(wrapper.text()).toContain('Ya no hay cupo.')
  })

  it('un error que no es de cupo no pide refrescar el viaje', async () => {
    crear.mockRejectedValue(new ApiError(500, 'ERROR_SERVIDOR', 'Error interno.'))
    const wrapper = mount(PanelReserva, { props: { viaje: viaje() } })

    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.emitted('actualizar')).toBeUndefined()
  })

  it('con una reserva pendiente, avisa que el conductor debe aceptarla', () => {
    const wrapper = mount(PanelReserva, {
      props: { viaje: viaje({ miReserva: reserva({ estado: 'Pendiente' }) }) },
    })

    expect(wrapper.text()).toContain('Tu solicitud está pendiente')
    expect(wrapper.find('a').exists()).toBe(false)
  })

  it('con una reserva confirmada, ofrece ver el mapa', () => {
    const wrapper = mount(PanelReserva, {
      props: { viaje: viaje({ miReserva: reserva({ estado: 'Confirmada' }) }) },
      global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } },
    })

    expect(wrapper.text()).toContain('Ver Mapa y Ruta')
  })

  it('un viaje que ya no acepta reservas lo avisa en vez de mostrar el formulario', () => {
    const wrapper = mount(PanelReserva, { props: { viaje: viaje({ estado: 'EnCurso' }) } })

    expect(wrapper.text()).toContain('Este viaje ya no acepta reservas')
    expect(wrapper.find('form').exists()).toBe(false)
  })

  it('sin asientos disponibles, avisa en vez de mostrar el formulario', () => {
    const wrapper = mount(PanelReserva, {
      props: { viaje: viaje({ asientosDisponibles: 0 }) },
    })

    expect(wrapper.text()).toContain('Ya no hay asientos disponibles.')
    expect(wrapper.find('form').exists()).toBe(false)
  })

  it('con un solo lugar libre no deja elegir dos asientos', () => {
    const wrapper = mount(PanelReserva, { props: { viaje: viaje({ asientosDisponibles: 1 }) } })

    const dos = wrapper.get('input[type="radio"][value="2"]')
    expect(dos.attributes('disabled')).toBeDefined()
    expect(dos.element.closest('label')!.className).toContain('cursor-not-allowed')
  })
})
