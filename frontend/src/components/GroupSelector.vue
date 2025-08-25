<template>
  <div class="space-y-4">
    <div class="flex items-center justify-between">
      <label class="form-label">Groups</label>
      <button
        type="button"
        @click="loadGroups"
        :disabled="loadingGroups"
        class="link-primary"
      >
        {{ loadingGroups ? 'Loading...' : 'Refresh' }}
      </button>
    </div>

    <!-- Search -->
    <div>
      <input
        v-model="searchTerm"
        type="text"
        class="form-input"
        placeholder="Search groups..."
      />
    </div>

    <!-- Groups List -->
    <div class="max-h-60 overflow-y-auto border border-theme rounded-lg">
      <LoadingSpinner v-if="loadingGroups" class="p-4" />
      <div v-else-if="filteredGroups.length > 0" class="divide-y divide-theme">
        <div
          v-for="groupName in filteredGroups"
          :key="groupName"
          class="selector-item"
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
      <div v-else class="p-6 text-center text-tertiary">
        {{ searchTerm ? 'No groups found matching your search.' : 'No groups available.' }}
      </div>
    </div>

    <!-- Selected Count -->
    <div class="text-sm text-secondary">
      {{ selectedGroups.length }} groups selected
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { groupsApi } from '@/api'
import LoadingSpinner from '@/components/LoadingSpinner.vue'

interface Props {
  modelValue: string[]
  disabled?: boolean
}

interface Emits {
  (event: 'update:modelValue', value: string[]): void
}

const props = withDefaults(defineProps<Props>(), {
  disabled: false
})

const emit = defineEmits<Emits>()

const loadingGroups = ref(false)
const searchTerm = ref('')
const availableGroups = ref<string[]>([])

const selectedGroups = computed({
  get: () => props.modelValue,
  set: (value: string[]) => emit('update:modelValue', value)
})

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
  } catch (error) {
    console.error('Error loading groups:', error)
    availableGroups.value = []
  } finally {
    loadingGroups.value = false
  }
}

onMounted(() => {
  loadGroups()
})
</script>

<style scoped>
.form-checkbox {
  @apply h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded;
}
</style>
