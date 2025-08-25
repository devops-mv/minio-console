import { reactive } from 'vue'

export interface ConfirmationOptions {
  message: string
  title?: string
  confirmButtonText?: string
  cancelButtonText?: string
}

interface ConfirmationState {
  isOpen: boolean
  message: string
  title: string
  confirmButtonText: string
  cancelButtonText: string
  resolve: ((value: boolean) => void) | null
}

// Global confirmation state
const confirmationState = reactive<ConfirmationState>({
  isOpen: false,
  message: '',
  title: 'Are you sure?',
  confirmButtonText: 'Confirm',
  cancelButtonText: 'Cancel',
  resolve: null
})

/**
 * Show a confirmation dialog
 * @param options Confirmation options with message (required) and optional title, confirmButtonText, cancelButtonText
 * @returns Promise<boolean> - true if confirmed, false if cancelled
 */
export const showConfirmation = (options: ConfirmationOptions): Promise<boolean> => {
  return new Promise((resolve) => {
    confirmationState.isOpen = true
    confirmationState.message = options.message
    confirmationState.title = options.title || 'Are you sure?'
    confirmationState.confirmButtonText = options.confirmButtonText || 'Confirm'
    confirmationState.cancelButtonText = options.cancelButtonText || 'Cancel'
    confirmationState.resolve = resolve
  })
}

/**
 * Handle confirmation action
 */
export const handleConfirm = () => {
  if (confirmationState.resolve) {
    confirmationState.resolve(true)
  }
  closeConfirmation()
}

/**
 * Handle cancel action
 */
export const handleCancel = () => {
  if (confirmationState.resolve) {
    confirmationState.resolve(false)
  }
  closeConfirmation()
}

/**
 * Close the confirmation dialog
 */
export const closeConfirmation = () => {
  confirmationState.isOpen = false
  confirmationState.resolve = null
}

/**
 * Get the current confirmation state (for use in components)
 */
export const useConfirmation = () => {
  return {
    confirmationState: confirmationState,
    showConfirmation,
    handleConfirm,
    handleCancel
  }
}
