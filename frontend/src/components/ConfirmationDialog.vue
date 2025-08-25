<template>
  <TransitionRoot appear :show="isOpen" as="template">
    <Dialog as="div" @close="onCancel" class="relative z-50">
      <TransitionChild
        as="template"
        enter="duration-300 ease-out"
        enter-from="opacity-0"
        enter-to="opacity-100"
        leave="duration-200 ease-in"
        leave-from="opacity-100"
        leave-to="opacity-0"
      >
        <div class="fixed inset-0 bg-black bg-opacity-25 dark:bg-opacity-75" />
      </TransitionChild>

      <div class="fixed inset-0 overflow-y-auto">
        <div class="flex min-h-full items-center justify-center p-4 text-center">
          <TransitionChild
            as="template"
            enter="duration-300 ease-out"
            enter-from="opacity-0 scale-95"
            enter-to="opacity-100 scale-100"
            leave="duration-200 ease-in"
            leave-from="opacity-100 scale-100"
            leave-to="opacity-0 scale-95"
          >
            <DialogPanel class="w-full max-w-md transform overflow-hidden rounded-2xl bg-white dark:bg-gray-800 p-6 text-left align-middle shadow-xl transition-all">
              <div class="flex items-center mb-4">
                <div class="flex-shrink-0">
                  <ExclamationTriangleIcon class="h-6 w-6 text-red-600" />
                </div>
                <div class="ml-3">
                  <DialogTitle as="h3" class="text-lg font-medium leading-6 text-gray-900 dark:text-gray-100">
                    {{ title }}
                  </DialogTitle>
                </div>
              </div>
              
              <div class="mb-6">
                <p class="text-sm text-gray-600 dark:text-gray-300">
                  {{ message }}
                </p>
              </div>

              <div class="flex justify-end space-x-3">
                <button
                  type="button"
                  @click="onCancel"
                  class="btn btn-secondary"
                >
                  {{ cancelButtonText }}
                </button>
                <button
                  type="button"
                  @click="onConfirm"
                  class="btn btn-danger"
                >
                  {{ confirmButtonText }}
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
import { 
  Dialog, 
  DialogPanel, 
  DialogTitle, 
  TransitionChild, 
  TransitionRoot 
} from '@headlessui/vue'
import { ExclamationTriangleIcon } from '@heroicons/vue/24/outline'

export interface ConfirmationDialogProps {
  isOpen: boolean
  message: string
  title?: string
  confirmButtonText?: string
  cancelButtonText?: string
}

withDefaults(defineProps<ConfirmationDialogProps>(), {
  title: 'Are you sure?',
  confirmButtonText: 'Confirm',
  cancelButtonText: 'Cancel'
})

const emit = defineEmits<{
  confirm: []
  cancel: []
}>()

const onConfirm = () => {
  emit('confirm')
}

const onCancel = () => {
  emit('cancel')
}
</script>