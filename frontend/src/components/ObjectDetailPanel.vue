<template>
  <TransitionRoot appear :show="show" as="template">
    <Dialog as="div" @close="$emit('close')" class="relative z-10">
      <TransitionChild
        as="template"
        enter="ease-in-out duration-500"
        enter-from="opacity-0"
        enter-to="opacity-100"
        leave="ease-in-out duration-500"
        leave-from="opacity-100"
        leave-to="opacity-0"
      >
        <div class="fixed inset-0 bg-overlay transition-opacity" />
      </TransitionChild>

      <div class="fixed inset-0 overflow-hidden">
        <div class="absolute inset-0 overflow-hidden">
          <div class="pointer-events-none fixed inset-y-0 right-0 flex max-w-full pl-10">
            <TransitionChild
              as="template"
              enter="transform transition ease-in-out duration-500 sm:duration-700"
              enter-from="translate-x-full"
              enter-to="translate-x-0"
              leave="transform transition ease-in-out duration-500 sm:duration-700"
              leave-from="translate-x-0"
              leave-to="translate-x-full"
            >
              <DialogPanel class="pointer-events-auto w-screen max-w-md">
                <div class="panel-background">
                  <div class="px-4 sm:px-6">
                    <div class="flex items-start justify-between">
                      <div class="flex items-center min-w-0 flex-1">
                        <component
                          v-if="object && !object.isDir"
                          :is="getFileTypeInfo(object.name).icon"
                          :class="`h-8 w-8 ${getFileTypeInfo(object.name).color} mr-3 flex-shrink-0`"
                        />
                        <DialogTitle class="text-base font-semibold leading-6 text-primary truncate min-w-0">
                          {{ object?.name ? getObjectDisplayName(object.name) : '' }}
                        </DialogTitle>
                      </div>
                      <div class="ml-3 flex h-7 items-center flex-shrink-0">
                        <button
                          type="button"
                          class="modal-close-button"
                          @click="$emit('close')"
                        >
                          <span class="sr-only">Close panel</span>
                          <XMarkIcon class="h-6 w-6" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                  
                  <div class="relative mt-6 flex-1 px-4 sm:px-6">
                    <div v-if="object" class="space-y-6">
                      <!-- Actions -->
                      <div>
                        <h3 class="heading-md mb-3">Actions:</h3>
                        <div class="space-y-2">
                          <button
                            @click="$emit('download')"
                            class="action-button"
                          >
                            <ArrowDownTrayIcon class="h-4 w-4 mr-3" />
                            Download
                          </button>
                          <button
                            @click="showShareModal = true"
                            class="action-button"
                          >
                            <ShareIcon class="h-4 w-4 mr-3" />
                            Share
                          </button>
                          <button
                            @click="$emit('preview')"
                            class="action-button"
                          >
                            <EyeIcon class="h-4 w-4 mr-3" />
                            Preview
                          </button>
                          <button
                            @click="$emit('delete')"
                            class="action-button-danger mt-4"
                          >
                            <TrashIcon class="h-4 w-4 mr-3" />
                            Delete
                          </button>
                        </div>
                      </div>

                      <!-- Object Info -->
                      <div>
                        <h3 class="heading-md mb-3">Object Info</h3>
                        <dl class="space-y-3">
                          <div>
                            <dt class="text-sm font-medium text-tertiary">Name:</dt>
                            <dd class="mt-1 text-sm text-primary break-all">{{ object.name }}</dd>
                          </div>
                          <div>
                            <dt class="text-sm font-medium text-tertiary">Size:</dt>
                            <dd class="mt-1 text-sm text-primary">{{ formatFileSize(object.size) }}</dd>
                          </div>
                          <div>
                            <dt class="text-sm font-medium text-tertiary">Last Modified:</dt>
                            <dd class="mt-1 text-sm text-primary">{{ formatDate(object.lastModified) }}</dd>
                          </div>
                          <div v-if="object.etag">
                            <dt class="text-sm font-medium text-tertiary">ETAG:</dt>
                            <dd class="mt-1 text-sm text-primary break-all">{{ object.etag }}</dd>
                          </div>
                        </dl>
                      </div>

                      <!-- Metadata -->
                      <div>
                        <h3 class="heading-md mb-3">Metadata</h3>
                        <dl class="space-y-3">
                          <div>
                            <dt class="text-sm font-medium text-tertiary">Content-Type:</dt>
                            <dd class="mt-1 text-sm text-primary">{{ getContentType(object.name) }}</dd>
                          </div>
                        </dl>
                      </div>
                    </div>
                  </div>
                </div>
              </DialogPanel>
            </TransitionChild>
          </div>
        </div>
      </div>
    </Dialog>
  </TransitionRoot>

  <!-- Share File Modal -->
  <ShareFileModal
    :show="showShareModal"
    :bucket-name="bucketName"
    :object-name="object?.name || ''"
    @close="showShareModal = false"
  />
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { 
  Dialog, 
  DialogPanel, 
  DialogTitle, 
  TransitionChild, 
  TransitionRoot 
} from '@headlessui/vue'
import {
  ArrowDownTrayIcon,
  EyeIcon,
  ShareIcon,
  TrashIcon,
  XMarkIcon
} from '@heroicons/vue/24/outline'
import { getFileTypeInfo } from '@/helpers/fileTypes'
import type { ObjectInfo } from '@/types'
import ShareFileModal from './ShareFileModal.vue'

interface Props {
  show: boolean
  object: ObjectInfo | null
  bucketName: string
}

interface Emits {
  (e: 'close'): void
  (e: 'download'): void
  (e: 'share'): void
  (e: 'preview'): void
  (e: 'delete'): void
}

defineProps<Props>()
defineEmits<Emits>()

const showShareModal = ref(false)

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

const getContentType = (filename: string): string => {
  const extension = filename.split('.').pop()?.toLowerCase()
  
  const mimeTypes: Record<string, string> = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    gif: 'image/gif',
    pdf: 'application/pdf',
    txt: 'text/plain',
    csv: 'text/csv',
    json: 'application/json',
    xml: 'application/xml',
    zip: 'application/zip',
    mp4: 'video/mp4',
    mp3: 'audio/mpeg'
  }
  
  return mimeTypes[extension || ''] || 'application/octet-stream'
}
</script>
