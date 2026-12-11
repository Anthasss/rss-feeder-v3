import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ExternalLinkIcon, FileTextIcon, CalendarIcon, Building2Icon, AwardIcon, HashIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { SintaPublication } from '@/db'

interface PublicationsSheetProps {
  author: {
    id: number
    name: string
    department: string
    sintaId: number
  } | null
  publications: SintaPublication[]
  isOpen: boolean
  onClose: () => void
  isLoading: boolean
}

export function PublicationsSheet({
  author,
  publications,
  isOpen,
  onClose,
  isLoading,
}: PublicationsSheetProps) {
  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className="w-full sm:max-w-2xl">
        <SheetHeader>
          {author ? (
            <>
              <SheetTitle className="flex items-center gap-2">
                <FileTextIcon className="h-5 w-5 text-primary" />
                Publications
              </SheetTitle>
              <SheetDescription className="flex items-center gap-2 text-sm">
                <span className="font-medium">{author.name}</span>
                <span className="text-muted-foreground">·</span>
                <span>{author.department}</span>
                <span className="text-muted-foreground">·</span>
                <span className="font-mono text-xs">SINTA ID: {author.sintaId}</span>
              </SheetDescription>
            </>
          ) : (
            <>
              <SheetTitle className="flex items-center gap-2">
                <FileTextIcon className="h-5 w-5 text-primary" />
                Publications
              </SheetTitle>
              <SheetDescription>Select an author to view their publications</SheetDescription>
            </>
          )}
        </SheetHeader>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {isLoading ? (
            <div className="flex items-center justify-center h-64 text-muted-foreground">
              Loading publications...
            </div>
          ) : author && publications.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-center text-muted-foreground">
              <FileTextIcon className="h-12 w-12 mb-4 opacity-50" />
              <p className="text-lg font-medium">No publications found</p>
              <p className="text-sm">
                This author has no associated publication records in the database.
              </p>
            </div>
          ) : author ? (
            <div className="space-y-3" role="list" aria-label="Publications">
              {publications.map((pub) => (
                <PublicationCard key={pub.id} publication={pub} />
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-64 text-center text-muted-foreground">
              <FileTextIcon className="h-12 w-12 mb-4 opacity-50" />
              <p className="text-lg font-medium">Select an author</p>
              <p className="text-sm">Click on an author row to view their publications</p>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}

interface PublicationCardProps {
  publication: SintaPublication
}

function PublicationCard({ publication }: PublicationCardProps) {
  const hasUrl = publication.url && publication.url.trim() !== ''

  return (
    <Card
      className={cn(
        'cursor-pointer transition-all hover:shadow-md',
        hasUrl ? 'hover:border-primary/50' : ''
      )}
      onClick={hasUrl ? () => window.open(publication.url!, '_blank', 'noopener,noreferrer') : undefined}
      role={hasUrl ? 'button' : 'listitem'}
      tabIndex={hasUrl ? 0 : undefined}
      onKeyDown={hasUrl ? (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          window.open(publication.url!, '_blank', 'noopener,noreferrer')
        }
      } : undefined}
    >
      <CardContent className="p-4">
        <div className="space-y-3">
          {/* Title */}
          <h4 className={cn(
            'font-medium text-foreground leading-tight',
            hasUrl ? 'text-primary hover:underline' : ''
          )}>
            {publication.title}
            {hasUrl && (
              <ExternalLinkIcon className="ml-1 inline-block h-3.5 w-3.5 opacity-60" aria-hidden="true" />
            )}
          </h4>

          {/* Meta information */}
          <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
            {publication.year && (
              <span className="flex items-center gap-1" title="Year">
                <CalendarIcon className="h-3.5 w-3.5" aria-hidden="true" />
                {publication.year}
              </span>
            )}
            {publication.venue && (
              <span className="flex items-center gap-1" title="Venue">
                <Building2Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {publication.venue}
              </span>
            )}
            {publication.quartile && (
              <Badge variant="secondary" className="gap-1">
                <AwardIcon className="h-3 w-3" aria-hidden="true" />
                {publication.quartile.toUpperCase()}
              </Badge>
            )}
            {publication.cited && (
              <span className="flex items-center gap-1" title="Citations">
                <HashIcon className="h-3.5 w-3.5" aria-hidden="true" />
                {publication.cited} citation{publication.cited !== '1' ? 's' : ''}
              </span>
            )}
            {publication.source && (
              <span className="text-xs px-2 py-0.5 bg-muted rounded">
                {publication.source}
              </span>
            )}
          </div>

          {/* External link indicator */}
          {hasUrl && (
            <div className="pt-2 border-t border-border">
              <span className="flex items-center gap-1 text-xs text-primary font-medium">
                <ExternalLinkIcon className="h-3 w-3" aria-hidden="true" />
                Click to open publication
              </span>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}