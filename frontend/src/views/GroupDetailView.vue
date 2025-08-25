<template>
  <div class="px-4 sm:px-0">
    <!-- Loading State -->
    <LoadingSpinner v-if="loading" />

    <!-- Group Details -->
    <div v-else-if="group" class="space-y-6">
      <!-- Header -->
      <div class="bg-surface shadow rounded-lg p-6">
        <div class="flex items-center justify-between">
          <div class="flex items-center space-x-4">
            <UserGroupIcon class="h-12 w-12 text-muted" />
            <div>
              <h1 class="heading-xl">{{ group.name }}</h1>
              <div class="flex items-center space-x-4 mt-2">
                <div class="flex items-center space-x-2">
                  <span class="status-container">Status:</span>
                  <StatusBadge :status="group.status || 'enabled'" />
                </div>
              </div>
              <p v-if="group.description" class="text-secondary mt-1">{{ group.description }}</p>
            </div>
          </div>
          <div class="flex space-x-3">
            <button
              @click="deleteGroupConfirm"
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
          <!-- Members Tab -->
          <div v-if="activeTab === 'members'" class="space-y-4">
            <div class="flex items-center justify-between">
              <h3 class="heading-lg">Members</h3>
              <button
                @click="showAssignMembersModal = true"
                class="btn btn-primary"
              >
                Assign Members
              </button>
            </div>
            
            <div v-if="group.members && group.members.length > 0" class="space-y-2">
              <div
                v-for="memberKey in group.members"
                :key="memberKey"
                @click="navigateToUser(memberKey)"
                class="flex items-center justify-between p-3 interactive-item"
              >
                <div class="flex items-center">
                  <UserIcon class="h-5 w-5 text-gray-400 mr-3" />
                  <span class="font-medium text-primary">{{ memberKey }}</span>
                </div>
                <div class="flex items-center space-x-2">
                  <button
                    @click.stop="removeMemberFromGroup(memberKey)"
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
              :icon="UserIcon"
              title="No members"
              description="This group has no members assigned."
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
            
            <div v-if="group.policies && group.policies.length > 0" class="space-y-2">
              <div
                v-for="policyName in group.policies"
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
                    @click.stop="removePolicyFromGroup(policyName)"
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
              description="This group has no policies assigned."
              :show-action="false"
            />
          </div>
        </div>
      </div>
    </div>

    <!-- Error State -->
    <EmptyState
      v-else
      :icon="UserGroupIcon"
      title="Group not found"
      description="The requested group could not be found."
      :show-action="false"
    />

    <!-- Assign Members Modal -->
    <AssignMembersModal
      v-if="showAssignMembersModal"
      :show="showAssignMembersModal"
      :loading="assigningMembers"
      :current-members="group?.members || []"
      @close="showAssignMembersModal = false"
      @submit="assignMembers"
    />

    <!-- Assign Policies Modal -->
    <AssignPoliciesModal
      v-if="showAssignPoliciesModal"
      :show="showAssignPoliciesModal"
      :loading="assigningPolicies"
      :current-policies="group?.policies || []"
      @close="showAssignPoliciesModal = false"
      @submit="assignPolicies"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { 
  UserGroupIcon, 
  UserIcon,
  ShieldCheckIcon,
  ChevronRightIcon,
  XMarkIcon
} from '@heroicons/vue/24/outline'
import { groupsApi } from '@/api'
import { useToast } from 'vue-toastification'
import { showConfirmation } from '@/helpers/confirmation'
import type { Group } from '@/types'

// Import components
import LoadingSpinner from '@/components/LoadingSpinner.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import EmptyState from '@/components/EmptyState.vue'
import AssignMembersModal from '@/components/AssignMembersModal.vue'
import AssignPoliciesModal from '@/components/AssignPoliciesModal.vue'

interface Props {
  groupName: string
}

const props = defineProps<Props>()
const router = useRouter()
const toast = useToast()

const loading = ref(true)
const assigningMembers = ref(false)
const assigningPolicies = ref(false)

const group = ref<Group | null>(null)
const activeTab = ref('members')
const showAssignMembersModal = ref(false)
const showAssignPoliciesModal = ref(false)

const tabs = [
  { id: 'members', name: 'Members' },
  { id: 'policies', name: 'Policies' }
]

const loadGroup = async () => {
  try {
    loading.value = true
    const response = await groupsApi.get(props.groupName)
    group.value = response
  } catch (error) {
    console.error('Error loading group:', error)
    group.value = null
  } finally {
    loading.value = false
  }
}

const deleteGroupConfirm = async () => {
  const confirmed = await showConfirmation({
    message: `Are you sure you want to delete group "${props.groupName}"? This action cannot be undone.`,
    title: 'Delete Group',
    confirmButtonText: 'Delete',
    cancelButtonText: 'Cancel'
  })

  if (!confirmed) return

  try {
    await groupsApi.delete(props.groupName)
    toast.success('Group deleted successfully')
    router.push({ name: 'Groups' })
  } catch (error) {
    console.error('Error deleting group:', error)
  }
}

const removeMemberFromGroup = async (memberKey: string) => {
  try {
    await groupsApi.removeMembers(props.groupName, [memberKey])
    toast.success('Member removed successfully')
    await loadGroup()
  } catch (error) {
    console.error('Error removing member:', error)
  }
}

const removePolicyFromGroup = async (policyName: string) => {
  try {
    await groupsApi.detachPolicies(props.groupName, [policyName])
    toast.success('Policy removed successfully')
    await loadGroup()
  } catch (error) {
    console.error('Error removing policy:', error)
  }
}

const navigateToUser = (accessKey: string) => {
  router.push({ name: 'UserDetail', params: { accessKey } })
}

const navigateToPolicy = (policyName: string) => {
  router.push({ name: 'PolicyDetail', params: { policyName } })
}

const assignMembers = async (changes: { membersToAdd: string[]; membersToRemove: string[] }) => {
  try {
    assigningMembers.value = true
    
    // Remove members first, then add new ones
    if (changes.membersToRemove.length > 0) {
      await groupsApi.removeMembers(props.groupName, changes.membersToRemove)
    }
    
    if (changes.membersToAdd.length > 0) {
      await groupsApi.addMembers(props.groupName, changes.membersToAdd)
    }
    
    toast.success('Members updated successfully')
    showAssignMembersModal.value = false
    await loadGroup()
  } catch (error) {
    console.error('Error updating members:', error)
  } finally {
    assigningMembers.value = false
  }
}

const assignPolicies = async (changes: { policiesToAdd: string[]; policiesToRemove: string[] }) => {
  try {
    assigningPolicies.value = true
    
    // Remove policies first, then add new ones
    if (changes.policiesToRemove.length > 0) {
      await groupsApi.detachPolicies(props.groupName, changes.policiesToRemove)
    }
    
    if (changes.policiesToAdd.length > 0) {
      await groupsApi.attachPolicies(props.groupName, changes.policiesToAdd)
    }
    
    toast.success('Policies updated successfully')
    showAssignPoliciesModal.value = false
    await loadGroup()
  } catch (error) {
    console.error('Error updating policies:', error)
  } finally {
    assigningPolicies.value = false
  }
}

onMounted(async () => {
  await loadGroup()
})
</script>
