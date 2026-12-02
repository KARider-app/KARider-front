import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { Car } from 'lucide-vue-next'
import BaseSelect from '../BaseSelect.vue'
import EncabezadoPantalla from '../EncabezadoPantalla.vue'
import LogoKarider from '../LogoKarider.vue'
import RoleSelector from '../RoleSelector.vue'
import TarjetaSeccion from '../TarjetaSeccion.vue'

describe('BaseSelect', () => {
  const opciones = [{ valor: 1, texto: 'Puerta Principal' }]

  it('con texto de ayuda inicial agrega una opción que no se puede elegir', () => {
    const w = mount(BaseSelect, {
      props: { etiqueta: 'Punto', opciones, placeholder: 'Selecciona uno' },
    })
    const primera = w.get('option')
    expect(primera.text()).toBe('Selecciona uno')
    expect(primera.attributes('disabled')).toBeDefined()
  })

  it('sin texto inicial solo muestra las opciones', () => {
    const w = mount(BaseSelect, { props: { etiqueta: 'Punto', opciones } })
    expect(w.findAll('option').map((o) => o.text())).toEqual(['Puerta Principal'])
  })
})

describe('EncabezadoPantalla', () => {
  it('sin destino para volver ni etiqueta, solo muestra el título', () => {
    const w = mount(EncabezadoPantalla, { props: { titulo: 'Publicar ruta' } })
    expect(w.get('h1').text()).toBe('Publicar ruta')
    expect(w.find('a').exists()).toBe(false)
    expect(w.text()).toBe('Publicar ruta')
  })
})

describe('LogoKarider', () => {
  it('la variante de escudo no lleva el nombre escrito', () => {
    const w = mount(LogoKarider, { props: { variant: 'shield-only', size: 'xs' } })
    expect(w.find('[aria-label="KARider"]').exists()).toBe(false)
    expect(w.get('img').attributes('width')).toBe('24')
  })

  it('la variante completa centra el nombre debajo, con o sin subtítulo', () => {
    const w = mount(LogoKarider, { props: { variant: 'full', textColor: 'light' } })
    expect(w.text()).toContain('Carpooling UTTT')
    expect(w.get('img').classes()).toContain('bg-white')

    const sin = mount(LogoKarider, { props: { showSubtitle: false } })
    expect(sin.text()).not.toContain('Carpooling UTTT')
  })
})

describe('RoleSelector', () => {
  it('sin etiqueta no dibuja la leyenda', async () => {
    const w = mount(RoleSelector, { props: { modelValue: 'Pasajero' as const } })
    expect(w.find('legend').exists()).toBe(false)

    await w.get('input[value="Conductor"]').setValue(true)
    expect(w.emitted('update:modelValue')).toEqual([['Conductor']])
  })
})

describe('TarjetaSeccion', () => {
  it('sin título muestra solo su contenido', () => {
    const w = mount(TarjetaSeccion, { slots: { default: 'Contenido' } })
    expect(w.find('h2').exists()).toBe(false)
    expect(w.text()).toBe('Contenido')
  })

  it('con título, la etiqueta y el ícono son opcionales', () => {
    const simple = mount(TarjetaSeccion, { props: { titulo: 'Ruta' } })
    expect(simple.text()).toBe('Ruta')
    expect(simple.find('svg').exists()).toBe(false)

    const completa = mount(TarjetaSeccion, {
      props: { titulo: 'Ruta', icono: Car, etiqueta: 'Nuevo', resaltada: true },
    })
    expect(completa.text()).toContain('Nuevo')
    expect(completa.find('svg').exists()).toBe(true)
  })
})
