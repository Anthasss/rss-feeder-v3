import * as React from 'react'
import { useNavigate, useRouter } from '@tanstack/react-router'
import { loginFn } from '@/server/auth'

/**
 * Manages the workspace login form: password input, submission state, and
 * post-login navigation.
 */
export function useLoginForm() {
  const navigate = useNavigate()
  const router = useRouter()
  const [password, setPassword] = React.useState('')
  const [error, setError] = React.useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = React.useState(false)

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setIsSubmitting(true)

    try {
      const result = await loginFn({ data: { password } })
      if (!result.ok) {
        setError(result.error)
        return
      }

      await router.invalidate()
      await navigate({ to: '/' })
    } catch {
      setError('Unable to verify password. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return {
    password,
    setPassword,
    error,
    isSubmitting,
    handleSubmit,
  }
}
