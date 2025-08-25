<template>
  <div class="card">
    <div class="card-body p-0">
      <div class="overflow-hidden shadow ring-1 ring-black ring-opacity-5 dark:ring-gray-600 dark:ring-opacity-25 md:rounded-lg">
        <table class="table w-full table-fixed">
          <thead class="table-header">
            <tr>
              <th 
                v-for="column in columns" 
                :key="column.key"
                :class="['table-header-cell', column.className]"
              >
                {{ column.label }}
              </th>
            </tr>
          </thead>
          <tbody class="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
            <slot name="body" />
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
interface Column {
  key: string
  label: string
  className?: string
}

interface Props {
  columns: Column[]
}

defineProps<Props>()
</script>
