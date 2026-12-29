import * as React from 'react'
import type { Persona } from '@/db/schema'

/**
 * Manages the Personas page local catalog state synced from the route loader.
 */
export function usePersonasPage(initialPersonas: Persona[]) {
  const [personas, setPersonas] = React.useState<Persona[]>(initialPersonas)
  const [deletingPersona, setDeletingPersona] = React.useState<Persona | null>(
    null,
  )

  React.useEffect(() => {
    setPersonas(initialPersonas)
  }, [initialPersonas])

  const handlePersonaDeleted = React.useCallback((personaId: number) => {
    setPersonas((prev) => prev.filter((persona) => persona.id !== personaId))
  }, [])

  return {
    personas,
    setPersonas,
    deletingPersona,
    setDeletingPersona,
    handlePersonaDeleted,
  }
}
