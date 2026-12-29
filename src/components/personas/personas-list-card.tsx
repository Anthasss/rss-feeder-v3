import { Pencil, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import type { Persona } from '@/db/schema'
import { formatGmt8Timestamp } from '@/lib/date-time'

interface PersonasListCardProps {
  personas: Persona[]
  onAddClick: () => void
  onEditClick: (persona: Persona) => void
  onDeleteClick: (persona: Persona) => void
}

/**
 * Displays the saved Persona catalog with each Indonesian style description
 * and its creation and last-updated timestamps.
 */
export function PersonasListCard({
  personas,
  onAddClick,
  onEditClick,
  onDeleteClick,
}: PersonasListCardProps) {
  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>Persona Catalog</CardTitle>
          <CardDescription>
            {personas.length} {personas.length === 1 ? 'Persona' : 'Personas'}{' '}
            available for generating Saran.
          </CardDescription>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="default"
            size="sm"
            onClick={onAddClick}
          >
            <Plus className="h-3.5 w-3.5" />
            Add Persona
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {personas.length === 0 ? (
          <div className="border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            No personas in the catalog yet. Add a Persona before generating
            Saran.
          </div>
        ) : (
          <div className="overflow-x-auto border border-border">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-border bg-secondary/60 text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Description</th>
                  <th className="px-4 py-3 font-medium whitespace-nowrap">
                    Created
                  </th>
                  <th className="px-4 py-3 font-medium whitespace-nowrap">
                    Updated
                  </th>
                  <th className="px-4 py-3 text-right font-medium whitespace-nowrap">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {personas.map((persona) => (
                  <tr
                    key={persona.id}
                    className="bg-card transition-colors hover:bg-secondary/30"
                  >
                    <td className="px-4 py-3 align-top text-foreground">
                      {persona.description}
                    </td>
                    <td className="px-4 py-3 align-top font-mono text-xs text-muted-foreground whitespace-nowrap">
                      {formatGmt8Timestamp(persona.createdAt)}
                    </td>
                    <td className="px-4 py-3 align-top font-mono text-xs text-muted-foreground whitespace-nowrap">
                      {formatGmt8Timestamp(persona.updatedAt)}
                    </td>
                    <td className="px-4 py-3 text-right align-top">
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          aria-label={`Edit ${persona.description}`}
                          onClick={() => onEditClick(persona)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          aria-label={`Delete ${persona.description}`}
                          className="hover:border-destructive hover:text-destructive"
                          onClick={() => onDeleteClick(persona)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
