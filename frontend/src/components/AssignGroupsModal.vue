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
                Assign Groups
              </DialogTitle>
              <div class="mt-4">
                <!-- Search -->
                <div class="mb-4">
                  <input
                    v-model="searchTerm"
                    type="text"
                    class="form-input"
                    placeholder="Search groups..."
                  />
                </div>

                <!-- Groups List -->
                <div class="max-h-96 overflow-y-auto border-theme rounded-lg">
                  <LoadingSpinner v-if="loadingGroups" />
                  <div v-else-if="filteredGroups.length > 0" class="divide-y divide-theme">
                    <div
                      v-for="groupName in filteredGroups"
                      :key="groupName"
                      class="flex items-center p-4 hover-surface"
                    >
                      <input
                        v-model="selectedGroups"
                        :value="groupName"
                        type="checkbox"
                        :id="`group-${groupName}`"
                        class="form-checkbox"
                      />
                      <label :for="`group-${groupName}`" class="ml-3 flex-1 cursor-pointer">
                        <div class="flex items-center justify-between">
                          <div>
                            <div class="font-medium text-primary">{{ groupName }}</div>
                            <div class="text-sm text-tertiary">
                              Group
                            </div>
                          </div>
                          <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                            Group
                          </span>
                        </div>
                      </label>
                    </div>
                  </div>
                  <div v-else class="p-8 text-center text-tertiary">
                    {{ searchTerm ? 'No groups found matching your search.' : 'No groups available.' }}
                  </div>
                </div>

                <!-- Selected Count -->
                <div class="mt-4 text-sm text-secondary">
                  {{ selectedGroups.length }} groups selected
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
                    :disabled="loading || selectedGroups.length === 0"
                    class="btn btn-primary"
                  >
                    {{ loading ? 'Assigning...' : 'Assign Groups' }}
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
import { groupsApi } from '@/api'
import LoadingSpinner from '@/components/LoadingSpinner.vue'

interface Props {
  show: boolean
  loading?: boolean
  currentGroups: string[]
}

interface Emits {
  (event: 'close'): void
  (event: 'submit', changes: { groupsToAdd: string[]; groupsToRemove: string[] }): void
}

const props = withDefaults(defineProps<Props>(), {
  loading: false,
  currentGroups: () => []
})

const emit = defineEmits<Emits>()

const loadingGroups = ref(false)
const searchTerm = ref('')
const availableGroups = ref<string[]>([])
const selectedGroups = ref<string[]>([])

const filteredGroups = computed(() => {
  if (!searchTerm.value) return availableGroups.value
  
  return availableGroups.value.filter(groupName =>
    groupName.toLowerCase().includes(searchTerm.value.toLowerCase())
  )
})

const loadGroups = async () => {
  try {
    loadingGroups.value = true
    const response = await groupsApi.list()
    availableGroups.value = response.groups
    
    // Pre-select current groups
    selectedGroups.value = [...props.currentGroups]
  } catch (error) {
    console.error('Error loading groups:', error)
    availableGroups.value = []
  } finally {
    loadingGroups.value = false
  }
}

const handleSubmit = () => {
  const currentGroups = new Set(props.currentGroups)
  const selectedGroupsSet = new Set(selectedGroups.value)
  
  const groupsToAdd = selectedGroups.value.filter(group => !currentGroups.has(group))
  const groupsToRemove = props.currentGroups.filter(group => !selectedGroupsSet.has(group))
  
  emit('submit', { groupsToAdd, groupsToRemove })
}

// Load groups when modal opens
watch(() => props.show, (newShow) => {
  if (newShow) {
    loadGroups()
  } else {
    searchTerm.value = ''
    selectedGroups.value = []
  }
})

onMounted(() => {
  if (props.show) {
    loadGroups()
  }
})
</script>

<style scoped>
.form-checkbox {
  @apply h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded;
}
</style>
