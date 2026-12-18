import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'
import type { Topic } from '@/db/schema'

const chartConfig = {
  lda: {
    label: 'LDA',
    color: 'var(--chart-1)',
  },
  gain: {
    label: 'GA gain',
    color: 'var(--chart-2)',
  },
} satisfies ChartConfig

export interface TopicCoherenceRow {
  topic: string
  lda: number | null
  gain: number | null
}

interface RawCoherenceRow {
  topic: string
  lda: number | null
  lda_ga: number | null
}

/**
 * Builds one row per topic index with the LDA coherence (CV) score and the
 * gain from GA over it, so the stacked bar totals the LDA + GA score. Topic
 * methods other than LDA and LDA + GA are ignored.
 */
export function buildTopicCoherenceData(
  topics: Topic[],
): TopicCoherenceRow[] {
  const rowsByIndex = new Map<number, RawCoherenceRow>()

  for (const topic of topics) {
    if (topic.method !== 'lda' && topic.method !== 'lda_ga') {
      continue
    }

    const row = rowsByIndex.get(topic.topicIndex) ?? {
      topic: `T${topic.topicIndex}`,
      lda: null,
      lda_ga: null,
    }
    if (topic.method === 'lda') {
      row.lda = topic.coherenceScore
    } else {
      row.lda_ga = topic.coherenceScore
    }
    rowsByIndex.set(topic.topicIndex, row)
  }

  return [...rowsByIndex.entries()]
    .sort(([a], [b]) => a - b)
    .map(([, row]) => ({
      topic: row.topic,
      lda: row.lda,
      gain:
        row.lda_ga === null
          ? null
          : row.lda_ga - (row.lda ?? 0),
    }))
}

function formatCoherence(value: unknown): string {
  return typeof value === 'number' ? value.toFixed(3) : '—'
}

export function TopicCoherenceChart({ topics }: { topics: Topic[] }) {
  const rows = buildTopicCoherenceData(topics)
  const hasScores = rows.some(
    (row) => row.lda !== null || row.gain !== null,
  )

  return (
    <section
      aria-labelledby="topic-coherence-chart-title"
      className="space-y-3 border-t border-border pt-4"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="topic-coherence-chart-title" className="text-sm font-semibold">
          Topic Coherence (CV)
        </h2>
        <span className="text-xs text-muted-foreground">LDA vs LDA + GA</span>
      </div>

      {!hasScores ? (
        <p className="text-sm text-muted-foreground">
          No coherence scores recorded for LDA or LDA + GA.
        </p>
      ) : (
        <ChartContainer
          config={chartConfig}
          aria-label="Stacked bar chart of LDA coherence with the GA gain on top per topic"
          className="aspect-auto h-[240px] w-full"
        >
          <BarChart
            accessibilityLayer
            data={rows}
            stackOffset="sign"
            margin={{ top: 8, right: 4, left: 4 }}
          >
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="topic"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              interval="preserveStartEnd"
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              width={40}
            />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  formatter={(value, name, item) => {
                    const row = item?.payload as
                      | TopicCoherenceRow
                      | undefined
                    const total =
                      name === 'gain' && typeof value === 'number'
                        ? (row?.lda ?? 0) + value
                        : null

                    return (
                      <div className="grid gap-1">
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="text-muted-foreground">
                            {chartConfig[name as keyof typeof chartConfig]
                              ?.label ?? name}
                          </span>
                          <span className="font-mono font-medium tabular-nums text-foreground">
                            {formatCoherence(value)}
                          </span>
                        </div>
                        {total !== null && (
                          <div className="flex w-full items-center justify-between gap-2">
                            <span className="text-muted-foreground">
                              LDA + GA
                            </span>
                            <span className="font-mono font-medium tabular-nums text-foreground">
                              {formatCoherence(total)}
                            </span>
                          </div>
                        )}
                      </div>
                    )
                  }}
                />
              }
            />
            <ChartLegend content={<ChartLegendContent />} />
            <Bar dataKey="lda" stackId="cv" fill="var(--color-lda)" />
            <Bar
              dataKey="gain"
              stackId="cv"
              fill="var(--color-gain)"
              radius={[2, 2, 0, 0]}
            />
          </BarChart>
        </ChartContainer>
      )}
    </section>
  )
}
