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
            <DialogPanel class="w-full max-w-2xl transform overflow-hidden rounded-2xl modal-panel">
              <DialogTitle as="h3" class="modal-header">
                Edit Access Key
              </DialogTitle>
              <form @submit.prevent="handleSubmit" class="mt-4 space-y-4">
                <!-- Restrict User Policy Toggle (only show when policy is inherited) -->
                <div v-if="showRestrictToggle" class="mb-4">
                  <div class="flex items-center justify-between">
                    <label class="form-label">Restrict beyond user policy</label>
                    <div class="flex items-center space-x-2">
                      <span class="text-sm text-gray-400">OFF</span>
                      <button
                        type="button"
                        @click="toggleRestrictPolicy"
                        :class="[
                          'relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2',
                          form.restrictBeyondUserPolicy 
                            ? 'bg-blue-600' 
                            : 'bg-gray-200'
                        ]"
                      >
                        <span
                          :class="[
                            'inline-block h-4 w-4 transform rounded-full bg-white transition-transform',
                            form.restrictBeyondUserPolicy 
                              ? 'translate-x-6' 
                              : 'translate-x-1'
                          ]"
                        />
                      </button>
                      <span class="text-sm text-gray-400">ON</span>
                    </div>
                  </div>
                  <p class="text-sm text-gray-500 mt-2">
                    You can specify an optional JSON-formatted IAM policy to further restrict Access Key access to a subset of the actions and resources explicitly allowed for the parent user. Additional access beyond that of the parent user cannot be implemented through these policies.
                  </p>
                </div>

                <!-- Current User Policy (when restrictUserPolicy is enabled) -->
                <div v-if="form.restrictBeyondUserPolicy && showRestrictToggle" class="mb-4">
                  <label class="form-label">Current User Policy - edit the JSON to remove permissions for this Access Key</label>
                  <textarea
                    v-model="form.currentUserPolicy"
                    class="form-input h-48 font-mono text-sm"
                    placeholder="Loading user policy..."
                    :disabled="loadingPolicy"
                  ></textarea>
                </div>

                <!-- Custom Access Key Policy -->
                <div v-if="!showRestrictToggle">
                  <div class="flex items-center justify-between">
                    <label class="form-label">Access Key Policy</label>
                    <div class="flex space-x-2">
                      <button
                        type="button"
                        @click="formatPolicy"
                        class="text-sm text-blue-600 hover:text-blue-500"
                      >
                        Format
                      </button>
                      <button
                        type="button"
                        @click="copyPolicy"
                        class="text-sm text-blue-600 hover:text-blue-500"
                      >
                        Copy
                      </button>
                    </div>
                  </div>
                  <textarea
                    v-model="form.policy"
                    rows="8"
                    class="form-input font-mono text-sm"
                    placeholder="Enter JSON policy or leave empty for no policy"
                  ></textarea>
                  <div v-if="policyError" class="text-red-500 text-sm mt-1">
                    {{ policyError }}
                  </div>
                  <p class="text-gray-500 text-xs mt-1">
                    Enter a valid JSON policy or leave empty for no policy. Use the Format button to prettify your JSON.
                  </p>
                </div>

                <!-- Expiry -->
                <div>
                  <label class="form-label">Expiry</label>
                  <input
                    v-model="form.expiry"
                    type="datetime-local"
                    class="form-input"
                  />
                </div>

                <!-- Name -->
                <div>
                  <label class="form-label">Name</label>
                  <input
                    v-model="form.name"
                    type="text"
                    class="form-input"
                    placeholder="My API Key"
                  />
                </div>

                <!-- Description -->
                <div>
                  <label class="form-label">Description</label>
                  <input
                    v-model="form.description"
                    type="text"
                    class="form-input"
                    placeholder="API access for application X"
                  />
                </div>

                <!-- Status Toggle -->
                <div>
                  <div class="flex items-center space-x-2">
                    <input
                      v-model="form.enabled"
                      type="checkbox"
                      id="statusToggle"
                      class="form-checkbox"
                    />
                    <label for="statusToggle" class="form-label mb-0">
                      Enable Access Key
                    </label>
                  </div>
                </div>

                <div class="flex justify-end space-x-3 pt-4">
                  <button
                    type="button"
                    @click="$emit('close')"
                    class="btn btn-secondary"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    :disabled="loading"
                    class="btn btn-primary"
                  >
                    {{ loading ? 'Saving...' : 'Save Changes' }}
                  </button>
                </div>
              </form>
            </DialogPanel>
          </TransitionChild>
        </div>
      </div>
    </Dialog>
  </TransitionRoot>
</template>

<script setup lang="ts">
import { reactive, ref, watch, computed } from 'vue'
import { 
  Dialog, 
  DialogPanel, 
  DialogTitle, 
  TransitionChild, 
  TransitionRoot 
} from '@headlessui/vue'
import { useToast } from 'vue-toastification'
import { copyToClipboard } from '@/helpers/clipboard'
import { authApi } from '@/api'
import type { AccessKey } from '@/types'

interface Props {
  show: boolean
  loading?: boolean
  accessKey?: AccessKey | null
}

interface AccessKeyEditForm {
  policy: string
  expiry: string
  name: string
  description: string
  enabled: boolean
  restrictBeyondUserPolicy: boolean
  currentUserPolicy: string
}

interface Emits {
  (event: 'close'): void
  (event: 'submit', form: AccessKeyEditForm & { accessKey: string }): void
}

const props = withDefaults(defineProps<Props>(), {
  loading: false,
  accessKey: null
})

const emit = defineEmits<Emits>()
const toast = useToast()

const form = reactive<AccessKeyEditForm>({
  policy: '',
  expiry: '',
  name: '',
  description: '',
  enabled: true,
  restrictBeyondUserPolicy: false,
  currentUserPolicy: ''
})

const policyError = ref('')
const loadingPolicy = ref(false)

// Check if we should show the restrict toggle (when policy is inherited)
const showRestrictToggle = computed(() => {
  return props.accessKey?.policy === 'Inherited from user'
})

const fetchUserPolicy = async () => {
  try {
    loadingPolicy.value = true
    const response = await authApi.getCurrentUserPolicy()
    form.currentUserPolicy = JSON.stringify(response.policy, null, 2)
  } catch (error) {
    console.error('Failed to fetch user policy:', error)
    form.currentUserPolicy = '{}'
  } finally {
    loadingPolicy.value = false
  }
}

const toggleRestrictPolicy = async () => {
  form.restrictBeyondUserPolicy = !form.restrictBeyondUserPolicy
  if (form.restrictBeyondUserPolicy) {
    await fetchUserPolicy()
  }
}

const handleSubmit = () => {
  if (!props.accessKey) return
  let policy = form.policy
  
  // If restrictBeyondUserPolicy is enabled, use the currentUserPolicy
  if (form.restrictBeyondUserPolicy && showRestrictToggle.value) {
    policy = form.currentUserPolicy
  }
  
  // Validate policy JSON if provided
  if (policy.trim()) {
    try {
      const parsedPolicy = JSON.parse(policy)
      policy = JSON.stringify(parsedPolicy)
      policyError.value = ''
    } catch (error) {
      policyError.value = 'Invalid JSON format'
      return
    }
  } else {
      policyError.value = ''
  }
  
  // Convert local timezone date to UTC for submission
  let expiryUTC = form.expiry
  if (form.expiry) {
    const localDate = new Date(form.expiry)
    expiryUTC = localDate.toISOString()
  }
  
  emit('submit', { 
    ...form,
    policy,
    expiry: expiryUTC,
    accessKey: props.accessKey.accessKey
  })
}

const copyPolicy = async () => {
  try {
    await copyToClipboard(form.policy)
    toast.success('Policy copied to clipboard')
  } catch (error) {
    toast.error('Failed to copy policy')
  }
}

const formatPolicy = () => {
  if (form.policy.trim()) {
    try {
      const parsedPolicy = JSON.parse(form.policy)
      form.policy = JSON.stringify(parsedPolicy, null, 2)
      policyError.value = ''
      toast.success('Policy formatted successfully')
    } catch (error) {
      policyError.value = 'Invalid JSON format'
      toast.error('Invalid JSON format')
    }
  }
}

// Update form when accessKey prop changes
watch(() => props.accessKey, (newAccessKey) => {
  if (newAccessKey) {
    // If policy is inherited, keep the textarea empty
    if (newAccessKey.policy === 'Inherited from user') {
      form.policy = ''
    } else if (newAccessKey.policy) {
      try {
        const parsedPolicy = JSON.parse(newAccessKey.policy)
        form.policy = JSON.stringify(parsedPolicy, null, 2)
      } catch {
        form.policy = newAccessKey.policy
      }
    } else {
      form.policy = ''
    }
    
    // Convert expiry date to datetime-local format
    if (newAccessKey.expiry) {
      try {
        const date = new Date(newAccessKey.expiry)
        if (!isNaN(date.getTime())) {
          // Format as YYYY-MM-DDTHH:MM for datetime-local input
          const year = date.getFullYear()
          const month = String(date.getMonth() + 1).padStart(2, '0')
          const day = String(date.getDate()).padStart(2, '0')
          const hours = String(date.getHours()).padStart(2, '0')
          const minutes = String(date.getMinutes()).padStart(2, '0')
          form.expiry = `${year}-${month}-${day}T${hours}:${minutes}`
        } else {
          form.expiry = ''
        }
      } catch {
        form.expiry = ''
      }
    } else {
      form.expiry = ''
    }
    form.name = newAccessKey.name || ''
    form.description = newAccessKey.description || ''
    form.enabled = newAccessKey.status === 'enabled'
    
    // Reset restrictBeyondUserPolicy when editing a different access key
    form.restrictBeyondUserPolicy = false
    form.currentUserPolicy = ''
  }
}, { immediate: true })

// Validate policy as user types
watch(() => form.policy, (newPolicy) => {
  if (newPolicy.trim()) {
    try {
      JSON.parse(newPolicy)
      policyError.value = ''
    } catch {
      policyError.value = 'Invalid JSON format'
    }
  } else {
    policyError.value = ''
  }
})

// Validate currentUserPolicy when restrictBeyondUserPolicy is enabled
watch(() => form.currentUserPolicy, (newPolicy) => {
  if (form.restrictBeyondUserPolicy && newPolicy.trim()) {
    try {
      JSON.parse(newPolicy)
      policyError.value = ''
    } catch {
      policyError.value = 'Invalid JSON format in user policy'
    }
  }
})

// Reset form when modal is closed
watch(() => props.show, (newShow) => {
  if (!newShow) {
    form.policy = ''
    form.expiry = ''
    form.name = ''
    form.description = ''
    form.enabled = true
    form.restrictBeyondUserPolicy = false
    form.currentUserPolicy = ''
    policyError.value = ''
  }
})
</script>

<style scoped>
.form-checkbox {
  @apply h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded;
}
</style>
