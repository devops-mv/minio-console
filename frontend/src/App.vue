<template>
  <div id="app" class="min-h-screen bg-surface-secondary">
    <router-view />
    
    <!-- Global Confirmation Dialog -->
    <ConfirmationDialog
      :is-open="confirmationState.isOpen"
      :message="confirmationState.message"
      :title="confirmationState.title"
      :confirm-button-text="confirmationState.confirmButtonText"
      :cancel-button-text="confirmationState.cancelButtonText"
      @confirm="handleConfirm"
      @cancel="handleCancel"
    />
  </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { useAuthStore } from '@/stores/auth'
import { useThemeStore } from '@/stores/theme'
import { useConfirmation } from '@/helpers/confirmation'
import ConfirmationDialog from '@/components/ConfirmationDialog.vue'

const authStore = useAuthStore()
const themeStore = useThemeStore()
const { confirmationState, handleConfirm, handleCancel } = useConfirmation()

onMounted(() => {
  // Initialize theme from localStorage
  themeStore.initializeTheme()
  
  // Check if user is logged in on app initialization
  authStore.checkAuth()
})
</script>
