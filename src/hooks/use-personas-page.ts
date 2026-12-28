import * as React from 'react'
import type { Persona } from '@/db/schema'

/**
 * Manages the Personas page local catalog state synced from the route loader.
 */
export function usePersonasPage(initialPersonas: Persona[]) {
  const [personas, setPersonas] = React.useState<Persona[]>(initialPersonas)

  React.useEffect(() => {
    setPersonas(initialPersonas)
  }, [initialPersonas])

  return {
    personas,
    setPersonas,
  }
}
