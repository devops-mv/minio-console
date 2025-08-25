<template>
  <div v-if="items && items.length > 0" class="flex flex-wrap gap-1">
    <span
      v-for="item in displayItems"
      :key="item"
      class="inline-flex px-2 py-1 text-xs font-medium rounded"
      :class="tagClasses"
    >
      {{ item }}
    </span>
    <span v-if="hasMore" class="text-xs text-gray-500">
      +{{ items.length - maxVisible }} more
    </span>
  </div>
  <span v-else class="text-gray-400">{{ emptyText }}</span>
</template>

<script setup lang="ts">
import { computed } from 'vue'

interface Props {
  items?: string[]
  maxVisible?: number
  variant?: 'primary' | 'secondary' | 'success' | 'warning' | 'info'
  emptyText?: string
}

const props = withDefaults(defineProps<Props>(), {
  items: () => [],
  maxVisible: 3,
  variant: 'primary',
  emptyText: 'None'
})

const displayItems = computed(() => {
  return props.items.slice(0, props.maxVisible)
})

const hasMore = computed(() => {
  return props.items.length > props.maxVisible
})

const tagClasses = computed(() => {
  switch (props.variant) {
    case 'primary':
      return 'bg-blue-100 text-blue-800'
    case 'secondary':
      return 'bg-gray-100 text-gray-800'
    case 'success':
      return 'bg-green-100 text-green-800'
    case 'warning':
      return 'bg-yellow-100 text-yellow-800'
    case 'info':
      return 'bg-purple-100 text-purple-800'
    default:
      return 'bg-blue-100 text-blue-800'
  }
})
</script>
