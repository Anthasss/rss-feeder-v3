import { Badge } from '@/components/ui/badge'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'

interface CountBadgeProps {
  count: number
  /** Full explanation shown in the tooltip, including the count. */
  label: string
}

/**
 * Formats the count explanation used by the badge tooltip, pluralizing the
 * noun and optionally appending a verb phrase.
 */
export function formatCountLabel(
  count: number,
  singular: string,
  options: { plural?: string; suffix?: string } = {},
): string {
  const { plural = `${singular}s`, suffix } = options
  const noun = count === 1 ? singular : plural
  return `${count} ${noun}${suffix ? ` ${suffix}` : ''}`
}

/**
 * Compact primary-colored count next to a search field. Shows only the number;
 * the explanation lives in a hover/focus tooltip.
 */
export function CountBadge({ count, label }: CountBadgeProps) {
  return (
    <TooltipProvider delayDuration={0}>
      <Tooltip>
        <TooltipTrigger asChild>
          <Badge
            tabIndex={0}
            aria-label={label}
            className="shrink-0 cursor-default font-mono"
          >
            {count}
          </Badge>
        </TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
