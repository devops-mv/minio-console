<template>
  <button
    @click="themeStore.toggleTheme()"
    class="p-2 rounded-full transition-colors duration-200 hover:bg-gray-100 dark:hover:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-minio-500 focus:ring-offset-2 dark:focus:ring-offset-gray-900"
    :title="isDark ? 'Switch to light mode' : 'Switch to dark mode'"
  >
    <SunIcon 
      v-if="isDark" 
      class="w-5 h-5 text-yellow-500" 
    />
    <MoonIcon 
      v-else 
      class="w-5 h-5 text-gray-600 dark:text-gray-300" 
    />
  </button>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { SunIcon, MoonIcon } from '@heroicons/vue/24/outline'
import { useThemeStore } from '@/stores/theme'

const themeStore = useThemeStore()
const isDark = computed(() => themeStore.isDark)
</script>
