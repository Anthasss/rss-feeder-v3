import { useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronsUpDown,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import type { Topic, TopicMethod } from '@/db/schema'
import { TOPIC_METHOD_ORDER } from '@/lib/topic-methods'

const METHOD_LABELS: Record<TopicMethod, string> = {
  lda: 'LDA',
  lda_ga: 'LDA + GA',
  full_llm: 'Full LLM',
}

type SortDirection = 'asc' | 'desc' | null

const NEXT_SORT_DIRECTION: Record<'default' | 'asc' | 'desc', SortDirection> = {
  default: 'asc',
  asc: 'desc',
  desc: null,
}

const ARIA_SORT: Record<'default' | 'asc' | 'desc', 'none' | 'ascending' | 'descending'> = {
  default: 'none',
  asc: 'ascending',
  desc: 'descending',
}

function sortTopics(topics: Topic[], direction: SortDirection): Topic[] {
  if (direction === null) return topics
  const factor = direction === 'asc' ? 1 : -1
  return [...topics].sort(
    (a, b) => (a.topicIndex - b.topicIndex) * factor,
  )
}

function formatCoherence(value: number | null): string {
  return value === null ? '—' : value.toFixed(3)
}

function formatDocCount(value: number | null): string {
  return value === null ? '—' : String(value)
}

function SortableTopicNumberHeader({
  direction,
  onSort,
}: {
  direction: SortDirection
  onSort: () => void
}) {
  const state = direction ?? 'default'
  const SortIcon =
    direction === 'asc'
      ? ArrowUp
      : direction === 'desc'
        ? ArrowDown
        : ChevronsUpDown

  return (
    <th aria-sort={ARIA_SORT[state]} className="px-3 py-2 font-medium">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="-ml-2 h-8 px-2 text-xs uppercase tracking-wider"
        onClick={onSort}
        aria-label="Sort by #"
      >
        #
        <SortIcon aria-hidden="true" />
      </Button>
    </th>
  )
}

export function TopicMethodSections({ topics }: { topics: Topic[] }) {
  const [sortDirection, setSortDirection] = useState<SortDirection>(null)

  const topicsByMethod = new Map<TopicMethod, Topic[]>(
    TOPIC_METHOD_ORDER.map((method) => [method, []]),
  )
  for (const topic of topics) {
    topicsByMethod.get(topic.method)?.push(topic)
  }

  const handleSort = () =>
    setSortDirection(
      (current) => NEXT_SORT_DIRECTION[current ?? 'default'],
    )

  return (
    <div className="space-y-4">
      {TOPIC_METHOD_ORDER.map((method) => {
        const methodTopics = sortTopics(
          topicsByMethod.get(method) ?? [],
          sortDirection,
        )
        const label = METHOD_LABELS[method]

        return (
          <Collapsible key={method} defaultOpen>
            <Card role="region" aria-label={`${label} topics`}>
              <CardHeader className="sticky top-12 z-10 border-b border-border bg-card p-0 lg:top-0">
                <h2 className="text-sm font-semibold leading-none tracking-tight">
                  <CollapsibleTrigger className="group flex w-full cursor-pointer items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
                    <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                      <span>{label}</span>{' '}
                      <span className="text-xs font-normal text-muted-foreground">
                        {methodTopics.length}{' '}
                        {methodTopics.length === 1 ? 'topic' : 'topics'}
                      </span>
                    </span>
                    <ChevronDown
                      aria-hidden="true"
                      className="h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-180"
                    />
                  </CollapsibleTrigger>
                </h2>
              </CardHeader>

              <CollapsibleContent>
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-border bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
                          <SortableTopicNumberHeader
                            direction={sortDirection}
                            onSort={handleSort}
                          />
                          <th className="px-3 py-2 font-medium">Label</th>
                          <th className="px-3 py-2 font-medium">
                            Interpretation
                          </th>
                          <th className="px-3 py-2 font-medium">Keywords</th>
                          <th className="px-3 py-2 font-medium">Coherence</th>
                          <th className="px-3 py-2 font-medium">Docs</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {methodTopics.length === 0 ? (
                          <tr>
                            <td
                              colSpan={6}
                              className="px-3 py-3 text-sm text-muted-foreground"
                            >
                              No topics for this method.
                            </td>
                          </tr>
                        ) : (
                          methodTopics.map((topic) => (
                            <tr key={topic.id}>
                              <td className="px-3 py-2 font-mono text-xs">
                                {topic.topicIndex}
                              </td>
                              <td className="px-3 py-2 font-medium">
                                {topic.label}
                              </td>
                              <td className="max-w-md whitespace-pre-wrap px-3 py-2 text-muted-foreground">
                                {topic.interpretation}
                              </td>
                              <td className="px-3 py-2">
                                <div className="flex flex-wrap gap-1">
                                  {topic.keywords.map((keyword) => (
                                    <Badge key={keyword} variant="outline">
                                      {keyword}
                                    </Badge>
                                  ))}
                                </div>
                              </td>
                              <td className="px-3 py-2 font-mono text-xs">
                                {formatCoherence(topic.coherenceScore)}
                              </td>
                              <td className="px-3 py-2 font-mono text-xs">
                                {formatDocCount(topic.docCount)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </CollapsibleContent>
            </Card>
          </Collapsible>
        )
      })}
    </div>
  )
}
