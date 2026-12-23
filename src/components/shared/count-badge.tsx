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
