import { Select } from '@/components/ui/select'

export interface FeedOption {
  id: number
  title: string
}

interface FeedFilterSelectProps {
  id: string
  value: string
  feeds: readonly FeedOption[]
  onChange: (feedId: string) => void
  size?: 'default' | 'sm'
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
  size = 'sm',
  className,
}: FeedFilterSelectProps) {
  return (
    <Select
      id={id}
      size={size}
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
    </Select>
  )
}
