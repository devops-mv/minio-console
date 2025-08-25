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
                Generate Access Key
              </DialogTitle>
              <form @submit.prevent="handleSubmit" class="mt-4">
                <div class="mb-4">
                  <label class="form-label">Name <span class="text-red-500">*</span></label>
                  <input
                    v-model="form.name"
                    type="text"
                    class="form-input"
                    placeholder="Friendly name for the access key"
                    required
                  />
                </div>

                <div class="mb-4">
                  <label class="form-label">Access Key</label>
                  <div class="flex space-x-2">
                    <input
                      v-model="form.accessKey"
                      type="text"
                      class="form-input flex-1"
                      placeholder="Auto-generated access key"
                    />
                    <button
                      type="button"
                      @click="generateKeys"
                      class="btn btn-secondary px-3"
                    >
                      Generate
                    </button>
                  </div>
                </div>

                <div class="mb-4">
                  <label class="form-label">Secret Key</label>
                  <div class="flex space-x-2">
                    <input
                      v-if="showSecretKey"
                      v-model="form.secretKey"
                      type="text"
                      class="form-input flex-1"
                      placeholder="Auto-generated secret key"
                    />
                    <input
                      v-else
                      :value="'•'.repeat(40)"
                      type="text"
                      class="form-input flex-1"
                      readonly
                    />
                    <button
                      type="button"
                      @click="showSecretKey = !showSecretKey"
                      class="btn btn-secondary px-3"
                    >
                      {{ showSecretKey ? 'Hide' : 'Show' }}
                    </button>
                    <button
                      type="button"
                      @click="generateKeys"
                      class="btn btn-secondary px-3"
                    >
                      Generate
                    </button>
                  </div>
                </div>

                <div class="mb-4">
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

                <div v-if="form.restrictBeyondUserPolicy" class="mb-4">
                  <label class="form-label">Current User Policy - edit the JSON to remove permissions for this Access Key</label>
                  <textarea
                    v-model="form.currentUserPolicy"
                    class="form-input h-48 font-mono text-sm"
                    placeholder="Loading user policy..."
                    :disabled="loadingPolicy"
                  ></textarea>
                </div>

                <div class="mb-4">
                  <label class="form-label">Expiry (Optional)</label>
                  <input
                    v-model="form.expiry"
                    type="datetime-local"
                    class="form-input"
                  />
                </div>
                
                <div class="mb-4">
                  <label class="form-label">Description (Optional)</label>
                  <input
                    v-model="form.description"
                    type="text"
                    class="form-input"
                    placeholder="API access for application X"
                  />
                </div>

                <div class="flex justify-end space-x-3">
                  <button
                    type="button"
                    @click="$emit('close')"
                    class="btn btn-secondary"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    :disabled="loading || !form.name"
                    class="btn btn-primary"
                  >
                    {{ loading ? 'Generating...' : 'Generate' }}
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
import { reactive, ref, watch, onMounted } from 'vue'
import { 
  Dialog, 
  DialogPanel, 
  DialogTitle, 
  TransitionChild, 
  TransitionRoot 
} from '@headlessui/vue'
import { authApi } from '@/api'

interface Props {
  show: boolean
  loading?: boolean
}

interface AccessKeyForm {
  accessKey: string
  secretKey: string
  expiry: string
  name: string
  description: string
  comments: string
  restrictBeyondUserPolicy: boolean
  currentUserPolicy: string
}

interface Emits {
  (event: 'close'): void
  (event: 'submit', form: AccessKeyForm): void
}

const props = withDefaults(defineProps<Props>(), {
  loading: false
})

const emit = defineEmits<Emits>()
const showSecretKey = ref(false)
const loadingPolicy = ref(false)

const form = reactive<AccessKeyForm>({
  accessKey: '',
  secretKey: '',
  expiry: '',
  name: '',
  description: '',
  comments: '',
  restrictBeyondUserPolicy: false,
  currentUserPolicy: ''
})

const generateKeys = () => {
  // Generate access key (AK + 16 random characters)
  const accessKeyId = 'AK' + Array.from({ length: 16 }, () => 
    'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'[Math.floor(Math.random() * 36)]
  ).join('')
  
  // Generate secret key (40 random characters)
  const secretKey = Array.from({ length: 40 }, () => 
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'[Math.floor(Math.random() * 64)]
  ).join('')
  
  form.accessKey = accessKeyId
  form.secretKey = secretKey
}

const fetchUserPolicy = async () => {
  try {
    loadingPolicy.value = true
    const response = await authApi.getCurrentUserPolicy()
    form.currentUserPolicy = JSON.stringify(response.policy, null, 2)
  } catch (error) {
    console.error('Failed to fetch user policy:', error)
    form.currentUserPolicy = ''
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
  emit('submit', { ...form })
}

const resetForm = () => {
  form.accessKey = ''
  form.secretKey = ''
  form.expiry = ''
  form.name = ''
  form.description = ''
  form.comments = ''
  form.restrictBeyondUserPolicy = false
  form.currentUserPolicy = ''
  showSecretKey.value = false
}

// Generate keys when modal opens
watch(() => props.show, (newShow) => {
  if (newShow) {
    generateKeys()
  } else {
    resetForm()
  }
})

onMounted(() => {
  if (props.show) {
    generateKeys()
  }
})
</script>

<style scoped>
.form-checkbox {
  @apply h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded;
}
</style>
