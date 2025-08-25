<template>
  <span
    class="inline-flex px-2 py-1 text-xs font-semibold rounded-full"
    :class="badgeClasses"
  >
    {{ text }}
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'

interface Props {
  status: string
  type?: 'default' | 'success' | 'error' | 'warning' | 'info'
  text?: string
}

const props = withDefaults(defineProps<Props>(), {
  type: 'default',
  text: undefined
})

const text = computed(() => {
  return props.text || props.status
})

const badgeClasses = computed(() => {
  const statusLower = props.status.toLowerCase()
  
  // Auto-detect type based on common status values
  if (props.type === 'default') {
    if (statusLower === 'enabled' || statusLower === 'active') {
      return 'bg-green-100 text-green-800'
    } else if (statusLower === 'disabled' || statusLower === 'inactive') {
      return 'bg-red-100 text-red-800'
    } else if (statusLower === 'default') {
      return 'bg-blue-100 text-blue-800'
    } else if (statusLower === 'custom') {
      return 'bg-gray-100 text-gray-800'
    }
  }
  
  // Manual type specification
  switch (props.type) {
    case 'success':
      return 'bg-green-100 text-green-800'
    case 'error':
      return 'bg-red-100 text-red-800'
    case 'warning':
      return 'bg-yellow-100 text-yellow-800'
    case 'info':
      return 'bg-blue-100 text-blue-800'
    default:
      return 'bg-gray-100 text-gray-800'
  }
})
</script>
