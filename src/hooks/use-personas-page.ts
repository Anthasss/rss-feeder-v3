import * as React from 'react'
import type { Persona } from '@/db/schema'

/**
 * Manages the Personas page local catalog state synced from the route loader
 * along with the Add, Edit, and Delete Persona dialog states.
 */
export function usePersonasPage(initialPersonas: Persona[]) {
  const [personas, setPersonas] = React.useState<Persona[]>(initialPersonas)
  const [isAddOpen, setIsAddOpen] = React.useState(false)
  const [editingPersona, setEditingPersona] = React.useState<Persona | null>(
    null,
  )
  const [deletingPersona, setDeletingPersona] = React.useState<Persona | null>(
    null,
  )

  React.useEffect(() => {
    setPersonas(initialPersonas)
  }, [initialPersonas])

  const openAddDialog = React.useCallback(() => setIsAddOpen(true), [])
  const closeAddDialog = React.useCallback(() => setIsAddOpen(false), [])

  const openEditDialog = React.useCallback((persona: Persona) => {
    setEditingPersona(persona)
  }, [])
  const closeEditDialog = React.useCallback(() => {
    setEditingPersona(null)
  }, [])

  const handlePersonaCreated = React.useCallback((created: Persona) => {
    setPersonas((prev) =>
      [...prev, created].sort((a, b) => a.id - b.id),
    )
  }, [])

  const handlePersonaUpdated = React.useCallback((updated: Persona) => {
    setPersonas((prev) =>
      prev.map((persona) => (persona.id === updated.id ? updated : persona)),
    )
  }, [])

  const handlePersonaDeleted = React.useCallback((personaId: number) => {
    setPersonas((prev) => prev.filter((persona) => persona.id !== personaId))
  }, [])

  return {
    personas,
    setPersonas,
    isAddOpen,
    openAddDialog,
    closeAddDialog,
    handlePersonaCreated,
    editingPersona,
    openEditDialog,
    closeEditDialog,
    handlePersonaUpdated,
    deletingPersona,
    setDeletingPersona,
    handlePersonaDeleted,
  }
}
