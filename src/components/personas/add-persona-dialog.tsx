import { Plus } from 'lucide-react'
import type { Persona } from '@/db/schema'
import { createPersonaFn } from '@/server/personas'
import { PersonaDescriptionDialog } from './persona-description-dialog'

interface AddPersonaDialogProps {
  open: boolean
  onClose: () => void
  onCreated: (persona: Persona) => void
}

/**
 * Modal dialog for adding a new Persona writing-style description.
 */
export function AddPersonaDialog({
  open,
  onClose,
  onCreated,
}: AddPersonaDialogProps) {
  return (
    <PersonaDescriptionDialog
      open={open}
      onClose={onClose}
      idPrefix="add-persona"
      title="Add Persona"
      subtitle="Enter an Indonesian writing-style description to add to the Persona catalog."
      submitLabel="Add Persona"
      submittingLabel="Adding Persona..."
      fallbackErrorMessage="Unable to add Persona. Please try again."
      submitIcon={<Plus className="h-4 w-4" />}
      onSubmit={async (description) => {
        const created = await createPersonaFn({ data: { description } })
        onCreated(created)
      }}
    />
  )
}
