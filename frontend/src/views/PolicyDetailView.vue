<template>
  <div class="px-4 sm:px-0">
    <!-- Header -->
    <PageHeader
      :title="policyName"
      description="View and manage policy details."
      :show-action="false"
    />

    <!-- Loading State -->
    <LoadingSpinner v-if="loading" />

    <!-- Policy Details -->
    <div v-else-if="policy" class="bg-surface shadow rounded-lg">
      <!-- Tabs -->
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
        <!-- Raw Policy Tab -->
        <div v-if="activeTab === 'raw'" class="space-y-4">
          <div class="flex items-center justify-between">
            <h3 class="heading-lg">Policy JSON</h3>
            <button
              @click="copyPolicy"
              class="text-sm text-blue-600 dark:text-blue-400 hover:text-blue-500 dark:hover:text-blue-300 p-1 rounded hover:bg-blue-50 dark:hover:bg-blue-900/20"
              title="Copy"
            >
              <ClipboardDocumentIcon class="h-4 w-4" />
            </button>
          </div>
          <textarea
            v-model="policyJson"
            rows="20"
            class="form-input font-mono text-sm"
            :readonly="!isEditing"
          ></textarea>
          <div class="flex justify-end space-x-3">
            <button
              v-if="!isEditing"
              @click="isEditing = true"
              class="btn btn-secondary"
            >
              Edit
            </button>
            <template v-else>
              <button
                @click="cancelEdit"
                class="btn btn-secondary"
              >
                Cancel
              </button>
              <button
                @click="savePolicy"
                :disabled="saving"
                class="btn btn-primary"
              >
                {{ saving ? 'Saving...' : 'Save' }}
              </button>
            </template>
          </div>
        </div>

        <!-- Users Tab -->
        <div v-else-if="activeTab === 'users'" class="space-y-4">
          <div class="flex items-center justify-between">
            <h3 class="heading-lg">Users with this Policy</h3>
            <span class="status-container">{{ policyUsers.length }} users</span>
          </div>
          
          <LoadingSpinner v-if="loadingUsers" />
          
          <div v-else-if="policyUsers.length > 0" class="space-y-2">
            <div
              v-for="user in policyUsers"
              :key="user.accessKey"
              @click="navigateToUser(user.accessKey)"
              class="flex items-center p-3 interactive-item"
            >
              <UserIcon class="h-5 w-5 text-gray-400 mr-3" />
              <div class="flex-1">
                <div class="font-medium text-primary">{{ user.accessKey }}</div>
                <div class="status-container">
                  Status: 
                  <StatusBadge :status="user.status" />
                </div>
              </div>
              <ChevronRightIcon class="h-5 w-5 text-gray-400" />
            </div>
          </div>
          
          <EmptyState
            v-else
            :icon="UserIcon"
            title="No users found"
            description="No users are currently assigned to this policy."
            :show-action="false"
          />
        </div>

        <!-- Groups Tab -->
        <div v-else-if="activeTab === 'groups'" class="space-y-4">
          <div class="flex items-center justify-between">
            <h3 class="heading-lg">Groups with this Policy</h3>
            <span class="status-container">{{ policyGroups.length }} groups</span>
          </div>
          
          <LoadingSpinner v-if="loadingGroups" />
          
          <div v-else-if="policyGroups.length > 0" class="space-y-2">
            <div
              v-for="groupName in policyGroups"
              :key="groupName"
              @click="navigateToGroup(groupName)"
              class="flex items-center p-3 interactive-item"
            >
              <UserGroupIcon class="h-5 w-5 text-gray-400 mr-3" />
              <div class="flex-1">
                <div class="font-medium text-primary">{{ groupName }}</div>
              </div>
              <ChevronRightIcon class="h-5 w-5 text-gray-400" />
            </div>
          </div>
          
          <EmptyState
            v-else
            :icon="UserGroupIcon"
            title="No groups found"
            description="No groups are currently assigned to this policy."
            :show-action="false"
          />
        </div>
      </div>
    </div>

    <!-- Error State -->
    <EmptyState
      v-else
      :icon="DocumentTextIcon"
      title="Policy not found"
      description="The requested policy could not be found."
      :show-action="false"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { 
  UserIcon, 
  UserGroupIcon,
  DocumentTextIcon,
  ChevronRightIcon,
  ClipboardDocumentIcon
} from '@heroicons/vue/24/outline'
import { policiesApi } from '@/api'
import { useToast } from 'vue-toastification'
import { copyToClipboard } from '@/helpers/clipboard'
import type { Policy, UserInfo } from '@/types'

// Import components
import PageHeader from '@/components/PageHeader.vue'
import LoadingSpinner from '@/components/LoadingSpinner.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import EmptyState from '@/components/EmptyState.vue'

interface Props {
  policyName: string
}

const props = defineProps<Props>()
const router = useRouter()
const toast = useToast()

const loading = ref(true)
const loadingUsers = ref(false)
const loadingGroups = ref(false)
const saving = ref(false)
const isEditing = ref(false)
const activeTab = ref('raw')

const policy = ref<Policy | null>(null)
const policyUsers = ref<UserInfo[]>([])
const policyGroups = ref<string[]>([])
const policyJson = ref('')
const originalPolicyJson = ref('')

const tabs = [
  { id: 'raw', name: 'Raw Policy' },
  { id: 'users', name: 'Users' },
  { id: 'groups', name: 'Groups' }
]

const loadPolicy = async () => {
  try {
    loading.value = true
    const response = await policiesApi.get(props.policyName)
    policy.value = response
    
    // Format JSON for display
    const jsonObj = {
      Version: response.version,
      Statement: response.statement
    }
    policyJson.value = JSON.stringify(jsonObj, null, 2)
    originalPolicyJson.value = policyJson.value
  } catch (error) {
    console.error('Error loading policy:', error)
    policy.value = null
  } finally {
    loading.value = false
  }
}

const loadPolicyUsers = async () => {
  try {
    loadingUsers.value = true
    const response = await policiesApi.getUsers(props.policyName)
    policyUsers.value = response.users
    console.log('policyUsers', policyUsers.value)
  } catch (error) {
    console.error('Error loading policy users:', error)
    policyUsers.value = []
  } finally {
    loadingUsers.value = false
  }
}

const loadPolicyGroups = async () => {
  try {
    loadingGroups.value = true
    const response = await policiesApi.getGroups(props.policyName)
    policyGroups.value = response.groups
  } catch (error) {
    console.error('Error loading policy groups:', error)
    policyGroups.value = []
  } finally {
    loadingGroups.value = false
  }
}

const copyPolicy = async () => {
  try {
    await copyToClipboard(policyJson.value)
    toast.success('Policy copied to clipboard')
  } catch (error) {
    toast.error('Failed to copy policy')
  }
}

const cancelEdit = () => {
  isEditing.value = false
  policyJson.value = originalPolicyJson.value
}

const savePolicy = async () => {
  try {
    saving.value = true
    
    // Parse and validate JSON
    const parsedPolicy = JSON.parse(policyJson.value)
    
    const updatedPolicy = {
      name: props.policyName,
      version: parsedPolicy.Version || '2012-10-17',
      statement: parsedPolicy.Statement || []
    }
    
    await policiesApi.update(props.policyName, {
      version: updatedPolicy.version,
      statement: updatedPolicy.statement
    })
    
    toast.success('Policy updated successfully')
    originalPolicyJson.value = policyJson.value
    isEditing.value = false
    
    // Reload policy data
    await loadPolicy()
  } catch (error) {
    if (error instanceof SyntaxError) {
      toast.error('Invalid JSON format')
    } else {
      toast.error('Failed to save policy')
    }
    console.error('Error saving policy:', error)
  } finally {
    saving.value = false
  }
}

const navigateToUser = (accessKey: string) => {
  router.push({ name: 'UserDetail', params: { accessKey } })
}

const navigateToGroup = (groupName: string) => {
  router.push({ name: 'GroupDetail', params: { groupName } })
}

onMounted(async () => {
  await loadPolicy()
  // Load users by default since it's likely to be the first tab users click
  await loadPolicyUsers()
  await loadPolicyGroups()
})
</script>
