import { createFileRoute } from '@tanstack/react-router'
import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

export const Route = createFileRoute('/')({
  component: DashboardPage,
})

function DashboardPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            Overview of subscribed Feeds, collected Articles, and recent Fetch
            Runs.
          </p>
        </div>
        <Badge variant="default">Workspace Ready</Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader>
            <CardDescription>Total Feeds</CardDescription>
            <CardTitle className="text-3xl font-mono">0</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Active and disabled RSS/Atom Feeds
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription>Collected Articles</CardDescription>
            <CardTitle className="text-3xl font-mono">0</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Unique Articles stored across Feeds
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription>Recent Fetch Runs</CardDescription>
            <CardTitle className="text-3xl font-mono">0</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Manual and scheduled Fetch Run executions
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
