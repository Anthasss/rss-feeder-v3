import type { Persona } from '@/db/schema'
import { updatePersonaFn } from '@/server/personas'
import { PersonaDescriptionDialog } from './persona-description-dialog'

interface EditPersonaDialogProps {
  persona: Persona | null
  onClose: () => void
  onUpdated: (persona: Persona) => void
}

/**
 * Modal dialog for editing an existing Persona writing-style description.
 */
export function EditPersonaDialog({
  persona,
  onClose,
  onUpdated,
}: EditPersonaDialogProps) {
  return (
    <PersonaDescriptionDialog
      open={persona !== null}
      onClose={onClose}
      idPrefix="edit-persona"
      title="Edit Persona"
      subtitle="Update this Indonesian writing-style description in the Persona catalog."
      submitLabel="Save Changes"
      submittingLabel="Saving..."
      fallbackErrorMessage="Unable to update Persona. Please try again."
      initialDescription={persona?.description ?? ''}
      onSubmit={async (description) => {
        if (!persona) return
        const updated = await updatePersonaFn({
          data: { id: persona.id, description },
        })
        onUpdated(updated)
      }}
    />
  )
}
