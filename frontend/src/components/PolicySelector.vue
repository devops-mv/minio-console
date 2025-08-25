<template>
  <div class="space-y-4">
    <div class="flex items-center justify-between">
      <label class="form-label">Policies</label>
      <button
        type="button"
        @click="loadPolicies"
        :disabled="loadingPolicies"
        class="link-primary"
      >
        {{ loadingPolicies ? 'Loading...' : 'Refresh' }}
      </button>
    </div>

    <!-- Search -->
    <div>
      <input
        v-model="searchTerm"
        type="text"
        class="form-input"
        placeholder="Search policies..."
      />
    </div>

    <!-- Policies List -->
    <div class="max-h-60 overflow-y-auto border border-theme rounded-lg">
      <LoadingSpinner v-if="loadingPolicies" class="p-4" />
      <div v-else-if="filteredPolicies.length > 0" class="divide-y divide-theme">
        <div
          v-for="policy in filteredPolicies"
          :key="policy.name"
          class="selector-item"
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
      <div v-else class="p-6 text-center text-tertiary">
        {{ searchTerm ? 'No policies found matching your search.' : 'No policies available.' }}
      </div>
    </div>

    <!-- Selected Count -->
    <div class="text-sm text-secondary">
      {{ selectedPolicies.length }} policies selected
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { policiesApi } from '@/api'
import type { Policy } from '@/types'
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

const loadingPolicies = ref(false)
const searchTerm = ref('')
const availablePolicies = ref<Policy[]>([])

const selectedPolicies = computed({
  get: () => props.modelValue,
  set: (value: string[]) => emit('update:modelValue', value)
})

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
  } catch (error) {
    console.error('Error loading policies:', error)
    availablePolicies.value = []
  } finally {
    loadingPolicies.value = false
  }
}

onMounted(() => {
  loadPolicies()
})
</script>

<style scoped>
.form-checkbox {
  @apply h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded;
}
</style>
