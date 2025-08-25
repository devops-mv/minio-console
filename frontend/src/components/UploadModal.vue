<template>
  <TransitionRoot appear :show="show" as="template">
    <Dialog as="div" @close="$emit('close')" class="relative z-10">
      <TransitionChild
        as="template"
        enter="duration-300 ease-out"
        enter-from="opacity-0"
        enter-to="opacity-100"
        leave="duration-200 ease-in"
        leave-from="opacity-100"
        leave-to="opacity-0"
      >
        <div class="fixed inset-0 bg-overlay-modal" />
      </TransitionChild>

      <div class="fixed inset-0 overflow-y-auto">
        <div class="flex min-h-full items-center justify-center p-4 text-center">
          <TransitionChild
            as="template"
            enter="duration-300 ease-out"
            enter-from="opacity-0 scale-95"
            enter-to="opacity-100 scale-100"
            leave="duration-200 ease-in"
            leave-from="opacity-100 scale-100"
            leave-to="opacity-0 scale-95"
          >
            <DialogPanel class="w-full max-w-md transform overflow-hidden rounded-2xl modal-panel">
              <DialogTitle as="h3" class="modal-header">
                Upload File
              </DialogTitle>
              <div class="mt-4">
                <div class="mb-4">
                  <label class="form-label">Upload Path (optional)</label>
                  <input
                    v-model="customPath"
                    type="text"
                    placeholder="Enter path (e.g., folder/subfolder)"
                    class="form-input"
                  />
                  <p class="text-xs text-secondary mt-1">
                    Leave empty to upload to current location: {{ displayPath }}
                  </p>
                </div>
                
                <div class="mb-4">
                  <label class="form-label">Select File</label>
                  <input
                    type="file"
                    @change="handleFileSelect"
                    class="form-input"
                    multiple
                  />
                </div>
                
                <div v-if="selectedFiles.length > 0" class="mb-4">
                  <h4 class="text-sm font-medium text-gray-900 dark:text-gray-100 mb-2">Files to upload:</h4>
                  <ul class="text-sm text-secondary space-y-1">
                    <li v-for="file in selectedFiles" :key="file.name">
                      {{ file.name }} ({{ formatFileSize(file.size) }})
                    </li>
                  </ul>
                </div>

                <div v-if="uploadProgress > 0 && uploadProgress < 100" class="mb-4">
                  <div class="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                    <div
                      class="bg-minio-600 h-2 rounded-full transition-all duration-300"
                      :style="{ width: uploadProgress + '%' }"
                    ></div>
                  </div>
                  <p class="text-sm text-secondary mt-1">{{ uploadProgress }}% uploaded</p>
                </div>

                <div class="flex justify-end space-x-3">
                  <button
                    type="button"
                    @click="$emit('close')"
                    class="btn btn-secondary"
                    :disabled="uploading"
                  >
                    Cancel
                  </button>
                  <button
                    @click="handleUpload"
                    :disabled="selectedFiles.length === 0 || uploading"
                    class="btn btn-primary"
                  >
                    {{ uploading ? 'Uploading...' : 'Upload' }}
                  </button>
                </div>
              </div>
            </DialogPanel>
          </TransitionChild>
        </div>
      </div>
    </Dialog>
  </TransitionRoot>
</template>

<script setup lang="ts">
import { ref, watch, computed } from 'vue'
import { 
  Dialog, 
  DialogPanel, 
  DialogTitle, 
  TransitionChild, 
  TransitionRoot 
} from '@headlessui/vue'
import { objectsApi } from '@/api'
import { useToast } from 'vue-toastification'

interface Props {
  show: boolean
  bucketName: string
  currentPath?: string
}

interface Emits {
  (e: 'close'): void
  (e: 'upload-success'): void
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()
const toast = useToast()

const uploading = ref(false)
const uploadProgress = ref(0)
const selectedFiles = ref<File[]>([])
const customPath = ref('')

// Initialize custom path when modal opens
watch(() => props.show, (newShow) => {
  if (newShow) {
    customPath.value = props.currentPath || ''
  }
})

const handleFileSelect = (event: Event) => {
  const target = event.target as HTMLInputElement
  if (target.files) {
    selectedFiles.value = Array.from(target.files)
  }
}

const handleUpload = async () => {
  if (selectedFiles.value.length === 0) return

  // Validate custom path
  if (customPath.value && !/^[a-zA-Z0-9\/\-_.]+$/.test(customPath.value)) {
    toast.error('Invalid path format. Use only letters, numbers, hyphens, underscores, dots, and forward slashes.')
    return
  }

  try {
    uploading.value = true
    uploadProgress.value = 0

    for (let i = 0; i < selectedFiles.value.length; i++) {
      const file = selectedFiles.value[i]
      // Construct object path, ensuring no double slashes
      const cleanPath = customPath.value ? customPath.value.replace(/\/+$/, '') : ''
      const objectName = cleanPath ? `${cleanPath}/${file.name}` : file.name

      await objectsApi.upload(
        props.bucketName,
        objectName,
        file,
        undefined,
        (progress) => {
          uploadProgress.value = Math.round(((i / selectedFiles.value.length) + (progress / 100 / selectedFiles.value.length)) * 100)
        }
      )
    }

    toast.success(`${selectedFiles.value.length} file(s) uploaded successfully`)
    resetState()
    emit('upload-success')
    emit('close')
  } catch (error) {
    console.error('Error uploading files:', error)
    toast.error('Failed to upload files')
  } finally {
    uploading.value = false
  }
}

const resetState = () => {
  selectedFiles.value = []
  uploadProgress.value = 0
  uploading.value = false
  customPath.value = ''
}

const formatFileSize = (bytes: number) => {
  if (bytes === 0) return '0 Bytes'
  const k = 1024
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

const displayPath = computed(() => {
  if (customPath.value) {
    return customPath.value.replace(/^\/+/, '')
  }
  return props.currentPath ? props.currentPath.replace(/^\/+/, '') : 'root'
})

// Reset state when modal is closed
watch(() => props.show, (newShow) => {
  if (!newShow) {
    resetState()
  }
})
</script>