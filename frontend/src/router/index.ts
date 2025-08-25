import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import type { RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/views/LoginView.vue'),
    meta: { requiresAuth: false }
  },
  {
    path: '/',
    component: () => import('@/layouts/DashboardLayout.vue'),
    meta: { requiresAuth: true },
    children: [
      {
        path: '',
        name: 'Dashboard',
        component: () => import('@/views/DashboardView.vue')
      },
      {
        path: '/buckets',
        name: 'Buckets',
        component: () => import('@/views/BucketsView.vue')
      },
      {
        path: '/buckets/:bucketName',
        name: 'BucketDetail',
        component: () => import('@/views/BucketDetailView.vue'),
        props: true
      },
      {
        path: '/access-keys',
        name: 'AccessKeys',
        component: () => import('@/views/AccessKeysView.vue')
      },
      {
        path: '/policies',
        name: 'Policies',
        component: () => import('@/views/PoliciesView.vue')
      },
      {
        path: '/policies/:policyName',
        name: 'PolicyDetail',
        component: () => import('@/views/PolicyDetailView.vue'),
        props: true
      },
      {
        path: '/users',
        name: 'Users',
        component: () => import('@/views/UsersView.vue')
      },
      {
        path: '/users/:accessKey',
        name: 'UserDetail',
        component: () => import('@/views/UserDetailView.vue'),
        props: true
      },
      {
        path: '/groups',
        name: 'Groups',
        component: () => import('@/views/GroupsView.vue')
      },
      {
        path: '/groups/:groupName',
        name: 'GroupDetail',
        component: () => import('@/views/GroupDetailView.vue'),
        props: true
      }
    ]
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'NotFound',
    component: () => import('@/views/NotFoundView.vue')
  }
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes
})

router.beforeEach((to, _from, next) => {
  const authStore = useAuthStore()
  const requiresAuth = to.matched.some(record => record.meta.requiresAuth !== false)

  if (requiresAuth && !authStore.isAuthenticated) {
    next({ name: 'Login' })
  } else if (to.name === 'Login' && authStore.isAuthenticated) {
    next({ name: 'Dashboard' })
  } else {
    next()
  }
})

export default router
