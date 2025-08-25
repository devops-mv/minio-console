<template>
  <TransitionRoot appear :show="show" as="template">
    <Dialog as="div" @close="handleClose" class="relative z-10">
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
            <DialogPanel class="w-full max-w-6xl max-h-[95vh] transform overflow-hidden rounded-2xl modal-panel flex flex-col">
              <DialogTitle as="h3" class="modal-header flex items-center justify-between">
                <span>Policy: {{ policy?.name }}</span>
                <div class="flex items-center space-x-2">
                  <span v-if="isDefault" class="px-2 py-1 text-xs font-medium bg-gray-100 text-gray-700 rounded-full">
                    Default Policy
                  </span>
                  <button
                    v-if="!isDefault && !isEditing"
                    @click="startEditing"
                    class="text-sm text-blue-600 hover:text-blue-500 px-3 py-1 border border-blue-600 rounded-md hover:bg-blue-50"
                  >
                    Edit
                  </button>
                </div>
              </DialogTitle>
              
              <div v-if="displayPolicy" class="mt-4 flex-1 overflow-hidden flex flex-col">
                <!-- Loading state -->
                <div v-if="loading" class="mb-4 text-center py-8">
                  <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                  <p class="text-sm text-gray-500 mt-2">Loading policy details...</p>
                </div>

                <!-- View Mode -->
                <div v-else-if="!isEditing" class="mb-4 flex-1 flex flex-col">
                  <h4 class="text-sm font-medium text-gray-700 mb-2">Policy JSON:</h4>
                  <pre class="bg-gray-50 p-4 rounded-lg text-sm overflow-auto border flex-1 min-h-0">{{ JSON.stringify(displayPolicy, null, 2) }}</pre>
                </div>

                <!-- Edit Mode -->
                <div v-else class="mb-4 flex-1 flex flex-col">
                  <h4 class="text-sm font-medium text-gray-700 mb-2">Edit Policy JSON:</h4>
                  <div class="space-y-4 flex-1 flex flex-col">
                    <div>
                      <label class="block text-sm font-medium text-gray-700 mb-1">Version</label>
                      <input
                        v-model="editForm.version"
                        type="text"
                        class="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        placeholder="2012-10-17"
                      />
                    </div>
                    <div class="flex-1 flex flex-col min-h-0">
                      <label class="block text-sm font-medium text-gray-700 mb-1">Policy Statements (JSON)</label>
                      <textarea
                        v-model="editForm.statementJson"
                        class="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono text-sm flex-1 min-h-[400px] resize-none"
                        placeholder="Enter policy statements as JSON array..."
                      />
                    </div>
                    <div v-if="validationError" class="text-sm text-red-600 bg-red-50 p-3 rounded-md">
                      {{ validationError }}
                    </div>
                  </div>
                </div>

                <!-- Action Buttons -->
                <div class="flex justify-end space-x-3 mt-4 flex-shrink-0">
                  <button
                    v-if="isEditing"
                    @click="cancelEditing"
                    class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                    :disabled="saving"
                  >
                    Cancel
                  </button>
                  <button
                    v-if="isEditing"
                    @click="savePolicy"
                    class="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                    :disabled="saving"
                  >
                    {{ saving ? 'Saving...' : 'Save Policy' }}
                  </button>
                  <button
                    v-if="!isEditing"
                    @click="$emit('close')"
                    class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                  >
                    Close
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
import { ref, computed, watch } from 'vue'
import { 
  Dialog, 
  DialogPanel, 
  DialogTitle, 
  TransitionChild, 
  TransitionRoot 
} from '@headlessui/vue'
import { useToast } from 'vue-toastification'
import { policiesApi } from '@/api'
import type { Policy } from '@/types'

interface Props {
  show: boolean
  policy?: Policy | null
}

interface Emits {
  (event: 'close'): void
  (event: 'updated', policy: Policy): void
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()

const toast = useToast()

// State
const isEditing = ref(false)
const saving = ref(false)
const validationError = ref('')
const loading = ref(false)
const fullPolicy = ref<Policy | null>(null)

// Edit form
const editForm = ref({
  version: '',
  statementJson: ''
})

// Default policies that cannot be edited
const defaultPolicies = ['readwrite', 'readonly', 'writeonly']

// Computed
const isDefault = computed(() => {
  return props.policy ? defaultPolicies.includes(props.policy.name) : false
})

const displayPolicy = computed(() => {
  return fullPolicy.value || props.policy
})

// Watch for policy changes to fetch full details
watch(() => props.policy, async (newPolicy) => {
  if (newPolicy && props.show) {
    await fetchPolicyDetails(newPolicy.name)
  }
  isEditing.value = false
  validationError.value = ''
}, { immediate: true })

// Watch for show changes to fetch details when modal opens
watch(() => props.show, async (isVisible) => {
  if (isVisible && props.policy) {
    await fetchPolicyDetails(props.policy.name)
  }
}, { immediate: true })

// Methods
const fetchPolicyDetails = async (policyName: string) => {
  try {
    loading.value = true
    const policy = await policiesApi.get(policyName)
    fullPolicy.value = policy
    resetForm()
  } catch (error: any) {
    console.error('Error fetching policy details:', error)
    toast.error('Failed to fetch policy details')
  } finally {
    loading.value = false
  }
}

const resetForm = () => {
  const policyToUse = fullPolicy.value || props.policy
  if (policyToUse) {
    editForm.value = {
      version: policyToUse.version,
      statementJson: JSON.stringify(policyToUse.statement, null, 2)
    }
  }
}

const startEditing = () => {
  resetForm()
  isEditing.value = true
  validationError.value = ''
}

const cancelEditing = () => {
  isEditing.value = false
  validationError.value = ''
  resetForm()
}

const validateForm = () => {
  validationError.value = ''
  
  if (!editForm.value.version.trim()) {
    validationError.value = 'Version is required'
    return false
  }
  
  if (!editForm.value.statementJson.trim()) {
    validationError.value = 'Policy statements are required'
    return false
  }
  
  try {
    const parsedStatements = JSON.parse(editForm.value.statementJson)
    if (!Array.isArray(parsedStatements)) {
      validationError.value = 'Policy statements must be a JSON array'
      return false
    }
    if (parsedStatements.length === 0) {
      validationError.value = 'At least one policy statement is required'
      return false
    }
  } catch (error) {
    validationError.value = 'Invalid JSON format for policy statements'
    return false
  }
  
  return true
}

const savePolicy = async () => {
  if (!props.policy || !validateForm()) {
    return
  }
  
  try {
    saving.value = true
    
    const parsedStatements = JSON.parse(editForm.value.statementJson)
    
    const updates = {
      version: editForm.value.version,
      statement: parsedStatements
    }
    
    const response = await policiesApi.update(props.policy.name, updates)
    
    toast.success('Policy updated successfully')
    isEditing.value = false
    
    // Emit the updated policy
    emit('updated', response.policy)
    
  } catch (error: any) {
    console.error('Error updating policy:', error)
    if (error.response?.data?.error) {
      validationError.value = error.response.data.error
    } else {
      toast.error('Failed to update policy')
    }
  } finally {
    saving.value = false
  }
}

const handleClose = () => {
  if (isEditing.value) {
    const policyToUse = fullPolicy.value || props.policy
    const hasChanges = 
      editForm.value.version !== policyToUse?.version ||
      editForm.value.statementJson !== JSON.stringify(policyToUse?.statement, null, 2)
    
    if (hasChanges) {
      const confirmed = confirm('You have unsaved changes. Are you sure you want to close?')
      if (!confirmed) {
        return
      }
    }
  }
  
  isEditing.value = false
  validationError.value = ''
  fullPolicy.value = null
  emit('close')
}
</script>
