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
                Assign Members to Group
              </DialogTitle>
              <div class="mt-4">
                <!-- Search -->
                <div class="mb-4">
                  <input
                    v-model="searchTerm"
                    type="text"
                    class="form-input"
                    placeholder="Search users..."
                  />
                </div>

                <!-- Users List -->
                <div class="max-h-96 overflow-y-auto border-theme rounded-lg">
                  <LoadingSpinner v-if="loadingUsers" />
                  <div v-else-if="filteredUsers.length > 0" class="divide-y divide-theme">
                    <div
                      v-for="user in filteredUsers"
                      :key="user.accessKey"
                      class="flex items-center p-4 hover-surface"
                    >
                      <input
                        v-model="selectedMembers"
                        :value="user.accessKey"
                        type="checkbox"
                        :id="`member-${user.accessKey}`"
                        class="form-checkbox"
                      />
                      <label :for="`member-${user.accessKey}`" class="ml-3 flex-1 cursor-pointer">
                        <div class="flex items-center justify-between">
                          <div>
                            <div class="font-medium text-primary">{{ user.accessKey }}</div>
                            <div class="text-sm text-tertiary">
                              Status: {{ user.status }}
                              <span v-if="user.groups && user.groups.length > 0" class="ml-2">
                                • Groups: {{ user.groups.join(', ') }}
                              </span>
                            </div>
                          </div>
                          <StatusBadge :status="user.status" />
                        </div>
                      </label>
                    </div>
                  </div>
                  <div v-else class="p-8 text-center text-tertiary">
                    {{ searchTerm ? 'No users found matching your search.' : 'No users available.' }}
                  </div>
                </div>

                <!-- Selected Count -->
                <div class="mt-4 text-sm text-secondary">
                  {{ selectedMembers.length }} users selected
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
                    :disabled="loading || selectedMembers.length === 0"
                    class="btn btn-primary"
                  >
                    {{ loading ? 'Assigning...' : 'Assign Members' }}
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
import { usersApi } from '@/api'
import type { UserInfo } from '@/types'
import LoadingSpinner from '@/components/LoadingSpinner.vue'
import StatusBadge from '@/components/StatusBadge.vue'

interface Props {
  show: boolean
  loading?: boolean
  currentMembers: string[]
}

interface Emits {
  (event: 'close'): void
  (event: 'submit', changes: { membersToAdd: string[]; membersToRemove: string[] }): void
}

const props = withDefaults(defineProps<Props>(), {
  loading: false,
  currentMembers: () => []
})

const emit = defineEmits<Emits>()

const loadingUsers = ref(false)
const searchTerm = ref('')
const availableUsers = ref<UserInfo[]>([])
const selectedMembers = ref<string[]>([])

const filteredUsers = computed(() => {
  if (!searchTerm.value) return availableUsers.value
  
  return availableUsers.value.filter(user =>
    user.accessKey.toLowerCase().includes(searchTerm.value.toLowerCase())
  )
})

const loadUsers = async () => {
  try {
    loadingUsers.value = true
    const response = await usersApi.list()
    availableUsers.value = response.users
    
    // Pre-select current members
    selectedMembers.value = [...props.currentMembers]
  } catch (error) {
    console.error('Error loading users:', error)
    availableUsers.value = []
  } finally {
    loadingUsers.value = false
  }
}

const handleSubmit = () => {
  const currentMembers = new Set(props.currentMembers)
  const selectedMembersSet = new Set(selectedMembers.value)
  
  const membersToAdd = selectedMembers.value.filter(member => !currentMembers.has(member))
  const membersToRemove = props.currentMembers.filter(member => !selectedMembersSet.has(member))
  
  emit('submit', { membersToAdd, membersToRemove })
}

// Load users when modal opens
watch(() => props.show, (newShow) => {
  if (newShow) {
    loadUsers()
  } else {
    searchTerm.value = ''
    selectedMembers.value = []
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
