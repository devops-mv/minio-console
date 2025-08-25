<template>
  <div class="text-center py-12">
    <component :is="icon" class="mx-auto h-12 w-12 text-gray-400" />
    <h3 class="mt-2 text-sm font-medium text-gray-900">{{ title }}</h3>
    <p class="mt-1 text-sm text-gray-500">{{ description }}</p>
    <div v-if="showAction" class="mt-6">
      <button
        @click="$emit('action')"
        class="btn btn-primary"
      >
        <component :is="actionIcon" class="w-4 h-4 mr-2" />
        {{ actionText }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Component } from 'vue'

interface Props {
  icon: Component
  title: string
  description: string
  showAction?: boolean
  actionText?: string
  actionIcon?: Component
}

interface Emits {
  (event: 'action'): void
}

withDefaults(defineProps<Props>(), {
  showAction: false,
  actionText: 'Action',
  actionIcon: undefined
})

defineEmits<Emits>()
</script>
