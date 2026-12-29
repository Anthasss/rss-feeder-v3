// NOTE: Router
import { createFileRoute } from '@tanstack/react-router'

// NOTE: Components
import { DeletePersonaDialog } from '@/components/personas/delete-persona-dialog'
import { PersonasListCard } from '@/components/personas/personas-list-card'

// NOTE: Hooks
import { usePersonasPage } from '@/hooks/use-personas-page'

// NOTE: Libraries, server functions & types
import type { Persona } from '@/db/schema'
import { listPersonasFn } from '@/server/personas'

export const Route = createFileRoute('/personas')({
  loader: async () => {
    const personas = await listPersonasFn()
    return { personas }
  },
  component: PersonasRouteComponent,
})

function PersonasRouteComponent() {
  const { personas } = Route.useLoaderData()
  return <PersonasPage initialPersonas={personas} />
}

interface PersonasPageProps {
  initialPersonas?: Persona[]
}

/**
 * Top-level Personas page composing the Persona catalog list card and dialogs.
 */
export function PersonasPage({ initialPersonas = [] }: PersonasPageProps) {
  const {
    personas,
    deletingPersona,
    setDeletingPersona,
    handlePersonaDeleted,
  } = usePersonasPage(initialPersonas)

  return (
    <>
      <PersonasListCard
        personas={personas}
        onDeleteClick={setDeletingPersona}
      />
      <DeletePersonaDialog
        persona={deletingPersona}
        onClose={() => setDeletingPersona(null)}
        onDeleted={handlePersonaDeleted}
      />
    </>
  )
}
