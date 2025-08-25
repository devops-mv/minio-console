<template>
  <div class="px-4 sm:px-0">
    <!-- Header -->
    <div class="mb-8">
      <h1 class="text-2xl font-bold text-gray-900 dark:text-white">Dashboard</h1>
      <p class="mt-1 text-sm text-gray-600 dark:text-gray-300">
        Welcome to MinIO Console. Monitor and manage your MinIO deployment.
      </p>
    </div>

    <!-- Stats Grid -->
    <div class="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4 mb-8">
      <div class="card">
        <div class="card-body">
          <div class="flex items-center">
            <div class="flex-shrink-0">
              <CircleStackIcon class="h-8 w-8 text-blue-500" />
            </div>
            <div class="ml-5 w-0 flex-1">
              <dl>
                <dt class="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">Total Buckets</dt>
                <dd class="text-lg font-semibold text-gray-900 dark:text-white">{{ stats.buckets }}</dd>
              </dl>
            </div>
          </div>
        </div>
      </div>


      <div class="card">
        <div class="card-body">
          <div class="flex items-center">
            <div class="flex-shrink-0">
              <KeyIcon class="h-8 w-8 text-purple-500" />
            </div>
            <div class="ml-5 w-0 flex-1">
              <dl>
                <dt class="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">Access Keys</dt>
                <dd class="text-lg font-semibold text-gray-900 dark:text-white">{{ stats.accessKeys }}</dd>
              </dl>
            </div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-body">
          <div class="flex items-center">
            <div class="flex-shrink-0">
              <UsersIcon class="h-8 w-8 text-orange-500" />
            </div>
            <div class="ml-5 w-0 flex-1">
              <dl>
                <dt class="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">Users</dt>
                <dd class="text-lg font-semibold text-gray-900 dark:text-white">{{ stats.users }}</dd>
              </dl>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Quick Actions -->
    <div class="mb-8">
      <h2 class="text-lg font-medium text-gray-900 dark:text-white mb-4">Quick Actions</h2>
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <router-link
          to="/buckets"
          class="card hover:shadow-md transition-shadow duration-200 cursor-pointer"
        >
          <div class="card-body">
            <div class="flex items-center">
              <CircleStackIcon class="h-6 w-6 text-blue-500 mr-3" />
              <div>
                <h3 class="text-sm font-medium text-gray-900 dark:text-white">Manage Buckets</h3>
                <p class="text-sm text-gray-500 dark:text-gray-300">Create and configure buckets</p>
              </div>
            </div>
          </div>
        </router-link>


        <router-link
          to="/access-keys"
          class="card hover:shadow-md transition-shadow duration-200 cursor-pointer"
        >
          <div class="card-body">
            <div class="flex items-center">
              <KeyIcon class="h-6 w-6 text-purple-500 mr-3" />
              <div>
                <h3 class="text-sm font-medium text-gray-900 dark:text-white">Access Keys</h3>
                <p class="text-sm text-gray-500 dark:text-gray-300">Generate and manage keys</p>
              </div>
            </div>
          </div>
        </router-link>

        <router-link
          to="/policies"
          class="card hover:shadow-md transition-shadow duration-200 cursor-pointer"
        >
          <div class="card-body">
            <div class="flex items-center">
              <ShieldCheckIcon class="h-6 w-6 text-red-500 mr-3" />
              <div>
                <h3 class="text-sm font-medium text-gray-900 dark:text-white">Policies</h3>
                <p class="text-sm text-gray-500 dark:text-gray-300">Create and manage policies</p>
              </div>
            </div>
          </div>
        </router-link>

        <router-link
          to="/users"
          class="card hover:shadow-md transition-shadow duration-200 cursor-pointer"
        >
          <div class="card-body">
            <div class="flex items-center">
              <UsersIcon class="h-6 w-6 text-orange-500 mr-3" />
              <div>
                <h3 class="text-sm font-medium text-gray-900 dark:text-white">Users</h3>
                <p class="text-sm text-gray-500 dark:text-gray-300">Manage user accounts</p>
              </div>
            </div>
          </div>
        </router-link>

        <router-link
          to="/groups"
          class="card hover:shadow-md transition-shadow duration-200 cursor-pointer"
        >
          <div class="card-body">
            <div class="flex items-center">
              <UserGroupIcon class="h-6 w-6 text-indigo-500 mr-3" />
              <div>
                <h3 class="text-sm font-medium text-gray-900 dark:text-white">Groups</h3>
                <p class="text-sm text-gray-500 dark:text-gray-300">Manage user groups</p>
              </div>
            </div>
          </div>
        </router-link>
      </div>
    </div>

    <!-- Loading State -->
    <div v-if="loading" class="flex justify-center items-center py-12">
      <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-minio-600"></div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import {
  CircleStackIcon,
  KeyIcon,
  UsersIcon,
  UserGroupIcon,
  ShieldCheckIcon
} from '@heroicons/vue/24/outline'
import { bucketsApi, accessKeysApi, usersApi } from '@/api'

const loading = ref(true)
const stats = ref({
  buckets: 0,
  accessKeys: 0,
  users: 0
})

const loadStats = async () => {
  try {
    const [bucketsResponse, accessKeysResponse, usersResponse] = await Promise.all([
      bucketsApi.list(),
      accessKeysApi.list(),
      usersApi.list()
    ])

    stats.value = {
      buckets: bucketsResponse.length,
      accessKeys: accessKeysResponse.count,
      users: usersResponse.count
    }
    
  } catch (error) {
    console.error('Error loading dashboard stats:', error)
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  loadStats()
})
</script>
