<template>
  <div class="px-4 sm:px-0">
    <!-- Header -->
    <PageHeader
      title="Policies"
      description="Create and manage JSON-based access policies."
      :show-action="true"
      action-text="Create Policy"
      :action-icon="PlusIcon"
      @action="showCreateModal = true"
    />

    <!-- Loading State -->
    <LoadingSpinner v-if="loading" />

    <!-- Policies List -->
    <DataTable 
      v-else-if="policies.length > 0"
      :columns="tableColumns"
    >
      <template #body>
        <tr v-for="policy in policies" :key="policy.name" @click="navigateToPolicyDetail(policy.name)" class="cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700">
          <td class="table-cell">
            <div class="flex items-center">
              <ShieldCheckIcon class="h-5 w-5 text-red-500 mr-2" />
              <span class="font-medium">{{ policy.name }}</span>
            </div>
          </td>
          <td class="table-cell">{{ policy.version }}</td>
          <td class="table-cell">{{ policy.statement.length }}</td>
          <td class="table-cell">
            <StatusBadge
              :status="isDefaultPolicy(policy.name) ? 'default' : 'custom'"
              :text="isDefaultPolicy(policy.name) ? 'Default' : 'Custom'"
            />
          </td>
          <td class="table-cell">
            <div class="flex space-x-2">
              <button
                @click="viewPolicy(policy)"
                class="text-blue-600 hover:text-blue-500 p-1 rounded hover:bg-blue-50 dark:hover:bg-blue-900/20"
                title="View"
              >
                <EyeIcon class="h-4 w-4" />
              </button>
              <button
                v-if="!isDefaultPolicy(policy.name)"
                @click="deletePolicy(policy.name)"
                class="text-red-600 hover:text-red-500 p-1 rounded hover:bg-red-50 dark:hover:bg-red-900/20"
                title="Delete"
              >
                <TrashIcon class="h-4 w-4" />
              </button>
            </div>
          </td>
        </tr>
      </template>
    </DataTable>

    <!-- Empty State -->
    <EmptyState
      v-else
      :icon="ShieldCheckIcon"
      title="No policies"
      description="Create your first custom policy."
      :show-action="true"
      action-text="Create Policy"
      :action-icon="PlusIcon"
      @action="showCreateModal = true"
    />

    <!-- Create Policy Modal -->
    <CreatePolicyModal
      :show="showCreateModal"
      :loading="creating"
      @close="showCreateModal = false"
      @submit="createPolicy"
    />

    <!-- Policy Detail Modal -->
    <PolicyDetailModal
      :show="!!selectedPolicy"
      :policy="selectedPolicy"
      @close="selectedPolicy = null"
      @updated="handlePolicyUpdated"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { PlusIcon, ShieldCheckIcon, EyeIcon, TrashIcon } from '@heroicons/vue/24/outline'
import { policiesApi } from '@/api'
import { useToast } from 'vue-toastification'
import { showConfirmation } from '@/helpers/confirmation'
import type { Policy } from '@/types'

// Import components
import PageHeader from '@/components/PageHeader.vue'
import LoadingSpinner from '@/components/LoadingSpinner.vue'
import DataTable from '@/components/DataTable.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import EmptyState from '@/components/EmptyState.vue'
import CreatePolicyModal from '@/components/CreatePolicyModal.vue'
import PolicyDetailModal from '@/components/PolicyDetailModal.vue'

const toast = useToast()
const router = useRouter()

const loading = ref(true)
const creating = ref(false)
const showCreateModal = ref(false)
const selectedPolicy = ref<Policy | null>(null)
const policies = ref<Policy[]>([])

const tableColumns = [
  { key: 'name', label: 'Name' },
  { key: 'version', label: 'Version' },
  { key: 'statements', label: 'Statements' },
  { key: 'type', label: 'Type' },
  { key: 'actions', label: 'Actions' }
]

const defaultPolicies = ['readwrite', 'readonly', 'writeonly']

const isDefaultPolicy = (policyName: string) => {
  return defaultPolicies.includes(policyName)
}

const loadPolicies = async () => {
  try {
    loading.value = true
    const response = await policiesApi.list()
    policies.value = response.policies
  } catch (error) {
    console.error('Error loading policies:', error)
  } finally {
    loading.value = false
  }
}

const createPolicy = async (form: { name: string; policyJson: string }) => {
  if (!form.name || !form.policyJson) return

  try {
    creating.value = true
    const policyData = JSON.parse(form.policyJson)
    
    const policy: Policy = {
      name: form.name,
      version: policyData.version || '2012-10-17',
      statement: policyData.statement
    }

    await policiesApi.create(policy)
    toast.success('Policy created successfully')
    showCreateModal.value = false
    await loadPolicies()
  } catch (error) {
    if (error instanceof SyntaxError) {
      toast.error('Invalid JSON format')
    } else {
      console.error('Error creating policy:', error)
    }
  } finally {
    creating.value = false
  }
}

const navigateToPolicyDetail = (policyName: string) => {
  router.push({ name: 'PolicyDetail', params: { policyName } })
}

const viewPolicy = (policy: Policy) => {
  selectedPolicy.value = policy
}

const deletePolicy = async (policyName: string) => {
  const confirmed = await showConfirmation({
    message: `Are you sure you want to delete policy "${policyName}"? This action cannot be undone.`,
    title: 'Delete Policy',
    confirmButtonText: 'Delete',
    cancelButtonText: 'Cancel'
  })

  if (!confirmed) {
    return
  }

  try {
    await policiesApi.delete(policyName)
    toast.success('Policy deleted successfully')
    await loadPolicies()
  } catch (error) {
    console.error('Error deleting policy:', error)
  }
}

const handlePolicyUpdated = async (updatedPolicy: Policy) => {
  // Update the policy in the list
  const index = policies.value.findIndex(p => p.name === updatedPolicy.name)
  if (index !== -1) {
    policies.value[index] = updatedPolicy
  }
  
  // Update the selected policy if it's the same one
  if (selectedPolicy.value?.name === updatedPolicy.name) {
    selectedPolicy.value = updatedPolicy
  }
}



onMounted(() => {
  loadPolicies()
})
</script>
