import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mockNavigate = vi.fn()
const mockInvalidate = vi.fn()
const mockLoginFn = vi.fn()

vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (opts: { component: React.ComponentType }) => opts,
  useNavigate: () => mockNavigate,
  useRouter: () => ({ invalidate: mockInvalidate }),
}))

vi.mock('@/server/auth', () => ({
  loginFn: (args: { data: { password: string } }) => mockLoginFn(args),
}))

import { ThemeProvider } from '@/components/theme-provider'
import { LoginPage } from './login'

describe('LoginPage', () => {
  beforeEach(() => {
    mockNavigate.mockReset()
    mockInvalidate.mockReset()
    mockLoginFn.mockReset()
    mockInvalidate.mockResolvedValue(undefined)
    mockNavigate.mockResolvedValue(undefined)
  })

  afterEach(() => {
    cleanup()
  })

  it('submits the password and redirects to / on success', async () => {
    mockLoginFn.mockResolvedValue({ ok: true })

    render(
      <ThemeProvider>
        <LoginPage />
      </ThemeProvider>,
    )

    const input = screen.getByLabelText(/password/i)
    fireEvent.change(input, { target: { value: 'sretomorozsk' } })
    fireEvent.click(screen.getByRole('button', { name: /unlock workspace/i }))

    await waitFor(() => {
      expect(mockLoginFn).toHaveBeenCalledWith({
        data: { password: 'sretomorozsk' },
      })
    })
    await waitFor(() => {
      expect(mockInvalidate).toHaveBeenCalled()
      expect(mockNavigate).toHaveBeenCalledWith({ to: '/' })
    })
  })

  it('displays a validation error on incorrect password without redirecting', async () => {
    mockLoginFn.mockResolvedValue({
      ok: false,
      error: 'Invalid workspace password.',
    })

    render(
      <ThemeProvider>
        <LoginPage />
      </ThemeProvider>,
    )

    const input = screen.getByLabelText(/password/i)
    fireEvent.change(input, { target: { value: 'wrong' } })
    fireEvent.click(screen.getByRole('button', { name: /unlock workspace/i }))

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Invalid workspace password.',
      )
    })
    expect(mockNavigate).not.toHaveBeenCalled()
  })
})
