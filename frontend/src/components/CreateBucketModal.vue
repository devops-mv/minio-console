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
            <DialogPanel class="w-full max-w-md transform overflow-hidden rounded-2xl modal-panel">
              <DialogTitle as="h3" class="modal-header">
                Create New Bucket
              </DialogTitle>
              <form @submit.prevent="handleSubmit" class="mt-4">
                <div class="mb-4">
                  <label class="form-label">Bucket Name</label>
                  <input
                    v-model="form.name"
                    type="text"
                    required
                    pattern="^[a-z0-9][a-z0-9.-]*[a-z0-9]$"
                    minlength="3"
                    maxlength="63"
                    class="form-input"
                    placeholder="my-bucket"
                  />
                  <p class="mt-1 text-xs text-tertiary">
                    Bucket names must be 3-63 characters, lowercase, and contain only letters, numbers, dots, and hyphens.
                  </p>
                </div>
                <div class="mb-4">
                  <label class="form-label">Region (Optional)</label>
                  <input
                    v-model="form.region"
                    type="text"
                    class="form-input"
                    placeholder="us-east-1"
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
                    :disabled="!form.name || loading"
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

interface Props {
  show: boolean
  loading?: boolean
}

interface BucketForm {
  name: string
  region: string
}

interface Emits {
  (event: 'close'): void
  (event: 'submit', form: BucketForm): void
}

const props = withDefaults(defineProps<Props>(), {
  loading: false
})

const emit = defineEmits<Emits>()

const form = reactive<BucketForm>({
  name: '',
  region: ''
})

const handleSubmit = () => {
  if (!form.name) return
  emit('submit', { ...form })
}

// Reset form when modal is closed
watch(() => props.show, (newShow) => {
  if (!newShow) {
    form.name = ''
    form.region = ''
  }
})
</script>
