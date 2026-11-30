import { createFileRoute } from '@tanstack/react-router'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

export const Route = createFileRoute('/history')({
  component: HistoryPage,
})

function HistoryPage() {
  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-4">
        <h1 className="text-2xl font-semibold tracking-tight">History</h1>
        <p className="text-sm text-muted-foreground">
          Audit manual and scheduled Fetch Runs, timings, and Article counts.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Fetch Runs</CardTitle>
          <CardDescription>
            No Fetch Runs recorded yet. Execution logs will appear here.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Filter Fetch Runs by Feed, status, and date range to troubleshoot
          collection.
        </CardContent>
      </Card>
    </div>
  )
}
