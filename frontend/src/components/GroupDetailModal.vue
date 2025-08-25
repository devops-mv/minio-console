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
                Group: {{ group?.name }}
              </DialogTitle>
              
              <div v-if="group" class="mt-4">
                <div class="space-y-4">
                  <div>
                    <h4 class="text-sm font-medium text-gray-700">Description:</h4>
                    <p class="text-sm text-gray-600">{{ group.description || 'No description' }}</p>
                  </div>
                  <div>
                    <h4 class="text-sm font-medium text-gray-700">Members ({{ group.members?.length || 0 }}):</h4>
                    <TagList 
                      :items="group.members"
                      variant="success"
                      empty-text="No members"
                      :max-visible="10"
                    />
                  </div>
                  <div>
                    <h4 class="text-sm font-medium text-gray-700">Policies ({{ group.policies?.length || 0 }}):</h4>
                    <TagList 
                      :items="group.policies"
                      variant="primary"
                      empty-text="No policies assigned"
                      :max-visible="10"
                    />
                  </div>
                </div>
                <div class="flex justify-end mt-6">
                  <button
                    @click="$emit('close')"
                    class="btn btn-secondary"
                  >
                    Close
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
import { 
  Dialog, 
  DialogPanel, 
  DialogTitle, 
  TransitionChild, 
  TransitionRoot 
} from '@headlessui/vue'
import TagList from './TagList.vue'
import type { Group } from '@/types'

interface Props {
  show: boolean
  group?: Group | null
}

interface Emits {
  (event: 'close'): void
}

defineProps<Props>()
defineEmits<Emits>()
</script>
