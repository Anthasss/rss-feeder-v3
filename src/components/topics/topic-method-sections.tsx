import { useState } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronDown } from 'lucide-react'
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

type SortKey = 'topicIndex' | 'coherenceScore' | 'docCount'
type SortDirection = 'asc' | 'desc'
type SortState = { key: SortKey; direction: SortDirection } | null

// The first click on # sorts ascending, while score columns start highest-first.
const FIRST_SORT_DIRECTION: Record<SortKey, SortDirection> = {
  topicIndex: 'asc',
  coherenceScore: 'desc',
  docCount: 'desc',
}

// Restoring the default means sorting by # ascending, not the input order.
const DEFAULT_SORT: SortState = { key: 'topicIndex', direction: 'asc' }

const SORT_ICON: Record<SortDirection, typeof ArrowUp> = {
  asc: ArrowUp,
  desc: ArrowDown,
}

const ARIA_SORT: Record<SortDirection, 'ascending' | 'descending'> = {
  asc: 'ascending',
  desc: 'descending',
}

function nextSortState(current: SortState, key: SortKey): SortState {
  if (current === null || current.key !== key) {
    return { key, direction: FIRST_SORT_DIRECTION[key] }
  }
  if (current.direction === FIRST_SORT_DIRECTION[key]) {
    return { key, direction: current.direction === 'asc' ? 'desc' : 'asc' }
  }
  return DEFAULT_SORT
}

const byTopicIndex = (a: Topic, b: Topic) => a.topicIndex - b.topicIndex

function sortTopics(topics: Topic[], sort: SortState): Topic[] {
  if (sort === null) return topics
  const factor = sort.direction === 'asc' ? 1 : -1
  return [...topics].sort((a, b) => {
    const aValue = a[sort.key]
    const bValue = b[sort.key]
    // Missing values always sit last, whichever direction is active.
    if (aValue === null && bValue === null) return byTopicIndex(a, b)
    if (aValue === null) return 1
    if (bValue === null) return -1
    const difference = (aValue - bValue) * factor
    return difference !== 0 ? difference : byTopicIndex(a, b)
  })
}

function formatCoherence(value: number | null): string {
  return value === null ? '—' : value.toFixed(3)
}

function formatDocCount(value: number | null): string {
  return value === null ? '—' : String(value)
}

type SortControl = {
  sort: SortState
  onSort: (key: SortKey) => void
}

function SortableHeader({
  label,
  sortKey,
  sorting: { sort, onSort },
}: {
  label: string
  sortKey: SortKey
  sorting: SortControl
}) {
  const direction = sort?.key === sortKey ? sort.direction : null
  const SortIcon = direction === null ? ArrowUpDown : SORT_ICON[direction]

  return (
    <th
      aria-sort={direction === null ? 'none' : ARIA_SORT[direction]}
      className="px-3 py-2 font-medium"
    >
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="-ml-2 h-8 px-2 text-xs uppercase tracking-wider"
        onClick={() => onSort(sortKey)}
        aria-label={`Sort by ${label}`}
      >
        {label}
        <SortIcon aria-hidden="true" />
      </Button>
    </th>
  )
}

export function TopicMethodSections({ topics }: { topics: Topic[] }) {
  const [sort, setSort] = useState<SortState>(null)

  const topicsByMethod = new Map<TopicMethod, Topic[]>(
    TOPIC_METHOD_ORDER.map((method) => [method, []]),
  )
  for (const topic of topics) {
    topicsByMethod.get(topic.method)?.push(topic)
  }

  const sorting: SortControl = {
    sort,
    onSort: (key) => setSort((current) => nextSortState(current, key)),
  }

  return (
    <div className="space-y-4">
      {TOPIC_METHOD_ORDER.map((method) => {
        const methodTopics = sortTopics(
          topicsByMethod.get(method) ?? [],
          sort,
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
                          <SortableHeader
                            label="#"
                            sortKey="topicIndex"
                            sorting={sorting}
                          />
                          <th className="px-3 py-2 font-medium">Label</th>
                          <th className="px-3 py-2 font-medium">
                            Interpretation
                          </th>
                          <th className="px-3 py-2 font-medium">Keywords</th>
                          <SortableHeader
                            label="Coherence"
                            sortKey="coherenceScore"
                            sorting={sorting}
                          />
                          <SortableHeader
                            label="Docs"
                            sortKey="docCount"
                            sorting={sorting}
                          />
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
