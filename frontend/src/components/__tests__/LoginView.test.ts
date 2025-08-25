import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createRouter, createWebHistory } from 'vue-router'
import { createPinia } from 'pinia'
import LoginView from '../../views/LoginView.vue'
import { useAuthStore } from '../../stores/auth'

// Mock vue-toastification
vi.mock('vue-toastification', () => ({
  useToast: () => ({
    success: vi.fn(),
    error: vi.fn()
  })
}))

// Create a test router
const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', component: { template: '<div>Home</div>' } },
    { path: '/login', component: LoginView }
  ]
})

describe('LoginView', () => {
  let wrapper: any
  let pinia: any

  beforeEach(() => {
    pinia = createPinia()
    wrapper = mount(LoginView, {
      global: {
        plugins: [router, pinia]
      }
    })
  })

  it('renders login form', () => {
    expect(wrapper.find('h2').text()).toBe('MinIO Console')
    expect(wrapper.find('input[name="accessKey"]').exists()).toBe(true)
    expect(wrapper.find('input[name="secretKey"]').exists()).toBe(true)
    expect(wrapper.find('button[type="submit"]').exists()).toBe(true)
  })

  it('displays default credentials hint', () => {
    expect(wrapper.text()).toContain('Default credentials: minioadmin / minioadmin')
  })

  it('validates required fields', async () => {
    const submitButton = wrapper.find('button[type="submit"]')
    expect(submitButton.attributes('disabled')).toBeDefined()

    // Fill in access key only
    await wrapper.find('input[name="accessKey"]').setValue('testuser')
    expect(submitButton.attributes('disabled')).toBeDefined()

    // Fill in both fields
    await wrapper.find('input[name="secretKey"]').setValue('testpass')
    expect(submitButton.attributes('disabled')).toBeUndefined()
  })

  it('calls login when form is submitted', async () => {
    const authStore = useAuthStore()
    const loginSpy = vi.spyOn(authStore, 'login').mockResolvedValue()

    await wrapper.find('input[name="accessKey"]').setValue('testuser')
    await wrapper.find('input[name="secretKey"]').setValue('testpass')
    await wrapper.find('form').trigger('submit.prevent')

    expect(loginSpy).toHaveBeenCalledWith({
      accessKey: 'testuser',
      secretKey: 'testpass'
    })
  })

  it('shows loading state during login', async () => {
    const authStore = useAuthStore()
    vi.spyOn(authStore, 'login').mockImplementation(() => new Promise(() => {})) // Never resolves

    await wrapper.find('input[name="accessKey"]').setValue('testuser')
    await wrapper.find('input[name="secretKey"]').setValue('testpass')
    await wrapper.find('form').trigger('submit.prevent')

    await wrapper.vm.$nextTick()
    expect(wrapper.find('button[type="submit"]').text()).toBe('Signing in...')
    expect(wrapper.find('button[type="submit"]').attributes('disabled')).toBeDefined()
  })
})
