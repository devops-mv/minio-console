<template>
  <div class="px-4 sm:px-0">
    <!-- Loading State -->
    <LoadingSpinner v-if="loading" />

    <!-- User Details -->
    <div v-else-if="user" class="space-y-6">
      <!-- Header -->
      <div class="bg-surface shadow rounded-lg p-6">
        <div class="flex items-center justify-between">
          <div class="flex items-center space-x-4">
            <UserIcon class="h-12 w-12 text-muted" />
            <div>
              <h1 class="heading-xl">{{ user.accessKey }}</h1>
              <div class="flex items-center space-x-4 mt-2">
                <div class="flex items-center space-x-2">
                  <span class="status-container">Status:</span>
                  <button
                    @click="toggleUserStatus"
                    :disabled="updating"
                    class="flex items-center space-x-1"
                  >
                    <input
                      :checked="user.status === 'enabled'"
                      type="checkbox"
                      class="form-checkbox"
                      :disabled="updating"
                    />
                    <span class="text-sm">{{ user.status === 'enabled' ? 'Enabled' : 'Disabled' }}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
          <div class="flex space-x-3">
            <button
              @click="showChangePasswordModal = true"
              class="btn btn-secondary"
            >
              Change Password
            </button>
            <button
              @click="deleteUserConfirm"
              class="btn btn-danger"
            >
              Delete
            </button>
          </div>
        </div>
      </div>

      <!-- Tabs -->
      <div class="bg-surface shadow rounded-lg">
        <div class="border-b border-theme-light">
          <nav class="-mb-px flex space-x-8 px-6" aria-label="Tabs">
            <button
              v-for="tab in tabs"
              :key="tab.id"
              @click="activeTab = tab.id"
              :class="[
                activeTab === tab.id
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 hover:border-gray-300 dark:hover:border-gray-600',
                'whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm'
              ]"
            >
              {{ tab.name }}
            </button>
          </nav>
        </div>

        <!-- Tab Content -->
        <div class="p-6">
          <!-- Groups Tab -->
          <div v-if="activeTab === 'groups'" class="space-y-4">
            <div class="flex items-center justify-between">
              <h3 class="heading-lg">Groups</h3>
              <button
                @click="showAssignGroupsModal = true"
                class="btn btn-primary"
              >
                Add to Groups
              </button>
            </div>
            
            <div v-if="user.groups && user.groups.length > 0" class="space-y-2">
              <div
                v-for="groupName in user.groups"
                :key="groupName"
                class="flex items-center justify-between p-3 border border-gray-200 dark:border-gray-600 rounded-lg"
              >
                <div class="flex items-center">
                  <UserGroupIcon class="h-5 w-5 text-gray-400 mr-3" />
                  <span class="font-medium text-primary">{{ groupName }}</span>
                </div>
                <button
                  @click="removeFromGroup(groupName)"
                  class="text-red-600 hover:text-red-500 p-1 rounded hover:bg-red-50 dark:hover:bg-red-900/20"
                  title="Remove"
                >
                  <XMarkIcon class="h-4 w-4" />
                </button>
              </div>
            </div>
            
            <EmptyState
              v-else
              :icon="UserGroupIcon"
              title="No groups"
              description="This user is not assigned to any groups."
              :show-action="false"
            />
          </div>

          <!-- Service Accounts Tab -->
          <div v-else-if="activeTab === 'service-accounts'" class="space-y-4">
            <div class="flex items-center justify-between">
              <h3 class="heading-lg">Service Accounts</h3>
              <button
                @click="showCreateAccessKeyModal = true"
                class="btn btn-primary"
              >
                Create Access Key
              </button>
            </div>
            
            <LoadingSpinner v-if="loadingServiceAccounts" />
            
            <DataTable 
              v-else-if="serviceAccounts.length > 0"
              :columns="serviceAccountColumns"
            >
              <template #body>
                <tr v-for="account in serviceAccounts" :key="account.accessKey">
                  <td class="table-cell">
                    <span class="font-mono text-sm">{{ account.accessKey }}</span>
                  </td>
                  <td class="table-cell">{{ account.expiry ? new Date(account.expiry).toLocaleDateString() : '-' }}</td>
                  <td class="table-cell">
                    <StatusBadge :status="account.status" />
                  </td>
                  <td class="table-cell">{{ account.name || '-' }}</td>
                  <td class="table-cell">{{ account.description || '-' }}</td>
                  <td class="table-cell">
                    <div class="flex space-x-2">
                      <button
                        @click="editServiceAccount(account)"
                        class="text-blue-600 hover:text-blue-500 p-1 rounded hover:bg-blue-50 dark:hover:bg-blue-900/20"
                        title="Edit"
                      >
                        <PencilIcon class="h-4 w-4" />
                      </button>
                      <button
                        @click="deleteServiceAccount(account.accessKey)"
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
            
            <EmptyState
              v-else
              :icon="KeyIcon"
              title="No service accounts"
              description="No service accounts found for this user."
              :show-action="false"
            />
          </div>

          <!-- Policies Tab -->
          <div v-else-if="activeTab === 'policies'" class="space-y-4">
            <div class="flex items-center justify-between">
              <h3 class="heading-lg">Policies</h3>
              <button
                @click="showAssignPoliciesModal = true"
                class="btn btn-primary"
              >
                Assign Policies
              </button>
            </div>
            
            <div v-if="user.policies && user.policies.length > 0" class="space-y-2">
              <div
                v-for="policyName in user.policies"
                :key="policyName"
                @click="navigateToPolicy(policyName)"
                class="flex items-center justify-between p-3 interactive-item"
              >
                <div class="flex items-center">
                  <ShieldCheckIcon class="h-5 w-5 text-gray-400 mr-3" />
                  <span class="font-medium text-primary">{{ policyName }}</span>
                </div>
                <div class="flex items-center space-x-2">
                  <button
                    @click.stop="removePolicyFromUser(policyName)"
                    class="text-red-600 hover:text-red-500 p-1 rounded hover:bg-red-50 dark:hover:bg-red-900/20"
                    title="Remove"
                  >
                    <XMarkIcon class="h-4 w-4" />
                  </button>
                  <ChevronRightIcon class="h-5 w-5 text-gray-400" />
                </div>
              </div>
            </div>
            
            <EmptyState
              v-else
              :icon="ShieldCheckIcon"
              title="No policies"
              description="This user has no policies assigned."
              :show-action="false"
            />
          </div>
        </div>
      </div>
    </div>

    <!-- Error State -->
    <EmptyState
      v-else
      :icon="UserIcon"
      title="User not found"
      description="The requested user could not be found."
      :show-action="false"
    />

    <!-- Change Password Modal -->
    <ChangePasswordModal
      :show="showChangePasswordModal"
      :loading="changingPassword"
      @close="showChangePasswordModal = false"
      @submit="changePassword"
    />

    <!-- Create Access Key Modal -->
    <CreateAccessKeyModal
      :show="showCreateAccessKeyModal"
      :loading="creatingAccessKey"
      @close="showCreateAccessKeyModal = false"
      @submit="createAccessKey"
    />

    <!-- Edit Access Key Modal -->
    <EditAccessKeyModal
      :show="showEditAccessKeyModal"
      :loading="editingAccessKey"
      :access-key="selectedAccessKey"
      @close="showEditAccessKeyModal = false"
      @submit="updateAccessKey"
    />

    <!-- Assign Policies Modal -->
    <AssignPoliciesModal
      :show="showAssignPoliciesModal"
      :loading="assigningPolicies"
      :current-policies="user?.policies || []"
      @close="showAssignPoliciesModal = false"
      @submit="assignPolicies"
    />

    <!-- Assign Groups Modal -->
    <AssignGroupsModal
      :show="showAssignGroupsModal"
      :loading="assigningGroups"
      :current-groups="user?.groups || []"
      @close="showAssignGroupsModal = false"
      @submit="assignGroups"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, watch, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { 
  UserIcon, 
  UserGroupIcon,
  KeyIcon,
  ShieldCheckIcon,
  ChevronRightIcon,
  XMarkIcon,
  PencilIcon,
  TrashIcon
} from '@heroicons/vue/24/outline'
import { usersApi, accessKeysApi } from '@/api'
import { useToast } from 'vue-toastification'
import { showConfirmation } from '@/helpers/confirmation'
import type { UserInfo, AccessKey } from '@/types'

// Import components
import LoadingSpinner from '@/components/LoadingSpinner.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import EmptyState from '@/components/EmptyState.vue'
import DataTable from '@/components/DataTable.vue'
import ChangePasswordModal from '@/components/ChangePasswordModal.vue'
import CreateAccessKeyModal from '@/components/CreateAccessKeyModal.vue'
import EditAccessKeyModal from '@/components/EditAccessKeyModal.vue'
import AssignPoliciesModal from '@/components/AssignPoliciesModal.vue'
import AssignGroupsModal from '@/components/AssignGroupsModal.vue'

interface Props {
  accessKey: string
}

const props = defineProps<Props>()
const router = useRouter()
const toast = useToast()

const loading = ref(true)
const updating = ref(false)
const loadingServiceAccounts = ref(false)
const changingPassword = ref(false)
const creatingAccessKey = ref(false)
const editingAccessKey = ref(false)
const assigningPolicies = ref(false)
const assigningGroups = ref(false)

const user = ref<UserInfo | null>(null)
const serviceAccounts = ref<AccessKey[]>([])
const selectedAccessKey = ref<AccessKey | null>(null)

const activeTab = ref('groups')
const showChangePasswordModal = ref(false)
const showAssignGroupsModal = ref(false)
const showAssignPoliciesModal = ref(false)
const showCreateAccessKeyModal = ref(false)
const showEditAccessKeyModal = ref(false)

const tabs = [
  { id: 'groups', name: 'Groups' },
  { id: 'service-accounts', name: 'Service Accounts' },
  { id: 'policies', name: 'Policies' }
]

const serviceAccountColumns = [
  { key: 'accessKey', label: 'Access Key' },
  { key: 'expiry', label: 'Expiry' },
  { key: 'status', label: 'Status' },
  { key: 'name', label: 'Name' },
  { key: 'description', label: 'Description' },
  { key: 'actions', label: 'Actions' }
]

const loadUser = async () => {
  try {
    loading.value = true
    const response = await usersApi.get(props.accessKey)
    user.value = response
  } catch (error) {
    console.error('Error loading user:', error)
    user.value = null
  } finally {
    loading.value = false
  }
}

const loadServiceAccounts = async () => {
  try {
    loadingServiceAccounts.value = true
    const response = await usersApi.getServiceAccounts(props.accessKey)
    serviceAccounts.value = response.serviceAccounts
  } catch (error) {
    console.error('Error loading service accounts:', error)
    serviceAccounts.value = []
  } finally {
    loadingServiceAccounts.value = false
  }
}

const toggleUserStatus = async () => {
  if (!user.value) return
  
  try {
    updating.value = true
    const newStatus = user.value.status === 'enabled' ? 'disabled' : 'enabled'
    await usersApi.updateStatus(props.accessKey, newStatus)
    user.value.status = newStatus
    toast.success(`User ${newStatus} successfully`)
  } catch (error) {
    console.error('Error updating user status:', error)
  } finally {
    updating.value = false
  }
}

const deleteUserConfirm = async () => {
  const confirmed = await showConfirmation({
    message: `Are you sure you want to delete user "${props.accessKey}"? This action cannot be undone.`,
    title: 'Delete User',
    confirmButtonText: 'Delete',
    cancelButtonText: 'Cancel'
  })

  if (!confirmed) return

  try {
    await usersApi.delete(props.accessKey)
    toast.success('User deleted successfully')
    router.push({ name: 'Users' })
  } catch (error) {
    console.error('Error deleting user:', error)
  }
}

const changePassword = async (form: { newPassword: string; confirmPassword: string }) => {
  try {
    changingPassword.value = true
    await usersApi.changePassword(props.accessKey, form.newPassword, form.confirmPassword)
    toast.success('Password changed successfully')
    showChangePasswordModal.value = false
  } catch (error) {
    console.error('Error changing password:', error)
  } finally {
    changingPassword.value = false
  }
}

const assignPolicies = async (changes: { policiesToAdd: string[]; policiesToRemove: string[] }) => {
  try {
    assigningPolicies.value = true
    
    // Remove policies first, then add new ones
    if (changes.policiesToRemove.length > 0) {
      await usersApi.detachPolicies(props.accessKey, changes.policiesToRemove)
    }
    
    if (changes.policiesToAdd.length > 0) {
      await usersApi.attachPolicies(props.accessKey, changes.policiesToAdd)
    }
    
    toast.success('Policies updated successfully')
    showAssignPoliciesModal.value = false
    await loadUser()
  } catch (error) {
    console.error('Error updating policies:', error)
  } finally {
    assigningPolicies.value = false
  }
}

const assignGroups = async (changes: { groupsToAdd: string[]; groupsToRemove: string[] }) => {
  try {
    assigningGroups.value = true
    
    // Remove groups first, then add new ones
    if (changes.groupsToRemove.length > 0) {
      await usersApi.removeGroups(props.accessKey, changes.groupsToRemove)
    }
    
    if (changes.groupsToAdd.length > 0) {
      await usersApi.assignGroups(props.accessKey, changes.groupsToAdd)
    }
    
    toast.success('Groups updated successfully')
    showAssignGroupsModal.value = false
    await loadUser()
  } catch (error) {
    console.error('Error updating groups:', error)
  } finally {
    assigningGroups.value = false
  }
}

const removeFromGroup = async (groupName: string) => {
  try {
    await usersApi.removeGroups(props.accessKey, [groupName])
    toast.success('Removed from group successfully')
    await loadUser()
  } catch (error) {
    console.error('Error removing from group:', error)
  }
}

const removePolicyFromUser = async (policyName: string) => {
  try {
    await usersApi.detachPolicies(props.accessKey, [policyName])
    toast.success('Policy removed successfully')
    await loadUser()
  } catch (error) {
    console.error('Error removing policy:', error)
  }
}

const navigateToPolicy = (policyName: string) => {
  router.push({ name: 'PolicyDetail', params: { policyName } })
}

const createAccessKey = async (form: any) => {
  try {
    creatingAccessKey.value = true
    // TODO: Implement access key creation for user
    console.log('Create access key for user:', form)
    showCreateAccessKeyModal.value = false
    await loadServiceAccounts()
  } catch (error) {
    console.error('Error creating access key:', error)
  } finally {
    creatingAccessKey.value = false
  }
}

const editServiceAccount = (account: AccessKey) => {
  selectedAccessKey.value = account
  showEditAccessKeyModal.value = true
}

const updateAccessKey = async (form: { accessKey: string; policy: string; expiry: string; name: string; description: string; enabled: boolean; restrictUserPolicy?: boolean; currentUserPolicy?: string }) => {
  try {
    editingAccessKey.value = true
    const updates = {
      name: form.name,
      description: form.description,
      expiry: form.expiry || undefined,
      policy: form.policy || undefined,
      status: (form.enabled ? 'enabled' : 'disabled') as 'enabled' | 'disabled'
    }
    
    await accessKeysApi.update(form.accessKey, updates)
    toast.success('Access key updated successfully')
    showEditAccessKeyModal.value = false
    selectedAccessKey.value = null
    await loadServiceAccounts()
  } catch (error) {
    console.error('Error updating access key:', error)
    toast.error('Failed to update access key')
  } finally {
    editingAccessKey.value = false
  }
}

const deleteServiceAccount = async (accessKey: string) => {
  const confirmed = await showConfirmation({
    message: `Are you sure you want to delete access key "${accessKey}"?`,
    title: 'Delete Access Key',
    confirmButtonText: 'Delete',
    cancelButtonText: 'Cancel'
  })

  if (!confirmed) return

  try {
    await accessKeysApi.delete(accessKey)
    toast.success('Access key deleted successfully')
    await loadServiceAccounts()
  } catch (error) {
    console.error('Error deleting access key:', error)
  }
}

// Load service accounts when switching to service accounts tab
watch(activeTab, async (newTab) => {
  if (newTab === 'service-accounts' && serviceAccounts.value.length === 0) {
    await loadServiceAccounts()
  }
})

onMounted(async () => {
  await loadUser()
})
</script>

<style scoped>
.form-checkbox {
  @apply h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded;
}
</style>
