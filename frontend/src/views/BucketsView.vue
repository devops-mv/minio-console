<template>
  <div class="px-4 sm:px-0">
    <!-- Header -->
    <PageHeader
      title="Buckets"
      description="Manage your MinIO buckets and their configurations."
      :show-action="true"
      action-text="Create Bucket"
      :action-icon="PlusIcon"
      @action="showCreateModal = true"
    />

    <!-- Loading State -->
    <LoadingSpinner v-if="loading" />

    <!-- Buckets List -->
    <DataTable 
      v-else-if="buckets.length > 0"
      :columns="tableColumns"
    >
      <template #body>
        <tr v-for="bucket in buckets" :key="bucket.name" @click="navigateToBucketDetail(bucket.name)" class="cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700">
          <td class="table-cell">
            <div class="flex items-center">
              <CircleStackIcon class="h-5 w-5 text-blue-500 mr-2" />
              <span class="font-medium">{{ bucket.name }}</span>
            </div>
          </td>
          <td class="table-cell">
            {{ formatDate(bucket.lastModified) }}
          </td>
          <td class="table-cell">
            <span v-if="bucket.objectCount !== undefined" class="text-gray-900 dark:text-white">
              {{ formatNumber(bucket.objectCount) }}
            </span>
            <span v-else class="text-gray-500 dark:text-gray-400">-</span>
          </td>
          <td class="table-cell">
            <span v-if="bucket.size !== undefined" class="text-gray-900 dark:text-white">
              {{ formatSize(bucket.size) }}
            </span>
            <span v-else class="text-gray-500 dark:text-gray-400">-</span>
          </td>
          <td class="table-cell">
            <div class="flex space-x-2">
              <button
                @click.stop="deleteBucket(bucket.name)"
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
      :icon="CircleStackIcon"
      title="No buckets"
      description="Get started by creating a new bucket."
      :show-action="true"
      action-text="Create Bucket"
      :action-icon="PlusIcon"
      @action="showCreateModal = true"
    />

    <!-- Create Bucket Modal -->
    <CreateBucketModal
      :show="showCreateModal"
      :loading="creating"
      @close="showCreateModal = false"
      @submit="createBucket"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { PlusIcon, CircleStackIcon, TrashIcon } from '@heroicons/vue/24/outline'
import { bucketsApi } from '@/api'
import { useToast } from 'vue-toastification'
import { showConfirmation } from '@/helpers/confirmation'
import type { BucketInfo } from '@/types'

// Import components
import PageHeader from '@/components/PageHeader.vue'
import LoadingSpinner from '@/components/LoadingSpinner.vue'
import DataTable from '@/components/DataTable.vue'
import EmptyState from '@/components/EmptyState.vue'
import CreateBucketModal from '@/components/CreateBucketModal.vue'

const toast = useToast()
const router = useRouter()

const loading = ref(true)
const creating = ref(false)
const showCreateModal = ref(false)
const buckets = ref<BucketInfo[]>([])

const tableColumns = [
  { key: 'name', label: 'Name' },
  { key: 'lastModified', label: 'Last Modified' },
  { key: 'objects', label: 'Objects' },
  { key: 'size', label: 'Size' },
  { key: 'actions', label: 'Actions' }
]

const loadBuckets = async () => {
  try {
    loading.value = true
    buckets.value = await bucketsApi.list(true) // Request detailed information
  } catch (error) {
    console.error('Error loading buckets:', error)
  } finally {
    loading.value = false
  }
}

const navigateToBucketDetail = (bucketName: string) => {
  router.push({ name: 'BucketDetail', params: { bucketName } })
}

const createBucket = async (form: { name: string; region: string }) => {
  if (!form.name) return

  try {
    creating.value = true
    await bucketsApi.create(form.name, form.region || undefined)
    toast.success('Bucket created successfully')
    showCreateModal.value = false
    await loadBuckets()
  } catch (error) {
    console.error('Error creating bucket:', error)
  } finally {
    creating.value = false
  }
}

const deleteBucket = async (bucketName: string) => {
  const confirmed = await showConfirmation({
    message: `Are you sure you want to delete bucket "${bucketName}"? This action cannot be undone.`,
    title: 'Delete Bucket',
    confirmButtonText: 'Delete',
    cancelButtonText: 'Cancel'
  })

  if (!confirmed) {
    return
  }

  try {
    await bucketsApi.delete(bucketName)
    toast.success('Bucket deleted successfully')
    await loadBuckets()
  } catch (error) {
    console.error('Error deleting bucket:', error)
  }
}

const formatDate = (dateString: string) => {
  return new Date(dateString).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}

const formatNumber = (num: number) => {
  return new Intl.NumberFormat('en-US').format(num)
}

const formatSize = (bytes: number) => {
  if (bytes === 0) return '0 B'
  
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB', 'PB']
  const i = Math.floor(Math.log(bytes) / Math.log(1024))
  
  return `${parseFloat((bytes / Math.pow(1024, i)).toFixed(2))} ${sizes[i]}`
}

onMounted(() => {
  loadBuckets()
})
</script>
