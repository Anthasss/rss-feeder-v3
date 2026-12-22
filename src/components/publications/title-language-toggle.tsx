import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { TitleLanguage } from '@/lib/publication-title'

const TITLE_LANGUAGE_OPTIONS: Array<{
  value: TitleLanguage
  label: string
}> = [
  { value: 'original', label: 'Original' },
  { value: 'indonesian', label: 'Indonesian' },
  { value: 'english', label: 'English' },
]

interface TitleLanguageToggleProps {
  value: TitleLanguage
  onChange: (value: TitleLanguage) => void
}

/**
 * Page-level Title Language switch. It only changes how already-loaded rows
 * are displayed; it never triggers a request.
 */
export function TitleLanguageToggle({
  value,
  onChange,
}: TitleLanguageToggleProps) {
  return (
    <ToggleGroup
      type="single"
      value={value}
      onValueChange={(next) => {
        if (next) onChange(next as TitleLanguage)
      }}
      variant="outline"
      size="sm"
      aria-label="Title language"
    >
      {TITLE_LANGUAGE_OPTIONS.map((option) => (
        <ToggleGroupItem key={option.value} value={option.value}>
          {option.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
