<template>
  <TransitionRoot appear :show="show" as="template">
    <Dialog as="div" @close="$emit('close')" class="relative z-10">
      <TransitionChild
        as="template"
        enter="duration-300 ease-out"
        enter-from="opacity-0"
        enter-to="opacity-100"
        leave="duration-200 ease-in"
        leave-from="opacity-100"
        leave-to="opacity-0"
      >
        <div class="fixed inset-0 bg-overlay-modal" />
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
            <DialogPanel class="w-full max-w-lg transform overflow-hidden rounded-2xl modal-panel">
              <DialogTitle as="h3" class="modal-header mb-4">
                User Created Successfully
              </DialogTitle>
              
              <div class="bg-yellow-50 dark:bg-yellow-700/40 border border-yellow-200 dark:border-yellow-700 rounded-lg p-4 mb-6">
                <div class="flex">
                  <div class="flex-shrink-0">
                    <svg class="h-5 w-5 text-yellow-600 dark:text-yellow-400" viewBox="0 0 20 20" fill="currentColor">
                      <path fill-rule="evenodd" d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 5a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 5zm0 9a1 1 0 100-2 1 1 0 000 2z" clip-rule="evenodd" />
                    </svg>
                  </div>
                  <div class="ml-3">
                    <h3 class="text-sm font-medium text-yellow-800 dark:text-yellow-200">
                      Important: Save these credentials now
                    </h3>
                    <div class="mt-2 text-sm text-yellow-700 dark:text-yellow-300">
                      <p>The secret key will only be shown once. Make sure to copy and save it securely before closing this dialog.</p>
                    </div>
                  </div>
                </div>
              </div>

              <div class="space-y-4">
                <!-- Access Key -->
                <div>
                  <label class="form-label">
                    Access Key
                  </label>
                  <div class="flex items-center space-x-2">
                    <div class="flex-1 bg-surface-secondary border border-theme rounded-lg p-3 font-mono text-sm break-all text-primary">
                      {{ user.accessKey }}
                    </div>
                    <button
                      @click="handleCopy(user.accessKey, 'accessKey')"
                      class="flex-shrink-0 inline-flex items-center justify-center w-10 h-10 border border-theme rounded-lg hover:bg-surface-secondary focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-minio-500 transition-colors"
                      :class="copiedStates.accessKey ? 'text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20 border-green-300 dark:border-green-600' : 'text-secondary'"
                    >
                      <CheckIcon v-if="copiedStates.accessKey" class="w-5 h-5" />
                      <ClipboardDocumentIcon v-else class="w-5 h-5" />
                    </button>
                  </div>
                </div>

                <!-- Secret Key -->
                <div>
                  <label class="form-label">
                    Secret Key
                  </label>
                  <div class="flex items-center space-x-2">
                    <div class="flex-1 bg-surface-secondary border border-theme rounded-lg p-3 font-mono text-sm break-all text-primary">
                      {{ user.secretKey }}
                    </div>
                    <button
                      @click="user.secretKey && handleCopy(user.secretKey, 'secretKey')"
                      class="flex-shrink-0 inline-flex items-center justify-center w-10 h-10 border border-theme rounded-lg hover:bg-surface-secondary focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-minio-500 transition-colors"
                      :class="copiedStates.secretKey ? 'text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20 border-green-300 dark:border-green-600' : 'text-secondary'"
                      :disabled="!user.secretKey"
                    >
                      <CheckIcon v-if="copiedStates.secretKey" class="w-5 h-5" />
                      <ClipboardDocumentIcon v-else class="w-5 h-5" />
                    </button>
                  </div>
                </div>

                <!-- User Status -->
                <div class="bg-green-50 dark:bg-green-700/40 border border-green-200 dark:border-green-700 rounded-lg p-4">
                  <div class="flex">
                    <div class="flex-shrink-0">
                      <svg class="h-5 w-5 text-green-600 dark:text-green-400" viewBox="0 0 20 20" fill="currentColor">
                        <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.236 4.53L8.23 10.661a.75.75 0 00-1.214.882l1.214 1.677a.75.75 0 001.214 0l4.072-5.69z" clip-rule="evenodd" />
                      </svg>
                    </div>
                    <div class="ml-3">
                      <h4 class="text-sm font-medium text-green-800 dark:text-green-200">User Created</h4>
                      <p class="text-sm text-green-700 dark:text-green-300">
                        User "{{ user.accessKey }}" has been created successfully and is ready to use.
                        <span v-if="user.policies && user.policies.length > 0">
                          Assigned policies: {{ user.policies.join(', ') }}.
                        </span>
                        <span v-if="user.groups && user.groups.length > 0">
                          Member of groups: {{ user.groups.join(', ') }}.
                        </span>
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div class="flex justify-end space-x-3 mt-6">
                <button
                  @click="handleCopyBoth"
                  class="btn btn-secondary"
                >
                  Copy Both
                </button>
                <button
                  @click="$emit('close')"
                  class="btn btn-primary"
                >
                  Done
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
import { reactive } from 'vue'
import { 
  Dialog, 
  DialogPanel, 
  DialogTitle, 
  TransitionChild, 
  TransitionRoot 
} from '@headlessui/vue'
import { ClipboardDocumentIcon, CheckIcon } from '@heroicons/vue/24/outline'
import { copyToClipboard } from '@/helpers/clipboard'
import { useToast } from 'vue-toastification'
import type { UserInfo } from '@/types'

interface Props {
  show: boolean
  user: UserInfo & { secretKey?: string }
}

interface Emits {
  (event: 'close'): void
}

const props = defineProps<Props>()
defineEmits<Emits>()

const toast = useToast()

const copiedStates = reactive({
  accessKey: false,
  secretKey: false,
  both: false
})

const handleCopy = async (text: string, type: 'accessKey' | 'secretKey') => {
  try {
    await copyToClipboard(text)
    copiedStates[type] = true
    toast.success(`${type === 'accessKey' ? 'Access Key' : 'Secret Key'} copied to clipboard`)
    
    // Reset the copied state after 2 seconds
    setTimeout(() => {
      copiedStates[type] = false
    }, 2000)
  } catch (error) {
    toast.error('Failed to copy to clipboard')
  }
}

const handleCopyBoth = async () => {
  try {
    if (!props.user.secretKey) {
      toast.error('Secret key not available')
      return
    }
    const credentials = `Access Key: ${props.user.accessKey}\nSecret Key: ${props.user.secretKey}`
    await copyToClipboard(credentials)
    copiedStates.both = true
    toast.success('Both credentials copied to clipboard')
    
    // Reset the copied state after 2 seconds
    setTimeout(() => {
      copiedStates.both = false
    }, 2000)
  } catch (error) {
    toast.error('Failed to copy credentials to clipboard')
  }
}
</script>
