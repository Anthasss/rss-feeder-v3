interface FeedFilterOption {
  id: number
  title: string
}

interface FeedFilterSelectProps {
  id: string
  value: string
  feeds: readonly FeedFilterOption[]
  onChange: (feedId: string) => void
  className?: string
}

/**
 * Shared Feed filter dropdown preserving consistent options and accessibility attributes.
 */
export function FeedFilterSelect({
  id,
  value,
  feeds,
  onChange,
  className,
}: FeedFilterSelectProps) {
  return (
    <select
      id={id}
      aria-label="Feed"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={className}
    >
      <option value="">All Feeds</option>
      {feeds.map((feed) => (
        <option key={feed.id} value={String(feed.id)}>
          {feed.title}
        </option>
      ))}
    </select>
  )
}
