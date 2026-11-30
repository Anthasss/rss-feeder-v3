import { createFileRoute } from '@tanstack/react-router'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

export const Route = createFileRoute('/feeds')({
  component: FeedsPage,
})

function FeedsPage() {
  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-4">
        <h1 className="text-2xl font-semibold tracking-tight">Feeds</h1>
        <p className="text-sm text-muted-foreground">
          Subscribe to RSS and Atom Feeds, manage active status, and trigger
          manual fetches.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Configured Feeds</CardTitle>
          <CardDescription>
            No Feeds added yet. Feed management will appear here.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Add an RSS or Atom Feed URL to start collecting Articles.
        </CardContent>
      </Card>
    </div>
  )
}
