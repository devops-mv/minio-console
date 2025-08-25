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
                Create New Policy
              </DialogTitle>
              <form @submit.prevent="handleSubmit" class="mt-4">
                <div class="mb-4">
                  <label class="form-label">Policy Name</label>
                  <input
                    v-model="form.name"
                    type="text"
                    required
                    pattern="^[a-zA-Z0-9\-_]+$"
                    class="form-input"
                    placeholder="my-custom-policy"
                  />
                </div>
                <div class="mb-4">
                  <label class="form-label">Policy JSON</label>
                  <textarea
                    v-model="form.policyJson"
                    rows="12"
                    class="form-input font-mono text-sm"
                    placeholder="Enter policy JSON..."
                  ></textarea>
                  <p class="mt-1 text-xs text-gray-500">
                    Enter a valid JSON policy document
                  </p>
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
                    :disabled="!form.name || !form.policyJson || loading"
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

interface PolicyForm {
  name: string
  policyJson: string
}

interface Emits {
  (event: 'close'): void
  (event: 'submit', form: PolicyForm): void
}

const props = withDefaults(defineProps<Props>(), {
  loading: false
})

const emit = defineEmits<Emits>()

const form = reactive<PolicyForm>({
  name: '',
  policyJson: `{
  "version": "2012-10-17",
  "statement": [
    {
      "effect": "Allow",
      "action": [
        "s3:GetObject",
        "s3:PutObject"
      ],
      "resource": [
        "arn:aws:s3:::my-bucket/*"
      ]
    }
  ]
}`
})

const handleSubmit = () => {
  if (!form.name || !form.policyJson) return
  emit('submit', { ...form })
}

// Reset form when modal is closed
watch(() => props.show, (newShow) => {
  if (!newShow) {
    form.name = ''
    form.policyJson = `{
  "version": "2012-10-17",
  "statement": [
    {
      "effect": "Allow",
      "action": [
        "s3:GetObject",
        "s3:PutObject"
      ],
      "resource": [
        "arn:aws:s3:::my-bucket/*"
      ]
    }
  ]
}`
  }
})
</script>
