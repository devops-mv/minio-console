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
                Change Password
              </DialogTitle>
              <form @submit.prevent="handleSubmit" class="mt-4 space-y-4">
                <!-- New Password -->
                <div>
                  <label class="form-label">New Password</label>
                  <input
                    v-model="form.newPassword"
                    type="password"
                    class="form-input"
                    placeholder="Enter new password"
                    required
                    minlength="8"
                  />
                </div>

                <!-- Confirm Password -->
                <div>
                  <label class="form-label">Confirm Password</label>
                  <input
                    v-model="form.confirmPassword"
                    type="password"
                    class="form-input"
                    placeholder="Confirm new password"
                    required
                    minlength="8"
                  />
                </div>

                <!-- Password Requirements -->
                <div class="text-sm text-gray-600">
                  <p class="font-medium">Password requirements:</p>
                  <ul class="list-disc list-inside mt-1 space-y-1">
                    <li>At least 8 characters long</li>
                    <li>Passwords must match</li>
                  </ul>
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
                    :disabled="loading || !isValid"
                    class="btn btn-primary"
                  >
                    {{ loading ? 'Changing...' : 'Change Password' }}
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
import { reactive, computed, watch } from 'vue'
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

interface PasswordForm {
  newPassword: string
  confirmPassword: string
}

interface Emits {
  (event: 'close'): void
  (event: 'submit', form: PasswordForm): void
}

const props = withDefaults(defineProps<Props>(), {
  loading: false
})

const emit = defineEmits<Emits>()

const form = reactive<PasswordForm>({
  newPassword: '',
  confirmPassword: ''
})

const isValid = computed(() => {
  return form.newPassword.length >= 8 && 
         form.newPassword === form.confirmPassword
})

const handleSubmit = () => {
  if (isValid.value) {
    emit('submit', { ...form })
  }
}

// Reset form when modal is closed
watch(() => props.show, (newShow) => {
  if (!newShow) {
    form.newPassword = ''
    form.confirmPassword = ''
  }
})
</script>
