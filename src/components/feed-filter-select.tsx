export interface FeedFilterOption {
  id: number
  title: string
}

export interface FeedFilterSelectProps {
  id: string
  value: string
  feeds: readonly FeedFilterOption[]
  onChange: (feedId: string) => void
  className?: string
  ariaLabel?: string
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
  ariaLabel = 'Feed',
}: FeedFilterSelectProps) {
  return (
    <select
      id={id}
      aria-label={ariaLabel}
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
