import { createFileRoute } from '@tanstack/react-router'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

export const Route = createFileRoute('/articles')({
  component: ArticlesPage,
})

function ArticlesPage() {
  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-4">
        <h1 className="text-2xl font-semibold tracking-tight">Articles</h1>
        <p className="text-sm text-muted-foreground">
          Search, filter, and inspect collected Articles from your Feeds.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Collected Articles</CardTitle>
          <CardDescription>
            No Articles collected yet. Articles will appear here after a Fetch
            Run.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Use keyword search, Feed filters, and date ranges to browse Articles.
        </CardContent>
      </Card>
    </div>
  )
}
