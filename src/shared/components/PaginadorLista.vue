<script setup lang="ts">
import { computed } from 'vue'
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'
import { casillasDePaginas, POR_PAGINA, totalPaginas } from '@/core/utils/paginacion'

/** HU-26: «‹ Anterior 1 2 3 … 25 Siguiente ›». No se muestra si todo cabe en una página. */
const props = defineProps<{
  pagina: number
  total: number
  /** Qué se está paginando, en plural: «reservas», «viajes». */
  elementos: string
  cargando?: boolean
}>()
const emit = defineEmits<{ cambiar: [pagina: number] }>()

const paginas = computed(() => totalPaginas(props.total))
const casillas = computed(() => casillasDePaginas(props.pagina, paginas.value))
const primero = computed(() => (props.pagina - 1) * POR_PAGINA + 1)
const ultimo = computed(() => Math.min(props.pagina * POR_PAGINA, props.total))

const ESTILO_BOTON =
  'h-10 flex items-center justify-center text-xs font-bold text-[#1D2D44] transition-colors ' +
  'hover:bg-[#EAF2F8] disabled:text-[#8AA9C4] disabled:hover:bg-white disabled:cursor-not-allowed ' +
  'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#0284C7]'
</script>

<template>
  <nav
    v-if="paginas > 1"
    class="pt-3 flex flex-col items-center gap-2"
    :aria-label="`Páginas de ${elementos}`"
  >
    <ul
      class="flex max-w-full rounded-xl bg-white border border-[#C9DCE8] shadow-xs overflow-hidden divide-x divide-[#C9DCE8]"
    >
      <li>
        <button
          type="button"
          :class="[ESTILO_BOTON, 'px-2.5 sm:px-3.5 gap-1']"
          :disabled="cargando || pagina === 1"
          aria-label="Página anterior"
          @click="emit('cambiar', pagina - 1)"
        >
          <ChevronLeft class="w-4 h-4" aria-hidden="true" />
          <span class="hidden sm:inline">Anterior</span>
        </button>
      </li>
      <li v-for="c in casillas" :key="c" class="min-w-0">
        <button
          v-if="typeof c === 'number'"
          type="button"
          :class="[
            ESTILO_BOTON,
            'w-8 sm:w-10',
            { 'bg-[#1D2D44] text-white! hover:bg-[#1D2D44]!': c === pagina },
          ]"
          :disabled="cargando"
          :aria-label="`Página ${c}`"
          :aria-current="c === pagina ? 'page' : undefined"
          @click="emit('cambiar', c)"
        >
          {{ c }}
        </button>
        <span
          v-else
          class="h-10 w-6 sm:w-10 flex items-center justify-center text-xs text-[#4B5563]"
          aria-hidden="true"
          >…</span
        >
      </li>
      <li>
        <button
          type="button"
          :class="[ESTILO_BOTON, 'px-2.5 sm:px-3.5 gap-1']"
          :disabled="cargando || pagina === paginas"
          aria-label="Página siguiente"
          @click="emit('cambiar', pagina + 1)"
        >
          <span class="hidden sm:inline">Siguiente</span>
          <ChevronRight class="w-4 h-4" aria-hidden="true" />
        </button>
      </li>
    </ul>
    <p class="text-[11px] text-[#4B5563]" role="status">
      Mostrando {{ primero }}–{{ ultimo }} de {{ total }} {{ elementos }}
    </p>
  </nav>
</template>
