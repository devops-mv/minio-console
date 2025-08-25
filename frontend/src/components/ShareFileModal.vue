<template>
  <TransitionRoot appear :show="show" as="template">
    <Dialog as="div" @close="$emit('close')" class="relative z-50">
      <TransitionChild
        as="template"
        enter="ease-out duration-300"
        enter-from="opacity-0"
        enter-to="opacity-100"
        leave="ease-in duration-200"
        leave-from="opacity-100"
        leave-to="opacity-0"
      >
        <div class="fixed inset-0 bg-overlay-modal" />
      </TransitionChild>

      <div class="fixed inset-0 overflow-y-auto">
        <div class="flex min-h-full items-center justify-center p-4 text-center">
          <TransitionChild
            as="template"
            enter="ease-out duration-300"
            enter-from="opacity-0 scale-95"
            enter-to="opacity-100 scale-100"
            leave="ease-in duration-200"
            leave-from="opacity-100 scale-100"
            leave-to="opacity-0 scale-95"
          >
            <DialogPanel class="modal-panel max-w-md">
              <div class="flex items-center justify-between mb-4">
                <div class="flex items-center space-x-3">
                  <div class="accent-box">
                    <ShareIcon class="accent-icon" />
                  </div>
                  <DialogTitle as="h3" class="modal-header">
                    Share File
                  </DialogTitle>
                </div>
                <button
                  type="button"
                  class="modal-close-button"
                  @click="$emit('close')"
                >
                  <span class="sr-only">Close</span>
                  <XMarkIcon class="h-6 w-6" aria-hidden="true" />
                </button>
              </div>

              <div class="mt-2">
                <p class="text-sm text-tertiary mb-6">
                  The following URL lets you share this object without requiring a login.<br/>
                  The URL expires automatically at the earlier of your configured time (12 hours) or the expiration of your current web session.
                </p>

                <div class="space-y-4">
                  <!-- Duration Controls -->
                  <div>
                    <label class="block text-sm font-medium text-primary mb-3">Active for</label>
                    <div class="flex space-x-4">
                      <div class="flex-1">
                        <label class="block text-xs text-tertiary mb-1">Days</label>
                        <input
                          v-model.number="days"
                          type="number"
                          min="0"
                          max="0"
                          class="form-input text-center"
                          readonly
                        />
                      </div>
                      <div class="flex-1">
                        <label class="block text-xs text-tertiary mb-1">Hours</label>
                        <input
                          v-model.number="hours"
                          type="number"
                          min="0"
                          max="12"
                          class="form-input text-center"
                          :class="{ 'input-error': validationError }"
                          @input="validateDuration"
                        />
                      </div>
                      <div class="flex-1">
                        <label class="block text-xs text-tertiary mb-1">Minutes</label>
                        <input
                          v-model.number="minutes"
                          type="number"
                          min="0"
                          max="59"
                          class="form-input text-center"
                          :class="{ 'input-error': validationError }"
                          @input="validateDuration"
                        />
                      </div>
                    </div>
                    
                    <div v-if="validationError" class="mt-2 validation-error">
                      {{ validationError }}
                    </div>
                  </div>

                  <!-- Expiry Info -->
                  <div v-if="!validationError && totalSeconds > 0" class="info-box">
                    <div class="flex items-center info-text">
                      <ClockIcon class="h-4 w-4 mr-2" />
                      Link will be available until: {{ expiryDate }}
                    </div>
                  </div>

                  <!-- URL Display -->
                  <div v-if="shareUrl" class="space-y-2">
                    <label class="form-label">Shareable URL</label>
                    <div class="flex">
                      <input
                        :value="shareUrl"
                        readonly
                        class="flex-1 px-3 py-2 border border-theme rounded-l-md bg-gray-50 dark:bg-gray-700 text-sm font-mono text-primary"
                      />
                      <button
                        @click="copyUrl"
                        class="copy-button"
                        title="Copy to clipboard"
                      >
                        <DocumentDuplicateIcon class="copy-icon" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div class="mt-6 flex justify-end space-x-3">
                <button
                  type="button"
                  class="btn btn-secondary"
                  @click="$emit('close')"
                >
                  Close
                </button>
                <button
                  type="button"
                  :disabled="!!validationError || totalSeconds === 0 || loading"
                  class="inline-flex justify-center rounded-md border border-transparent bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  @click="generateShareUrl"
                >
                  <LoadingSpinner v-if="loading" class="h-4 w-4 mr-2" />
                  {{ shareUrl ? 'Regenerate URL' : 'Generate URL' }}
                </button>
              </div>
            </DialogPanel>
          </TransitionChild>
        </div>
      </div>
    </Dialog>
  </TransitionRoot>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import {
  Dialog,
  DialogPanel,
  DialogTitle,
  TransitionChild,
  TransitionRoot
} from '@headlessui/vue'
import {
  ShareIcon,
  XMarkIcon,
  ClockIcon,
  DocumentDuplicateIcon
} from '@heroicons/vue/24/outline'
import { objectsApi } from '@/api'
import { copyToClipboard } from '@/helpers/clipboard'
import LoadingSpinner from './LoadingSpinner.vue'
import { useToast } from 'vue-toastification'

interface Props {
  show: boolean
  bucketName: string
  objectName: string
}

interface Emits {
  (e: 'close'): void
}

const props = defineProps<Props>()
defineEmits<Emits>()

const toast = useToast()

// Duration state
const days = ref(0)
const hours = ref(12)
const minutes = ref(0)

// UI state
const loading = ref(false)
const shareUrl = ref('')
const validationError = ref('')

// Computed values
const totalSeconds = computed(() => {
  return days.value * 24 * 60 * 60 + hours.value * 60 * 60 + minutes.value * 60
})

const expiryDate = computed(() => {
  if (totalSeconds.value === 0) return ''
  
  const now = new Date()
  const expiry = new Date(now.getTime() + totalSeconds.value * 1000)
  
  return expiry.toLocaleDateString('en-US', {
    month: '2-digit',
    day: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZoneName: 'short'
  })
})

const validateDuration = () => {
  validationError.value = ''
  
  // Check if total duration exceeds 12 hours
  const maxHours = 12
  const totalHours = days.value * 24 + hours.value + minutes.value / 60
  
  if (totalHours > maxHours) {
    validationError.value = 'Please select a valid duration.'
    return false
  }
  
  if (totalSeconds.value === 0) {
    validationError.value = 'Duration must be greater than 0.'
    return false
  }
  
  return true
}

const generateShareUrl = async () => {
  if (!validateDuration()) {
    return
  }
  
  loading.value = true
  try {
    const response = await objectsApi.getPresignedUrl(
      props.bucketName,
      props.objectName,
      'GET',
      totalSeconds.value
    )
    
    shareUrl.value = response.presignedUrl
    toast.success('Shareable URL generated successfully')
  } catch (error) {
    console.error('Error generating shareable URL:', error)
    toast.error('Failed to generate shareable URL')
  } finally {
    loading.value = false
  }
}

const copyUrl = async () => {
  if (!shareUrl.value) return
  
  try {
    await copyToClipboard(shareUrl.value)
    toast.success('URL copied to clipboard')
  } catch (error) {
    console.error('Error copying URL:', error)
    toast.error('Failed to copy URL to clipboard')
  }
}

// Reset state when modal opens/closes
watch(() => props.show, (show) => {
  if (show) {
    // Reset to default values
    days.value = 0
    hours.value = 12
    minutes.value = 0
    shareUrl.value = ''
    validationError.value = ''
    validateDuration()
  }
})

// Validate duration when values change
watch([days, hours, minutes], () => {
  validateDuration()
})
</script>
