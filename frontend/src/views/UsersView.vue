<template>
  <div class="px-4 sm:px-0">
    <!-- Header -->
    <PageHeader
      title="Users"
      description="Manage user accounts and their permissions."
      :show-action="true"
      action-text="Create User"
      :action-icon="PlusIcon"
      @action="showCreateModal = true"
    />

    <!-- Loading State -->
    <LoadingSpinner v-if="loading" />

    <!-- Users List -->
    <DataTable 
      v-else-if="users.length > 0"
      :columns="tableColumns"
    >
      <template #body>
        <tr v-for="user in users" :key="user.accessKey" @click="navigateToUserDetail(user.accessKey)" class="cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700">
          <td class="table-cell">
            <div class="flex items-center">
              <UsersIcon class="h-5 w-5 text-orange-500 mr-2" />
              <span class="font-medium">{{ user.accessKey }}</span>
            </div>
          </td>
          <td class="table-cell">
            <StatusBadge :status="user.status" />
          </td>
          <td class="table-cell">
            <div class="flex space-x-2">
              <button
                @click.stop="toggleStatus(user)"
                class="p-1 rounded"
                :class="user.status === 'enabled' 
                  ? 'text-red-600 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20' 
                  : 'text-green-600 hover:text-green-500 hover:bg-green-50 dark:hover:bg-green-900/20'"
                :title="user.status === 'enabled' ? 'Disable' : 'Enable'"
              >
                <PowerIcon class="h-4 w-4" />
              </button>
              <button
                @click.stop="deleteUser(user.accessKey)"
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
      :icon="UsersIcon"
      title="No users"
      description="Create your first user account."
      :show-action="true"
      action-text="Create User"
      :action-icon="PlusIcon"
      @action="showCreateModal = true"
    />

    <!-- Create User Modal -->
    <CreateUserModal
      :show="showCreateModal"
      :loading="creating"
      @close="showCreateModal = false"
      @submit="createUser"
    />

    <!-- User Success Modal -->
    <UserSuccessModal
      :show="showUserSuccessModal"
      :user="createdUser"
      @close="handleUserSuccessClose"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { PlusIcon, UsersIcon, PowerIcon, TrashIcon } from '@heroicons/vue/24/outline'
import { usersApi } from '@/api'
import { useToast } from 'vue-toastification'
import { showConfirmation } from '@/helpers/confirmation'
import type { UserInfo } from '@/types'

// Import components
import PageHeader from '@/components/PageHeader.vue'
import LoadingSpinner from '@/components/LoadingSpinner.vue'
import DataTable from '@/components/DataTable.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import EmptyState from '@/components/EmptyState.vue'
import CreateUserModal from '@/components/CreateUserModal.vue'
import UserSuccessModal from '@/components/UserSuccessModal.vue'

const toast = useToast()
const router = useRouter()

const loading = ref(true)
const creating = ref(false)
const showCreateModal = ref(false)
const showUserSuccessModal = ref(false)
const users = ref<UserInfo[]>([])
const createdUser = ref<UserInfo & { secretKey?: string }>({} as UserInfo & { secretKey?: string })

const tableColumns = [
  { key: 'accessKey', label: 'Access Key' },
  { key: 'status', label: 'Status' },
  { key: 'actions', label: 'Actions' }
]

const loadUsers = async () => {
  try {
    loading.value = true
    const response = await usersApi.list()
    users.value = response.users
  } catch (error) {
    console.error('Error loading users:', error)
  } finally {
    loading.value = false
  }
}

const navigateToUserDetail = (accessKey: string) => {
  router.push({ name: 'UserDetail', params: { accessKey } })
}

const createUser = async (form: { accessKey?: string; policies?: string[]; groups?: string[] }) => {
  try {
    creating.value = true
    const response = await usersApi.create(
      form.accessKey,
      form.policies,
      form.groups
    )
    
    // Store the created user with secretKey for the success modal
    createdUser.value = response.user
    
    // Close create modal and show success modal
    showCreateModal.value = false
    showUserSuccessModal.value = true
    
    // Reload users list
    await loadUsers()
  } catch (error) {
    console.error('Error creating user:', error)
  } finally {
    creating.value = false
  }
}

const toggleStatus = async (user: UserInfo) => {
  const newStatus = user.status === 'enabled' ? 'disabled' : 'enabled'
  
  try {
    await usersApi.updateStatus(user.accessKey, newStatus)
    toast.success(`User ${newStatus} successfully`)
    await loadUsers()
  } catch (error) {
    console.error('Error updating user status:', error)
  }
}

const deleteUser = async (accessKey: string) => {
  const confirmed = await showConfirmation({
    message: `Are you sure you want to delete user "${accessKey}"? This action cannot be undone.`,
    title: 'Delete User',
    confirmButtonText: 'Delete',
    cancelButtonText: 'Cancel'
  })

  if (!confirmed) {
    return
  }

  try {
    await usersApi.delete(accessKey)
    toast.success('User deleted successfully')
    await loadUsers()
  } catch (error) {
    console.error('Error deleting user:', error)
  }
}

const handleUserSuccessClose = () => {
  showUserSuccessModal.value = false
  // Clear the created user data for security
  createdUser.value = {} as UserInfo & { secretKey?: string }
}



onMounted(() => {
  loadUsers()
})
</script>
