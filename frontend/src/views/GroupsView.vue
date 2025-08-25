<template>
  <div class="px-4 sm:px-0">
    <!-- Header -->
    <PageHeader
      title="Groups"
      description="Manage user groups and their collective permissions."
      :show-action="true"
      action-text="Create Group"
      :action-icon="PlusIcon"
      @action="showCreateModal = true"
    />

    <!-- Loading State -->
    <LoadingSpinner v-if="loading" />

    <!-- Groups List -->
    <DataTable 
      v-else-if="groups.length > 0"
      :columns="tableColumns"
    >
      <template #body>
        <tr v-for="groupName in groups" :key="groupName" @click="navigateToGroupDetail(groupName)" class="cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700">
          <td class="table-cell">
            <div class="flex items-center">
              <UserGroupIcon class="h-5 w-5 text-indigo-500 mr-2" />
              <span class="font-medium">{{ groupName }}</span>
            </div>
          </td>
          <td class="table-cell">
            <StatusBadge 
              v-if="groupDetails[groupName]" 
              :status="groupDetails[groupName].status || 'enabled'" 
            />
            <span v-else class="text-gray-400">-</span>
          </td>
          <td class="table-cell">
            <TagList 
              v-if="groupDetails[groupName]"
              :items="groupDetails[groupName].members"
              variant="success"
              empty-text="No members"
              :max-visible="3"
            />
            <span v-else class="text-gray-400">-</span>
          </td>
          <td class="table-cell">
            <TagList 
              v-if="groupDetails[groupName]"
              :items="groupDetails[groupName].policies"
              variant="primary"
              :max-visible="2"
            />
            <span v-else class="text-gray-400">-</span>
          </td>
          <td class="table-cell">
            <div class="flex space-x-2">
              <button
                @click.stop="viewGroup(groupName)"
                class="text-blue-600 hover:text-blue-500 p-1 rounded hover:bg-blue-50 dark:hover:bg-blue-900/20"
                title="View"
              >
                <EyeIcon class="h-4 w-4" />
              </button>
              <button
                @click.stop="deleteGroup(groupName)"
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
      :icon="UserGroupIcon"
      title="No groups"
      description="Create your first user group."
      :show-action="true"
      action-text="Create Group"
      :action-icon="PlusIcon"
      @action="showCreateModal = true"
    />

    <!-- Create Group Modal -->
    <CreateGroupModal
      :show="showCreateModal"
      :loading="creating"
      @close="showCreateModal = false"
      @submit="createGroup"
    />

    <!-- Group Detail Modal -->
    <GroupDetailModal
      :show="!!selectedGroup"
      :group="selectedGroup"
      @close="selectedGroup = null"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { PlusIcon, UserGroupIcon, EyeIcon, TrashIcon } from '@heroicons/vue/24/outline'
import { groupsApi } from '@/api'
import { useToast } from 'vue-toastification'
import { showConfirmation } from '@/helpers/confirmation'
import type { Group } from '@/types'

// Import components
import PageHeader from '@/components/PageHeader.vue'
import LoadingSpinner from '@/components/LoadingSpinner.vue'
import DataTable from '@/components/DataTable.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import TagList from '@/components/TagList.vue'
import EmptyState from '@/components/EmptyState.vue'
import CreateGroupModal from '@/components/CreateGroupModal.vue'
import GroupDetailModal from '@/components/GroupDetailModal.vue'

const toast = useToast()
const router = useRouter()

const loading = ref(true)
const creating = ref(false)
const showCreateModal = ref(false)
const selectedGroup = ref<Group | null>(null)
const groups = ref<string[]>([])
const groupDetails = ref<Record<string, Group>>({})

const tableColumns = [
  { key: 'name', label: 'Name' },
  { key: 'status', label: 'Status' },
  { key: 'members', label: 'Members' },
  { key: 'policies', label: 'Policies' },
  { key: 'actions', label: 'Actions' }
]

const loadGroups = async () => {
  try {
    loading.value = true
    const response = await groupsApi.list()
    groups.value = response.groups
    
    // Load detailed information for each group
    const details: Record<string, Group> = {}
    for (const groupName of response.groups) {
      try {
        const groupDetail = await groupsApi.get(groupName)
        details[groupName] = groupDetail
      } catch (error) {
        console.error(`Error loading details for group ${groupName}:`, error)
        // Create a minimal group object for display
        details[groupName] = {
          name: groupName,
          members: [],
          policies: [],
          status: 'enabled'
        }
      }
    }
    groupDetails.value = details
  } catch (error) {
    console.error('Error loading groups:', error)
  } finally {
    loading.value = false
  }
}

const navigateToGroupDetail = (groupName: string) => {
  router.push({ name: 'GroupDetail', params: { groupName } })
}

const createGroup = async (form: { name: string; members: string[] }) => {
  try {
    creating.value = true
    await groupsApi.create(
      form.name,
      undefined, // description removed per requirements
      form.members,
      undefined // policies removed per requirements
    )
    toast.success('Group created successfully')
    showCreateModal.value = false
    await loadGroups()
  } catch (error) {
    console.error('Error creating group:', error)
  } finally {
    creating.value = false
  }
}

const viewGroup = async (groupName: string) => {
  try {
    const group = await groupsApi.get(groupName)
    selectedGroup.value = group
  } catch (error) {
    console.error('Error loading group details:', error)
    toast.error('Failed to load group details')
  }
}

const deleteGroup = async (groupName: string) => {
  const confirmed = await showConfirmation({
    message: `Are you sure you want to delete group "${groupName}"? This action cannot be undone.`,
    title: 'Delete Group',
    confirmButtonText: 'Delete',
    cancelButtonText: 'Cancel'
  })

  if (!confirmed) {
    return
  }

  try {
    await groupsApi.delete(groupName)
    toast.success('Group deleted successfully')
    await loadGroups()
  } catch (error) {
    console.error('Error deleting group:', error)
  }
}



onMounted(() => {
  loadGroups()
})
</script>
