<template>
  <div class="sm:flex sm:items-center mb-8">
    <div class="sm:flex-auto">
      <h1 class="text-2xl font-bold text-gray-900 dark:text-white">{{ title }}</h1>
      <p class="mt-2 text-sm text-gray-700 dark:text-gray-300">{{ description }}</p>
    </div>
    <div v-if="showAction" class="mt-4 sm:mt-0 sm:ml-16 sm:flex-none">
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
