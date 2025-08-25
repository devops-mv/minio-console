<template>
  <div class="px-4 sm:px-0">
    <!-- Header -->
    <div class="mb-6">
      <nav class="flex" aria-label="Breadcrumb">
        <ol class="flex items-center space-x-4">
          <li>
            <router-link to="/buckets" class="breadcrumb-link">
              <CircleStackIcon class="h-5 w-5" />
            </router-link>
          </li>
          <li>
            <div class="flex items-center">
              <ChevronRightIcon class="h-5 w-5 text-muted" />
              <span class="ml-4 text-sm font-medium text-secondary">{{ bucketName }}</span>
            </div>
          </li>
        </ol>
      </nav>
      <div class="mt-2 sm:flex sm:items-center sm:justify-between">
        <div>
          <h1 class="heading-xl">{{ bucketName }}</h1>
          <p class="mt-1 text-sm text-secondary">
            Browse and manage objects in this bucket
          </p>
        </div>
        <div class="mt-4 sm:mt-0 flex space-x-3">
          <button
            @click="showUploadModal = true"
            class="btn btn-primary"
          >
            <CloudArrowUpIcon class="w-4 h-4 mr-2" />
            Upload File
          </button>
        </div>
      </div>
    </div>

    <!-- Path Navigation -->
    <div v-if="currentPath" class="mb-4">
      <nav class="flex items-center space-x-2 text-sm breadcrumb-text">
        <button
          @click="navigateTo('')"
          class="nav-link"
        >
          {{ bucketName }}
        </button>
        <template v-for="(segment, index) in pathSegments" :key="index">
          <ChevronRightIcon class="h-4 w-4 text-muted" />
          <button
            @click="navigateTo(pathSegments.slice(0, index + 1).join('/'))"
            class="nav-link"
          >
            {{ segment }}
          </button>
        </template>
      </nav>
    </div>

    <!-- Loading State -->
    <div v-if="loading" class="flex justify-center items-center py-12">
      <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-minio-600"></div>
    </div>

    <!-- Objects List -->
    <div v-else-if="objects.length > 0" class="card">
      <div class="card-body p-0">
        <div class="overflow-hidden shadow ring-1 ring-black ring-opacity-5 md:rounded-lg">
          <table class="table w-full table-fixed">
            <thead class="table-header">
              <tr>
                <th class="table-header-cell">Name</th>
                <th class="table-header-cell w-2/12">Size</th>
                <th class="table-header-cell w-48">Modified</th>
                <th class="table-header-cell w-28">Actions</th>
              </tr>
            </thead>
            <tbody class="table-body">
              <tr v-for="object in objects" :key="object.name" 
                  class="table-row"
                  @click="object.isDir ? navigateTo(object.name) : showObjectDetails(object)">
                <td class="table-cell">
                  <div class="flex items-center min-w-0">
                    <FolderIcon
                      v-if="object.isDir"
                      class="h-5 w-5 text-yellow-500 mr-2 flex-shrink-0"
                    />
                    <component
                      v-else
                      :is="getFileTypeInfo(object.name).icon"
                      :class="`h-5 w-5 ${getFileTypeInfo(object.name).color} mr-2 flex-shrink-0`"
                    />
                    <span class="truncate min-w-0">
                      {{ getObjectDisplayName(object.name) }}
                    </span>
                  </div>
                </td>
                <td class="table-cell">
                  <span v-if="!object.isDir">{{ formatFileSize(object.size) }}</span>
                  <span v-else class="text-muted">-</span>
                </td>
                <td class="table-cell">
                  {{ formatDate(object.lastModified) }}
                </td>
                <td class="table-cell">
                  <div class="flex space-x-2">
                    <!-- Download button for files only -->
                    <button
                      v-if="!object.isDir"
                      @click.stop="downloadObject(object.name)"
                      class="text-blue-600 hover:text-blue-500 p-1 rounded hover:bg-blue-50 dark:hover:bg-blue-900/20"
                      title="Download"
                    >
                      <ArrowDownTrayIcon class="h-4 w-4" />
                    </button>
                    <!-- Delete button for both files and folders -->
                    <button
                      @click.stop="object.isDir ? deleteFolder(object.name) : deleteObject(object.name)"
                      class="text-red-600 hover:text-red-500 p-1 rounded hover:bg-red-50 dark:hover:bg-red-900/20"
                      :title="object.isDir ? 'Delete Folder' : 'Delete File'"
                    >
                      <TrashIcon class="h-4 w-4" />
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      
      <!-- Load More Button -->
      <div v-if="pagination.isTruncated" class="mt-4 text-center">
        <button
          @click="loadMoreObjects"
          :disabled="pagination.isLoadingMore"
          class="btn btn-secondary"
        >
          <div v-if="pagination.isLoadingMore" class="flex items-center">
            <div class="animate-spin rounded-full h-4 w-4 border-b-2 border-minio-600 mr-2"></div>
            Loading more...
          </div>
          <span v-else>Load More Objects</span>
        </button>
      </div>
      
      <!-- Pagination Info -->
      <div v-if="objects.length > 0" class="my-4 text-sm info-text text-center">
        Showing {{ objects.length }} objects
        <span v-if="pagination.isTruncated">(more available)</span>
      </div>
    </div>

    <!-- Empty State -->
    <div v-else class="text-center py-12">
      <FolderIcon class="empty-icon text-gray-400" />
      <h3 class="empty-title">No objects</h3>
      <p class="empty-description">
        This {{ currentPath ? 'folder' : 'bucket' }} is empty. Upload your first file.
      </p>
      <div class="mt-6">
        <button
          @click="showUploadModal = true"
          class="btn btn-primary"
        >
          <CloudArrowUpIcon class="w-4 h-4 mr-2" />
          Upload File
        </button>
      </div>
    </div>

    <!-- Upload Modal -->
    <UploadModal
      :show="showUploadModal"
      :bucket-name="bucketName"
      :current-path="currentPath"
      @close="showUploadModal = false"
      @upload-success="handleUploadSuccess"
    />

    <!-- Object Details Panel -->
    <ObjectDetailPanel
      :show="showObjectPanel"
      :object="selectedObject"
      :bucket-name="bucketName"
      @close="showObjectPanel = false"
      @download="downloadSelectedObject"
      @share="shareSelectedObject"
      @preview="previewSelectedObject"
      @delete="deleteSelectedObject"
    />

    <!-- File Preview Modal -->
    <FilePreviewModal
      :show="showPreviewModal"
      :object="selectedObject"
      :bucket-name="bucketName"
      @close="showPreviewModal = false"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  CircleStackIcon,
  ChevronRightIcon,
  CloudArrowUpIcon,
  FolderIcon,
  ArrowDownTrayIcon,
  TrashIcon
} from '@heroicons/vue/24/outline'
import { objectsApi } from '@/api'
import { useToast } from 'vue-toastification'
import { showConfirmation } from '@/helpers/confirmation'
import { getFileTypeInfo } from '@/helpers/fileTypes'
import type { ObjectInfo } from '@/types'

// Import components
import ObjectDetailPanel from '@/components/ObjectDetailPanel.vue'
import UploadModal from '@/components/UploadModal.vue'
import FilePreviewModal from '@/components/FilePreviewModal.vue'
import { copyToClipboard } from '@/helpers/clipboard'

const props = defineProps<{
  bucketName: string
}>()

const route = useRoute()
const router = useRouter()
const toast = useToast()

const loading = ref(true)
const showUploadModal = ref(false)
const objects = ref<ObjectInfo[]>([])
const selectedObject = ref<ObjectInfo | null>(null)
const showObjectPanel = ref(false)
const showPreviewModal = ref(false)

// Pagination state
const pagination = ref({
  maxKeys: 50,
  isTruncated: false,
  nextContinuationToken: undefined as string | undefined,
  currentPage: 1,
  isLoadingMore: false
})

const currentPath = computed(() => route.query.path as string || '')
const pathSegments = computed(() => 
  currentPath.value ? currentPath.value.split('/').filter(Boolean) : []
)

const loadObjects = async (reset: boolean = true) => {
  try {
    if (reset) {
      loading.value = true
      objects.value = []
      pagination.value.currentPage = 1
      pagination.value.nextContinuationToken = undefined
    } else {
      pagination.value.isLoadingMore = true
    }

    const response = await objectsApi.listPaginated(
      props.bucketName, 
      currentPath.value,
      false, // recursive
      pagination.value.maxKeys,
      reset ? undefined : pagination.value.nextContinuationToken
    )
    
    if (reset) {
      objects.value = response.objects
    } else {
      objects.value.push(...response.objects)
    }
    
    pagination.value.isTruncated = response.isTruncated
    pagination.value.nextContinuationToken = response.nextContinuationToken
    
  } catch (error) {
    console.error('Error loading objects:', error)
    toast.error('Failed to load objects')
  } finally {
    loading.value = false
    pagination.value.isLoadingMore = false
  }
}

const loadMoreObjects = async () => {
  if (pagination.value.isTruncated && !pagination.value.isLoadingMore) {
    pagination.value.currentPage++
    await loadObjects(false)
  }
}

const navigateTo = (path: string) => {
  router.push({ 
    name: 'BucketDetail', 
    params: { bucketName: props.bucketName },
    query: path ? { path } : {} 
  })
}

const handleUploadSuccess = async () => {
  await loadObjects()
}

const downloadObject = async (objectName: string) => {
  try {
    const blob = await objectsApi.download(props.bucketName, objectName)
    const url = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = getObjectDisplayName(objectName)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    window.URL.revokeObjectURL(url)
  } catch (error) {
    console.error('Error downloading object:', error)
  }
}

const deleteObject = async (objectName: string) => {
  const confirmed = await showConfirmation({
    message: `Are you sure you want to delete "${getObjectDisplayName(objectName)}"?`,
    title: 'Delete Object',
    confirmButtonText: 'Delete',
    cancelButtonText: 'Cancel'
  })

  if (!confirmed) {
    return
  }

  try {
    await objectsApi.delete(props.bucketName, objectName)
    toast.success('Object deleted successfully')
    await loadObjects()
  } catch (error) {
    console.error('Error deleting object:', error)
    toast.error('Failed to delete object')
  }
}

const deleteFolder = async (folderName: string) => {
  const confirmed = await showConfirmation({
    message: `Are you sure you want to delete the folder "${getObjectDisplayName(folderName)}"? This action cannot be undone.`,
    title: 'Delete Folder',
    confirmButtonText: 'Delete',
    cancelButtonText: 'Cancel'
  })

  if (!confirmed) {
    return
  }

  try {
    await objectsApi.deleteFolder(props.bucketName, folderName)
    toast.success('Folder deleted successfully')
    await loadObjects()
  } catch (error) {
    console.error('Error deleting folder:', error)
    toast.error('Failed to delete folder')
  }
}

const getObjectDisplayName = (objectName: string) => {
  const segments = objectName.split('/')
  return segments[segments.length - 1] || segments[segments.length - 2]
}

const formatFileSize = (bytes: number) => {
  if (bytes === 0) return '0 Bytes'
  const k = 1024
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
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

const showObjectDetails = (object: ObjectInfo) => {
  selectedObject.value = object
  showObjectPanel.value = true
}



const downloadSelectedObject = async () => {
  if (selectedObject.value) {
    await downloadObject(selectedObject.value.name)
  }
}

const shareSelectedObject = async () => {
  if (!selectedObject.value) return
  
  try {
    // Generate presigned URL from backend using mc share download command
    const response = await objectsApi.getPresignedUrl(
      props.bucketName, 
      selectedObject.value.name, 
      'GET', 
      7 * 24 * 3600 // 7 days expiry
    )
    
    // Copy presigned URL to clipboard
    await copyToClipboard(response.presignedUrl)
    toast.success('Shareable download link copied to clipboard (expires in 7 days)')
  } catch (error) {
    console.error('Error generating shareable link:', error)
    toast.error('Failed to generate shareable link')
  }
}

const previewSelectedObject = () => {
  if (!selectedObject.value) return
  
  const extension = selectedObject.value.name.split('.').pop()?.toLowerCase()
  const supportedExtensions = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'pdf', 'txt', 'csv', 'json', 'xml', 'md', 'log', 'js', 'ts', 'vue', 'html', 'css']
  
  if (supportedExtensions.includes(extension || '')) {
    showPreviewModal.value = true
  } else {
    toast.info('Preview not available for this file type')
  }
}

const deleteSelectedObject = async () => {
  if (selectedObject.value) {
    await deleteObject(selectedObject.value.name)
    showObjectPanel.value = false
  }
}

watch(() => route.query.path, () => {
  loadObjects(true)
})

onMounted(() => {
  loadObjects()
})
</script>
