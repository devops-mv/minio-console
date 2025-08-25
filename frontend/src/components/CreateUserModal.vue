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
                Create New User
              </DialogTitle>
              <form @submit.prevent="handleSubmit" class="mt-4">
                <div class="mb-4">
                  <label class="form-label">Access Key (Optional)</label>
                  <input
                    v-model="form.accessKey"
                    type="text"
                    pattern="^[a-zA-Z0-9]+$"
                    class="form-input"
                    placeholder="Leave empty for auto-generation"
                  />
                  <p class="mt-1 text-xs text-tertiary">
                    If empty, an access key will be generated automatically
                  </p>
                </div>
                
                <!-- Policy Selector -->
                <div class="mb-6">
                  <PolicySelector v-model="form.selectedPolicies" />
                </div>
                
                <!-- Group Selector -->
                <div class="mb-6">
                  <GroupSelector v-model="form.selectedGroups" />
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
                    :disabled="loading"
                    class="btn btn-primary"
                  >
                    {{ loading ? 'Creating...' : 'Create' }}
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
import { reactive, watch } from 'vue'
import { 
  Dialog, 
  DialogPanel, 
  DialogTitle, 
  TransitionChild, 
  TransitionRoot 
} from '@headlessui/vue'
import PolicySelector from '@/components/PolicySelector.vue'
import GroupSelector from '@/components/GroupSelector.vue'

interface Props {
  show: boolean
  loading?: boolean
}

interface UserForm {
  accessKey: string
  selectedPolicies: string[]
  selectedGroups: string[]
}

interface Emits {
  (event: 'close'): void
  (event: 'submit', form: { accessKey?: string; policies?: string[]; groups?: string[] }): void
}

const props = withDefaults(defineProps<Props>(), {
  loading: false
})

const emit = defineEmits<Emits>()

const form = reactive<UserForm>({
  accessKey: '',
  selectedPolicies: [],
  selectedGroups: []
})

const handleSubmit = () => {
  emit('submit', {
    accessKey: form.accessKey || undefined,
    policies: form.selectedPolicies.length > 0 ? form.selectedPolicies : undefined,
    groups: form.selectedGroups.length > 0 ? form.selectedGroups : undefined
  })
}

// Reset form when modal is closed
watch(() => props.show, (newShow) => {
  if (!newShow) {
    form.accessKey = ''
    form.selectedPolicies = []
    form.selectedGroups = []
  }
})
</script>
