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
                Assign Policies
              </DialogTitle>
              <div class="mt-4">
                <!-- Search -->
                <div class="mb-4">
                  <input
                    v-model="searchTerm"
                    type="text"
                    class="form-input"
                    placeholder="Search policies..."
                  />
                </div>

                <!-- Policies List -->
                <div class="max-h-96 overflow-y-auto border-theme rounded-lg">
                  <LoadingSpinner v-if="loadingPolicies" />
                  <div v-else-if="filteredPolicies.length > 0" class="divide-y divide-theme">
                    <div
                      v-for="policy in filteredPolicies"
                      :key="policy.name"
                      class="flex items-center p-4 hover-surface"
                    >
                      <input
                        v-model="selectedPolicies"
                        :value="policy.name"
                        type="checkbox"
                        :id="`policy-${policy.name}`"
                        class="form-checkbox"
                      />
                      <label :for="`policy-${policy.name}`" class="ml-3 flex-1 cursor-pointer">
                        <div class="flex items-center justify-between">
                          <div>
                            <div class="font-medium text-primary">{{ policy.name }}</div>
                            <div class="text-sm text-tertiary">
                              Version: {{ policy.version }} • {{ policy.statement.length }} statements
                            </div>
                          </div>
                          <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                            Policy
                          </span>
                        </div>
                      </label>
                    </div>
                  </div>
                  <div v-else class="p-8 text-center text-tertiary">
                    {{ searchTerm ? 'No policies found matching your search.' : 'No policies available.' }}
                  </div>
                </div>

                <!-- Selected Count -->
                <div class="mt-4 text-sm text-secondary">
                  {{ selectedPolicies.length }} policies selected
                </div>

                <!-- Actions -->
                <div class="flex justify-end space-x-3 mt-6">
                  <button
                    type="button"
                    @click="$emit('close')"
                    class="btn btn-secondary"
                  >
                    Cancel
                  </button>
                  <button
                    @click="handleSubmit"
                    :disabled="loading || selectedPolicies.length === 0"
                    class="btn btn-primary"
                  >
                    {{ loading ? 'Assigning...' : 'Assign Policies' }}
                  </button>
                </div>
              </div>
            </DialogPanel>
          </TransitionChild>
        </div>
      </div>
    </Dialog>
  </TransitionRoot>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import { 
  Dialog, 
  DialogPanel, 
  DialogTitle, 
  TransitionChild, 
  TransitionRoot 
} from '@headlessui/vue'
import { policiesApi } from '@/api'
import type { Policy } from '@/types'
import LoadingSpinner from '@/components/LoadingSpinner.vue'

interface Props {
  show: boolean
  loading?: boolean
  currentPolicies: string[]
}

interface Emits {
  (event: 'close'): void
  (event: 'submit', changes: { policiesToAdd: string[]; policiesToRemove: string[] }): void
}

const props = withDefaults(defineProps<Props>(), {
  loading: false,
  currentPolicies: () => []
})

const emit = defineEmits<Emits>()

const loadingPolicies = ref(false)
const searchTerm = ref('')
const availablePolicies = ref<Policy[]>([])
const selectedPolicies = ref<string[]>([])

const filteredPolicies = computed(() => {
  if (!searchTerm.value) return availablePolicies.value
  
  return availablePolicies.value.filter(policy =>
    policy.name.toLowerCase().includes(searchTerm.value.toLowerCase())
  )
})

const loadPolicies = async () => {
  try {
    loadingPolicies.value = true
    const response = await policiesApi.list()
    availablePolicies.value = response.policies
    
    // Pre-select current policies
    selectedPolicies.value = [...props.currentPolicies]
  } catch (error) {
    console.error('Error loading policies:', error)
    availablePolicies.value = []
  } finally {
    loadingPolicies.value = false
  }
}

const handleSubmit = () => {
  const currentPolicies = new Set(props.currentPolicies)
  const selectedPoliciesSet = new Set(selectedPolicies.value)
  
  const policiesToAdd = selectedPolicies.value.filter(policy => !currentPolicies.has(policy))
  const policiesToRemove = props.currentPolicies.filter(policy => !selectedPoliciesSet.has(policy))
  
  emit('submit', { policiesToAdd, policiesToRemove })
}

// Load policies when modal opens
watch(() => props.show, (newShow) => {
  if (newShow) {
    loadPolicies()
  } else {
    searchTerm.value = ''
    selectedPolicies.value = []
  }
})

onMounted(() => {
  if (props.show) {
    loadPolicies()
  }
})
</script>

<style scoped>
.form-checkbox {
  @apply h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded;
}
</style>
