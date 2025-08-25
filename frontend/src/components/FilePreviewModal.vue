<template>
  <TransitionRoot appear :show="show" as="template">
    <Dialog as="div" @close="close" class="relative z-[50]">
      <TransitionChild
        as="template"
        enter="ease-in-out duration-300"
        enter-from="opacity-0"
        enter-to="opacity-100"
        leave="ease-in-out duration-300"
        leave-from="opacity-100"
        leave-to="opacity-0"
      >
        <div class="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity" />
      </TransitionChild>

      <div class="fixed inset-0 overflow-hidden">
        <div class="absolute inset-0 overflow-hidden">
          <div class="pointer-events-none fixed inset-0 flex">
            <TransitionChild
              as="template"
              enter="ease-in-out duration-300"
              enter-from="opacity-0"
              enter-to="opacity-100"
              leave="ease-in-out duration-300"
              leave-from="opacity-100"
              leave-to="opacity-0"
            >
              <DialogPanel class="pointer-events-auto w-full h-full bg-white flex flex-col">
                <div class="flex items-center justify-between p-4 border-b flex-shrink-0">
                  <DialogTitle class="text-lg font-medium text-gray-900">
                    {{ object?.name }}
                  </DialogTitle>
                  <button
                    @click="close"
                    class="text-gray-400 hover:text-gray-600"
                  >
                    <svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>

                <div v-if="loading" class="flex justify-center items-center flex-1">
                  <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-minio-600"></div>
                </div>

                <div v-else-if="error" class="text-center py-8 flex-1">
                  <p class="text-red-600">{{ error }}</p>
                </div>

                <div v-else class="preview-content flex-1 min-h-0">
                  <!-- Image Preview -->
                  <div v-if="isImage" class="flex justify-center h-full">
                    <img 
                      :src="previewUrl" 
                      :alt="object?.name"
                      class="max-w-full max-h-full object-contain rounded"
                    />
                  </div>

                  <!-- PDF Preview -->
                  <div v-else-if="isPdf" class="h-full w-full min-h-0">
                    <iframe
                      :src="previewUrl"
                      class="w-full h-full border-0"
                      title="PDF Preview"
                      frameborder="0"
                      style="min-height: 0;"
                    ></iframe>
                  </div>

                  <!-- Text Preview -->
                  <div v-else-if="isText" class="h-full overflow-auto">
                    <pre class="text-sm text-gray-800 whitespace-pre-wrap bg-gray-50 p-4 rounded border h-full">{{ textContent }}</pre>
                  </div>

                  <!-- Unsupported Type -->
                  <div v-else class="text-center py-8 flex-1">
                    <p class="text-gray-500">Preview not available for this file type</p>
                    <button
                      @click="downloadFile"
                      class="mt-4 btn btn-primary"
                    >
                      Download File
                    </button>
                  </div>
                </div>

                <div class="bg-gray-50 px-4 py-3 flex justify-end gap-3 flex-shrink-0">
                  <button
                    @click="downloadFile"
                    class="btn btn-primary"
                  >
                    Download
                  </button>
                  <button
                    @click="close"
                    class="btn btn-secondary"
                  >
                    Close
                  </button>
                </div>
              </DialogPanel>
            </TransitionChild>
          </div>
        </div>
      </div>
    </Dialog>
  </TransitionRoot>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { 
  Dialog, 
  DialogPanel, 
  DialogTitle, 
  TransitionChild, 
  TransitionRoot 
} from '@headlessui/vue'
import type { ObjectInfo } from '@/types'
import { objectsApi } from '@/api'

const props = defineProps<{
  show: boolean
  object: ObjectInfo | null
  bucketName: string
}>()

const emit = defineEmits<{
  close: []
}>()

const loading = ref(false)
const error = ref('')
const previewUrl = ref('')
const textContent = ref('')

const isImage = computed(() => {
  if (!props.object) return false
  const extension = props.object.name.split('.').pop()?.toLowerCase()
  return ['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(extension || '')
})

const isPdf = computed(() => {
  if (!props.object) return false
  const extension = props.object.name.split('.').pop()?.toLowerCase()
  return extension === 'pdf'
})

const isText = computed(() => {
  if (!props.object) return false
  const extension = props.object.name.split('.').pop()?.toLowerCase()
  return ['txt', 'csv', 'json', 'xml', 'md', 'log', 'js', 'ts', 'vue', 'html', 'css'].includes(extension || '')
})

const close = () => {
  emit('close')
}

const downloadFile = async () => {
  if (!props.object) return
  
  try {
    const blob = await objectsApi.download(props.bucketName, props.object.name)
    const url = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = props.object.name.split('/').pop() || props.object.name
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    window.URL.revokeObjectURL(url)
  } catch (error) {
    console.error('Error downloading file:', error)
  }
}

const loadPreview = async () => {
  if (!props.object || !props.show) return
  
  loading.value = true
  error.value = ''
  
  try {
    if (isImage.value || isPdf.value) {
      // For images and PDFs, create a blob URL
      const blob = await objectsApi.download(props.bucketName, props.object.name)
      previewUrl.value = window.URL.createObjectURL(blob)
    } else if (isText.value) {
      // For text files, read the content
      const blob = await objectsApi.download(props.bucketName, props.object.name)
      textContent.value = await blob.text()
    }
  } catch (err) {
    error.value = 'Failed to load preview'
    console.error('Error loading preview:', err)
  } finally {
    loading.value = false
  }
}

watch(() => props.show, (newShow) => {
  if (newShow) {
    loadPreview()
  } else {
    // Clean up blob URL when modal closes
    if (previewUrl.value) {
      window.URL.revokeObjectURL(previewUrl.value)
      previewUrl.value = ''
    }
    textContent.value = ''
    error.value = ''
  }
})

watch(() => props.object, () => {
  if (props.show) {
    loadPreview()
  }
})
</script>

<style scoped>
.preview-content {
  min-height: 0;
  height: 100%;
}

.preview-content > div {
  height: 100%;
}
</style>
