import * as React from 'react'
import type { Persona } from '@/db/schema'

/**
 * Manages the Personas page local catalog state synced from the route loader
 * along with the Add Persona dialog state.
 */
export function usePersonasPage(initialPersonas: Persona[]) {
  const [personas, setPersonas] = React.useState<Persona[]>(initialPersonas)
  const [isAddOpen, setIsAddOpen] = React.useState(false)

  React.useEffect(() => {
    setPersonas(initialPersonas)
  }, [initialPersonas])

  const openAddDialog = React.useCallback(() => setIsAddOpen(true), [])
  const closeAddDialog = React.useCallback(() => setIsAddOpen(false), [])

  const handlePersonaCreated = React.useCallback((created: Persona) => {
    setPersonas((prev) =>
      [...prev, created].sort((a, b) => a.id - b.id),
    )
  }, [])

  return {
    personas,
    setPersonas,
    isAddOpen,
    openAddDialog,
    closeAddDialog,
    handlePersonaCreated,
  }
}
