import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, reactive } from 'vue'
import FormDatosPersonales, { type DatosPersonales } from '../FormDatosPersonales.vue'

function datos(): DatosPersonales {
  return {
    nombreCompleto: '',
    matricula: '',
    telefono: '',
    carreraId: '',
    cuatrimestre: '',
    correoInstitucional: '',
    password: '',
    confirmarPassword: '',
  }
}

/** Monta dentro de un formulario real, con v-model de ida y vuelta como en RegistroView. */
function montar() {
  const estado = reactive({ datos: datos() })
  const Contenedor = defineComponent({
    components: { FormDatosPersonales },
    setup() {
      return { estado }
    },
    template: `
      <FormDatosPersonales
        v-model="estado.datos"
        :errores="{}"
        :carreras="[{ id: 1, nombre: 'Ing. en Software' }]"
        dominio="uttt.edu.mx"
      />`,
  })
  const wrapper = mount(Contenedor)
  return { wrapper, estado }
}

describe('FormDatosPersonales', () => {
  it('escribe en cada campo y actualiza el modelo', async () => {
    const { wrapper, estado } = montar()

    await wrapper.get('input[placeholder="Ej. Rodrigo Hernández Morales"]').setValue('Ana Ruiz')
    await wrapper.get('input[placeholder="22300630"]').setValue('22300631')
    await wrapper.get('input[placeholder="7731234567"]').setValue('7731112222')
    await wrapper.findAll('select')[0]!.setValue('1')
    await wrapper.findAll('select')[1]!.setValue('5')
    await wrapper.get('input[type="email"]').setValue('ana@uttt.edu.mx')
    await wrapper.findAll('input[type="password"]')[0]!.setValue('Clave-Segura1')
    await wrapper.findAll('input[type="password"]')[1]!.setValue('Clave-Segura1')

    expect(estado.datos).toMatchObject({
      nombreCompleto: 'Ana Ruiz',
      matricula: '22300631',
      telefono: '7731112222',
      carreraId: 1,
      cuatrimestre: 5,
      correoInstitucional: 'ana@uttt.edu.mx',
      password: 'Clave-Segura1',
      confirmarPassword: 'Clave-Segura1',
    })
  })

  it('al salir de cada campo, avisa para validarlo', async () => {
    const { wrapper } = montar()
    const campos = [
      'input[placeholder="Ej. Rodrigo Hernández Morales"]',
      'input[placeholder="22300630"]',
      'input[placeholder="7731234567"]',
      'input[type="email"]',
    ]
    for (const selector of campos) {
      await wrapper.get(selector).trigger('blur')
    }
    const [carreraSelect] = wrapper.findAll('select')
    await carreraSelect!.trigger('blur')
    const passwords = wrapper.findAll('input[type="password"]')
    await passwords[0]!.trigger('blur')
    await passwords[1]!.trigger('blur')

    const validados = wrapper
      .findComponent(FormDatosPersonales)
      .emitted('validar')!
      .map((e) => e[0])
    expect(validados).toEqual(
      expect.arrayContaining([
        'nombreCompleto',
        'matricula',
        'telefono',
        'carreraId',
        'correoInstitucional',
        'password',
        'confirmarPassword',
      ]),
    )
  })

  it('avisa de inmediato si el nombre o la contraseña rebasan el máximo mientras se escribe', async () => {
    const { wrapper } = montar()

    await wrapper.get('input[placeholder="Ej. Rodrigo Hernández Morales"]').setValue('N'.repeat(70))
    await wrapper.findAll('input[type="password"]')[0]!.setValue('P'.repeat(40))

    const validados = wrapper
      .findComponent(FormDatosPersonales)
      .emitted('validar')!
      .map((e) => e[0])
    expect(validados).toContain('nombreCompleto')
    expect(validados).toContain('password')
  })
})
