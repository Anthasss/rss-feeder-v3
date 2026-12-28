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
}

/**
 * Displays the saved Persona catalog with each Indonesian style description
 * and its creation and last-updated timestamps.
 */
export function PersonasListCard({ personas }: PersonasListCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Persona Catalog</CardTitle>
        <CardDescription>
          {personas.length} {personas.length === 1 ? 'Persona' : 'Personas'}{' '}
          available for generating Saran.
        </CardDescription>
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
