<template>
  <div class="min-h-screen bg-gray-50 dark:bg-gray-900">
    <!-- Navigation -->
    <nav class="bg-white dark:bg-gray-800 shadow-sm border-b border-gray-200 dark:border-gray-700">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div class="flex justify-between h-16">
          <!-- Logo and navigation -->
          <div class="flex">
            <div class="flex-shrink-0 flex items-center">
              <h1 class="text-xl font-bold text-minio-600 dark:text-minio-400">MinIO Console</h1>
            </div>
            <div class="hidden sm:ml-6 sm:flex sm:space-x-8">
              <router-link
                v-for="item in navigation"
                :key="item.name"
                :to="item.href"
                class="inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium transition-colors duration-200"
                :class="[
                  $route.name === item.name || $route.path.startsWith(item.href)
                    ? 'border-minio-500 text-gray-900 dark:text-gray-100'
                    : 'border-transparent text-gray-500 dark:text-gray-400 hover:border-gray-300 dark:hover:border-gray-600 hover:text-gray-700 dark:hover:text-gray-300'
                ]"
              >
                <component :is="item.icon" class="w-4 h-4 mr-2" />
                {{ item.name }}
              </router-link>
            </div>
          </div>

          <!-- Theme toggle and User menu -->
          <div class="flex items-center space-x-3">
            <ThemeToggle />
            <div class="relative">
              <Menu as="div" class="relative">
                <MenuButton class="flex items-center text-sm rounded-full focus:outline-none focus:ring-2 focus:ring-offset-2 dark:focus:ring-offset-gray-800 focus:ring-minio-500">
                  <span class="sr-only">Open user menu</span>
                  <div class="w-8 h-8 bg-minio-100 dark:bg-minio-800 rounded-full flex items-center justify-center">
                    <UserIcon class="w-5 h-5 text-minio-600 dark:text-minio-300" />
                  </div>
                  <span class="ml-2 text-gray-700 dark:text-gray-300">{{ authStore.user?.accessKey }}</span>
                  <ChevronDownIcon class="ml-1 w-4 h-4 text-gray-500 dark:text-gray-400" />
                </MenuButton>

                <transition
                  enter-active-class="transition ease-out duration-100"
                  enter-from-class="transform opacity-0 scale-95"
                  enter-to-class="transform opacity-100 scale-100"
                  leave-active-class="transition ease-in duration-75"
                  leave-from-class="transform opacity-100 scale-100"
                  leave-to-class="transform opacity-0 scale-95"
                >
                  <MenuItems class="origin-top-right absolute right-0 mt-2 w-48 rounded-md shadow-lg bg-white dark:bg-gray-800 ring-1 ring-black ring-opacity-5 dark:ring-gray-600 focus:outline-none z-50">
                    <div class="py-1">
                      <MenuItem v-slot="{ active }">
                        <button
                          @click="handleLogout"
                          class="w-full text-left px-4 py-2 text-sm text-gray-700 dark:text-gray-300 flex items-center"
                          :class="[active ? 'bg-gray-100 dark:bg-gray-700' : '']"
                        >
                          <ArrowRightOnRectangleIcon class="w-4 h-4 mr-2" />
                          Sign out
                        </button>
                      </MenuItem>
                    </div>
                  </MenuItems>
                </transition>
              </Menu>
            </div>
          </div>
        </div>
      </div>

      <!-- Mobile menu -->
      <div class="sm:hidden" v-show="mobileMenuOpen">
        <div class="pt-2 pb-3 space-y-1">
          <router-link
            v-for="item in navigation"
            :key="item.name"
            :to="item.href"
            class="block pl-3 pr-4 py-2 border-l-4 text-base font-medium transition-colors duration-200"
            :class="[
              $route.name === item.name || $route.path.startsWith(item.href)
                ? 'bg-minio-50 dark:bg-minio-900/20 border-minio-500 text-minio-700 dark:text-minio-300'
                : 'border-transparent text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 hover:border-gray-300 dark:hover:border-gray-600 hover:text-gray-700 dark:hover:text-gray-300'
            ]"
            @click="mobileMenuOpen = false"
          >
            <component :is="item.icon" class="w-4 h-4 mr-2 inline" />
            {{ item.name }}
          </router-link>
        </div>
      </div>
    </nav>

    <!-- Page content -->
    <main class="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
      <router-view />
    </main>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { Menu, MenuButton, MenuItems, MenuItem } from '@headlessui/vue'
import {
  HomeIcon,
  CircleStackIcon,
  KeyIcon,
  ShieldCheckIcon,
  UserGroupIcon,
  UsersIcon,
  UserIcon,
  ChevronDownIcon,
  ArrowRightOnRectangleIcon
} from '@heroicons/vue/24/outline'
import { useAuthStore } from '@/stores/auth'
import { useToast } from 'vue-toastification'
import ThemeToggle from '@/components/ThemeToggle.vue'

const router = useRouter()
const authStore = useAuthStore()
const toast = useToast()

const mobileMenuOpen = ref(false)

const navigation = [
  { name: 'Dashboard', href: '/', icon: HomeIcon },
  { name: 'Buckets', href: '/buckets', icon: CircleStackIcon },

  { name: 'Access Keys', href: '/access-keys', icon: KeyIcon },
  { name: 'Policies', href: '/policies', icon: ShieldCheckIcon },
  { name: 'Users', href: '/users', icon: UsersIcon },
  { name: 'Groups', href: '/groups', icon: UserGroupIcon }
]

const handleLogout = async () => {
  try {
    await authStore.logout()
    toast.success('Logged out successfully')
    router.push('/login')
  } catch (error) {
    toast.error('Error logging out')
  }
}
</script>
