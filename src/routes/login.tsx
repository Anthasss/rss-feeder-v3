// NOTE: Router
import { createFileRoute } from '@tanstack/react-router'

// NOTE: Icons
import { Rss } from 'lucide-react'

// NOTE: Components
import { LoginCard } from '@/components/login/login-card'
import { ThemeToggle } from '@/components/theme-toggle'

// NOTE: Hooks
import { useLoginForm } from '@/hooks/use-login-form'

export const Route = createFileRoute('/login')({
  component: LoginPage,
})

export function LoginPage() {
  const { password, setPassword, error, isSubmitting, handleSubmit } =
    useLoginForm()

  return (
    <div className="relative grid min-h-svh bg-background lg:grid-cols-2">
      <ThemeToggle className="absolute right-4 top-4 z-20 bg-card" />

      {/* NOTE: Brand cover, mirrored to the left column on large screens */}
      <div className="relative hidden overflow-hidden border-r border-border bg-card lg:flex lg:flex-col lg:justify-between lg:p-10">
        <div className="relative z-10 flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center bg-primary text-primary-foreground">
            <Rss className="h-5 w-5" />
          </span>
          <span className="text-sm font-semibold tracking-tight">
            RSS Collector
          </span>
        </div>

        <div className="relative z-10 max-w-sm">
          <h1 className="text-3xl font-semibold tracking-tight text-balance">
            Every feed, article, and fetch run in one place.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            Subscribe to sources, deduplicate stories, and triage what arrives
            without leaving the workspace.
          </p>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs uppercase tracking-widest text-muted-foreground">
          <span>Feeds</span>
          <span className="h-1 w-1 bg-primary" aria-hidden="true" />
          <span>Articles</span>
          <span className="h-1 w-1 bg-primary" aria-hidden="true" />
          <span>Fetch runs</span>
        </div>

        {/* NOTE: Concentric feed arcs from stacked Rss glyphs anchored bottom-left */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 -right-16 h-72 w-72"
        >
          <Rss
            className="absolute bottom-0 left-0 h-72 w-72 text-primary/10"
            strokeWidth={1}
          />
          <Rss
            className="absolute bottom-0 left-0 h-56 w-56 text-primary/15"
            strokeWidth={1}
          />
          <Rss
            className="absolute bottom-0 left-0 h-40 w-40 text-primary/20"
            strokeWidth={1}
          />
        </div>
      </div>

      {/* NOTE: Form column on the right */}
      <div className="flex flex-col">
        <div className="flex items-center gap-2.5 px-6 pt-6 lg:hidden">
          <span className="flex h-7 w-7 items-center justify-center bg-primary text-primary-foreground">
            <Rss className="h-4 w-4" />
          </span>
          <span className="text-sm font-semibold tracking-tight">
            RSS Collector
          </span>
        </div>

        <div className="flex flex-1 items-center justify-center p-6">
          <div className="w-full max-w-xs sm:max-w-sm">
            <LoginCard
              password={password}
              onPasswordChange={setPassword}
              error={error}
              isSubmitting={isSubmitting}
              onSubmit={handleSubmit}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
