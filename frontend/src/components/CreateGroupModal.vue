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
                Create New Group
              </DialogTitle>
              <form @submit.prevent="handleSubmit" class="mt-4">
                <div class="mb-4">
                  <label class="form-label">Group Name</label>
                  <input
                    v-model="form.name"
                    type="text"
                    required
                    pattern="^[a-zA-Z0-9\-_]+$"
                    class="form-input"
                    placeholder="developers"
                  />
                </div>
                
                <!-- Users Checklist -->
                <div class="mb-6">
                  <label class="form-label">Select Users to Add to Group</label>
                  <div class="max-h-64 overflow-y-auto border border-gray-200 rounded-lg p-4 space-y-2">
                    <LoadingSpinner v-if="loadingUsers" />
                    <div v-else-if="availableUsers.length > 0" class="space-y-2">
                      <div
                        v-for="user in availableUsers"
                        :key="user.accessKey"
                        class="flex items-center"
                      >
                        <input
                          v-model="selectedUsers"
                          :value="user.accessKey"
                          type="checkbox"
                          :id="`user-${user.accessKey}`"
                          class="form-checkbox"
                        />
                        <label :for="`user-${user.accessKey}`" class="ml-3 text-sm font-medium text-gray-700">
                          {{ user.accessKey }}
                          <span class="text-gray-500 ml-2">({{ user.status }})</span>
                        </label>
                      </div>
                    </div>
                    <div v-else class="text-sm text-gray-500 text-center py-4">
                      No users available
                    </div>
                  </div>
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
import { reactive, ref, watch, onMounted } from 'vue'
import { 
  Dialog, 
  DialogPanel, 
  DialogTitle, 
  TransitionChild, 
  TransitionRoot 
} from '@headlessui/vue'
import { usersApi } from '@/api'
import type { UserInfo } from '@/types'
import LoadingSpinner from '@/components/LoadingSpinner.vue'

interface Props {
  show: boolean
  loading?: boolean
}

interface GroupForm {
  name: string
}

interface Emits {
  (event: 'close'): void
  (event: 'submit', form: { name: string; members: string[] }): void
}

const props = withDefaults(defineProps<Props>(), {
  loading: false
})

const emit = defineEmits<Emits>()

const form = reactive<GroupForm>({
  name: ''
})

const loadingUsers = ref(false)
const availableUsers = ref<UserInfo[]>([])
const selectedUsers = ref<string[]>([])

const loadUsers = async () => {
  try {
    loadingUsers.value = true
    const response = await usersApi.list()
    availableUsers.value = response.users
  } catch (error) {
    console.error('Error loading users:', error)
    availableUsers.value = []
  } finally {
    loadingUsers.value = false
  }
}

const handleSubmit = () => {
  if (!form.name) return
  
  emit('submit', {
    name: form.name,
    members: selectedUsers.value
  })
}

// Load users when modal opens and reset form when closed
watch(() => props.show, (newShow) => {
  if (newShow) {
    loadUsers()
  } else {
    form.name = ''
    selectedUsers.value = []
  }
})

onMounted(() => {
  if (props.show) {
    loadUsers()
  }
})
</script>

<style scoped>
.form-checkbox {
  @apply h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded;
}
</style>
