<template>
  <div class="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
    <div class="max-w-md w-full space-y-8">
      <div>
        <h2 class="mt-6 text-center text-3xl font-extrabold text-gray-900">
          MinIO Console
        </h2>
        <p class="mt-2 text-center text-sm text-gray-600">
          Sign in with your MinIO credentials
        </p>
      </div>
      <form class="mt-8 space-y-6" @submit.prevent="handleLogin">
        <div class="rounded-md shadow-sm -space-y-px">
          <div>
            <label for="access-key" class="sr-only">Access Key</label>
            <input
              id="access-key"
              name="accessKey"
              type="text"
              required
              v-model="form.accessKey"
              class="appearance-none rounded-none relative block w-full px-3 py-2 border border-gray-300 placeholder-gray-500 text-gray-900 rounded-t-md focus:outline-none focus:ring-minio-500 focus:border-minio-500 focus:z-10 sm:text-sm"
              placeholder="Access Key"
              :disabled="loading"
            />
          </div>
          <div>
            <label for="secret-key" class="sr-only">Secret Key</label>
            <input
              id="secret-key"
              name="secretKey"
              type="password"
              required
              v-model="form.secretKey"
              class="appearance-none rounded-none relative block w-full px-3 py-2 border border-gray-300 placeholder-gray-500 text-gray-900 rounded-b-md focus:outline-none focus:ring-minio-500 focus:border-minio-500 focus:z-10 sm:text-sm"
              placeholder="Secret Key"
              :disabled="loading"
            />
          </div>
        </div>

        <div>
          <button
            type="submit"
            :disabled="loading || !form.accessKey || !form.secretKey"
            class="group relative w-full flex justify-center py-2 px-4 border border-transparent text-sm font-medium rounded-md text-white bg-minio-600 hover:bg-minio-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-minio-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
          >
            <span class="absolute left-0 inset-y-0 flex items-center pl-3">
              <LockClosedIcon 
                v-if="!loading"
                class="h-5 w-5 text-minio-500 group-hover:text-minio-400" 
                aria-hidden="true" 
              />
              <div
                v-else
                class="h-5 w-5 border-2 border-white border-t-transparent rounded-full animate-spin"
              ></div>
            </span>
            {{ loading ? 'Signing in...' : 'Sign in' }}
          </button>
        </div>

        <div class="mt-6">
          <div class="relative">
            <div class="absolute inset-0 flex items-center">
              <div class="w-full border-t border-gray-300" />
            </div>
            <div class="relative flex justify-center text-sm">
              <span class="px-2 bg-gray-50 text-gray-500">
                Default credentials: minioadmin / minioadmin
              </span>
            </div>
          </div>
        </div>
      </form>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive } from 'vue'
import { useRouter } from 'vue-router'
import { LockClosedIcon } from '@heroicons/vue/24/solid'
import { useAuthStore } from '@/stores/auth'
import { useToast } from 'vue-toastification'
import type { LoginRequest } from '@/types'

const router = useRouter()
const authStore = useAuthStore()
const toast = useToast()

const loading = ref(false)
const form = reactive<LoginRequest>({
  accessKey: '',
  secretKey: ''
})

const handleLogin = async () => {
  if (!form.accessKey || !form.secretKey) {
    toast.error('Please enter both access key and secret key')
    return
  }

  loading.value = true
  
  try {
    await authStore.login(form)
    toast.success('Login successful')
    router.push('/')
  } catch (error: any) {
    console.error('Login error:', error)
    // Error toast is handled by the API interceptor
  } finally {
    loading.value = false
  }
}
</script>
