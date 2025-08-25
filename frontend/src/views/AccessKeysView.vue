<template>
  <div class="px-4 sm:px-0">
    <!-- Header -->
    <PageHeader
      title="Access Keys"
      description="Generate and manage access keys for API access."
      :show-action="true"
      action-text="Generate Key"
      :action-icon="PlusIcon"
      @action="showCreateModal = true"
    />

    <!-- Loading State -->
    <LoadingSpinner v-if="loading" />

    <!-- Access Keys List -->
    <DataTable 
      v-else-if="accessKeys.length > 0"
      :columns="tableColumns"
    >
      <template #body>
        <tr v-for="key in accessKeys" :key="key.accessKey">
          <td class="table-cell">
            <div class="flex items-center min-w-0">
              <KeyIcon class="h-5 w-5 text-purple-500 mr-2" />
              <span class="font-mono truncate min-w-0">{{ key.accessKey }}</span>
            </div>
          </td>
          <td class="table-cell">
            <div class="flex items-center min-w-0">
              <span class="truncate min-w-0">
                {{ key.name || '-' }}
              </span>
            </div>
          </td>
          <td class="table-cell">
            <div class="flex items-center min-w-0">
              <span class="truncate min-w-0">
                {{ key.description || '-' }}
              </span>
            </div>
          </td>
          <td class="table-cell">
            <StatusBadge v-if="key.status" :status="key.status" />
            <span v-else class="text-gray-500">-</span>
          </td>
          <td class="table-cell">
            {{ key.expiry ? formatDate(new Date(key.expiry), 'MMM d, YYYY HH:mm') : '-' }}
          </td>
          <td class="table-cell">
            <div class="flex space-x-2">
              <button
                @click="editAccessKey(key)"
                class="text-blue-600 hover:text-blue-500 p-1 rounded hover:bg-blue-50 dark:hover:bg-blue-900/20"
                title="Edit"
              >
                <PencilIcon class="h-4 w-4" />
              </button>
              <button
                v-if="key.status"
                @click="toggleStatus(key)"
                class="p-1 rounded"
                :class="key.status === 'enabled' 
                  ? 'text-red-600 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20' 
                  : 'text-green-600 hover:text-green-500 hover:bg-green-50 dark:hover:bg-green-900/20'"
                :title="key.status === 'enabled' ? 'Disable' : 'Enable'"
              >
                <PowerIcon v-if="key.status === 'enabled'" class="h-4 w-4" />
                <PowerIcon v-else class="h-4 w-4" />
              </button>
              <button
                @click="deleteAccessKey(key.accessKey)"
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
      :icon="KeyIcon"
      title="No access keys"
      description="Generate your first access key for API access."
      :show-action="true"
      action-text="Generate Key"
      :action-icon="PlusIcon"
      @action="showCreateModal = true"
    />

    <!-- Create Access Key Modal -->
    <CreateAccessKeyModal
      :show="showCreateModal"
      :loading="creating"
      @close="showCreateModal = false"
      @submit="createAccessKey"
    />

    <!-- Success Modal for Displaying Keys -->
    <AccessKeySuccessModal
      :show="showSuccessModal"
      :access-key="newAccessKey.accessKey"
      :secret-key="newAccessKey.secretKey"
      @close="closeSuccessModal"
    />

    <!-- Edit Access Key Modal -->
    <EditAccessKeyModal
      :show="showEditModal"
      :loading="updating"
      :access-key="editingAccessKey"
      @close="showEditModal = false; editingAccessKey = null"
      @submit="handleEditSubmit"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { PlusIcon, KeyIcon, PencilIcon, PowerIcon, TrashIcon } from '@heroicons/vue/24/outline'
import { accessKeysApi } from '@/api'
import { useToast } from 'vue-toastification'
import { showConfirmation } from '@/helpers/confirmation'
import type { AccessKey } from '@/types'

// Import components
import PageHeader from '@/components/PageHeader.vue'
import LoadingSpinner from '@/components/LoadingSpinner.vue'
import DataTable from '@/components/DataTable.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import EmptyState from '@/components/EmptyState.vue'
import CreateAccessKeyModal from '@/components/CreateAccessKeyModal.vue'
import AccessKeySuccessModal from '@/components/AccessKeySuccessModal.vue'
import EditAccessKeyModal from '@/components/EditAccessKeyModal.vue'
import { formatDate } from '@vueuse/core'

const toast = useToast()

const loading = ref(true)
const creating = ref(false)
const updating = ref(false)
const showCreateModal = ref(false)
const showSuccessModal = ref(false)
const showEditModal = ref(false)
const editingAccessKey = ref<AccessKey | null>(null)
const accessKeys = ref<AccessKey[]>([])

const tableColumns = [
  { key: 'accessKey', label: 'Access Key' },
  { key: 'name', label: 'Name' },
  { key: 'description', label: 'Description' },
  { key: 'status', label: 'Status', className: 'w-24' },
  { key: 'expiry', label: 'Expiry', className: 'w-48' },
  { key: 'actions', label: 'Actions', className: 'w-36' }
]

const newAccessKey = reactive({
  accessKey: '',
  secretKey: ''
})

const closeSuccessModal = () => {
  showSuccessModal.value = false
  newAccessKey.accessKey = ''
  newAccessKey.secretKey = ''
}

const loadAccessKeys = async () => {
  try {
    loading.value = true
    const response = await accessKeysApi.list()
    accessKeys.value = response.accessKeys
  } catch (error) {
    console.error('Error loading access keys:', error)
  } finally {
    loading.value = false
  }
}

const createAccessKey = async (form: { accessKey: string; secretKey: string; expiry: string; name: string; description: string; comments: string; restrictBeyondUserPolicy: boolean; currentUserPolicy?: string }) => {
  try {
    creating.value = true
    const response = await accessKeysApi.create(
      form.name || undefined,
      form.description || undefined,
      form.comments || undefined,
      form.expiry || undefined,
      form.restrictBeyondUserPolicy && form.currentUserPolicy ? form.currentUserPolicy : undefined
    )
    toast.success('Access key generated successfully')
    
    // Store the keys for the success dialog
    newAccessKey.accessKey = response.accessKey.accessKey || ''
    newAccessKey.secretKey = response.accessKey.secretKey || ''
    
    // Close create modal and show success modal
    showCreateModal.value = false
    showSuccessModal.value = true
    
    await loadAccessKeys()
  } catch (error) {
    console.error('Error creating access key:', error)
  } finally {
    creating.value = false
  }
}

const toggleStatus = async (key: AccessKey) => {
  const newStatus = key.status === 'enabled' ? 'disabled' : 'enabled'
  
  try {
    await accessKeysApi.updateStatus(key.accessKey, newStatus)
    toast.success(`Access key ${newStatus} successfully`)
    await loadAccessKeys()
  } catch (error) {
    console.error('Error updating access key status:', error)
  }
}

const editAccessKey = (key: AccessKey) => {
  editingAccessKey.value = key
  showEditModal.value = true
}

const handleEditSubmit = async (form: { accessKey: string; policy: string; expiry: string; name: string; description: string; enabled: boolean; restrictBeyondUserPolicy?: boolean; currentUserPolicy?: string }) => {
  try {
    updating.value = true
    const updates = {
      name: form.name,
      description: form.description,
      expiry: form.expiry || undefined,
      policy: form.policy || undefined,
      status: (form.enabled ? 'enabled' : 'disabled') as 'enabled' | 'disabled'
    }
    
    await accessKeysApi.update(form.accessKey, updates)
    toast.success('Access key updated successfully')
    showEditModal.value = false
    editingAccessKey.value = null
    await loadAccessKeys()
  } catch (error) {
    console.error('Error updating access key:', error)
    toast.error('Failed to update access key')
  } finally {
    updating.value = false
  }
}

const deleteAccessKey = async (accessKey: string) => {
  const confirmed = await showConfirmation({
    message: `Are you sure you want to delete access key "${accessKey}"? This action cannot be undone.`,
    title: 'Delete Access Key',
    confirmButtonText: 'Delete',
    cancelButtonText: 'Cancel'
  })

  if (!confirmed) {
    return
  }

  try {
    await accessKeysApi.delete(accessKey)
    toast.success('Access key deleted successfully')
    accessKeys.value = accessKeys.value.filter(key => key.accessKey !== accessKey)
  } catch (error) {
    console.error('Error deleting access key:', error)
  }
}

onMounted(() => {
  loadAccessKeys()
})
</script>
