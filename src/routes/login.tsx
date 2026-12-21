// NOTE: Router
import { createFileRoute } from '@tanstack/react-router'

// NOTE: Components
import { LoginCard } from '@/components/login/login-card'

// NOTE: Hooks
import { useLoginForm } from '@/hooks/use-login-form'

export const Route = createFileRoute('/login')({
  component: LoginPage,
})

export function LoginPage() {
  const { password, setPassword, error, isSubmitting, handleSubmit } =
    useLoginForm()

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md items-center justify-center">
      {/* NOTE: Workspace login card centered on the page */}
      <LoginCard
        password={password}
        onPasswordChange={setPassword}
        error={error}
        isSubmitting={isSubmitting}
        onSubmit={handleSubmit}
      />
    </div>
  )
}
