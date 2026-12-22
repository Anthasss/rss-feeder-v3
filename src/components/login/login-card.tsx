import type * as React from 'react'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'

interface LoginCardProps {
  password: string
  onPasswordChange: (value: string) => void
  error: string | null
  isSubmitting: boolean
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void
}

/**
 * Workspace password form: heading, a single password field, and submit.
 */
export function LoginCard({
  password,
  onPasswordChange,
  error,
  isSubmitting,
  onSubmit,
}: LoginCardProps) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-xl font-semibold tracking-tight">
          Workspace login
        </h1>
        <p className="text-sm text-balance text-muted-foreground">
          Enter the workspace password to open your feeds, articles, and fetch
          runs.
        </p>
      </div>

      <form className="flex flex-col gap-5" onSubmit={onSubmit} noValidate>
        <Field>
          <FieldLabel htmlFor="workspace-password">Password</FieldLabel>
          <Input
            id="workspace-password"
            name="password"
            type="password"
            autoComplete="current-password"
            autoFocus
            value={password}
            onChange={(e) => onPasswordChange(e.target.value)}
            placeholder="••••••••"
            disabled={isSubmitting}
            aria-invalid={error ? true : undefined}
          />
          {error && <FieldError>{error}</FieldError>}
        </Field>

        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? 'Unlocking...' : 'Unlock workspace'}
        </Button>
      </form>
    </div>
  )
}
