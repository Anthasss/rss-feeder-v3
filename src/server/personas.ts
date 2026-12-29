import { createServerFn } from '@tanstack/react-start'
import { PersonaValidationError } from '@/lib/persona-errors'
import { authMiddleware } from './auth'
import {
  createDrizzlePersonaRepository,
  createPersona,
  deletePersona,
  listPersonas,
  updatePersona,
  type CreatePersonaInput,
  type DeletePersonaInput,
  type UpdatePersonaInput,
} from './personas-core'

function assertPositivePersonaId(id: unknown): number {
  if (typeof id !== 'number' || !Number.isInteger(id) || id <= 0) {
    throw new PersonaValidationError('Persona id must be a positive integer.')
  }
  return id
}

export const listPersonasFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .handler(async () => {
    return listPersonas({ repo: createDrizzlePersonaRepository() })
  })

export const createPersonaFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator((data: CreatePersonaInput) => {
    if (!data || typeof data !== 'object' || typeof data.description !== 'string') {
      throw new PersonaValidationError('Persona description must be a string.')
    }
    return {
      description: data.description,
    }
  })
  .handler(async ({ data }) => {
    return createPersona(data, { repo: createDrizzlePersonaRepository() })
  })

export const updatePersonaFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator((data: UpdatePersonaInput) => {
    if (!data || typeof data !== 'object' || typeof data.description !== 'string') {
      throw new PersonaValidationError('Persona description must be a string.')
    }
    return {
      id: assertPositivePersonaId(data.id),
      description: data.description,
    }
  })
  .handler(async ({ data }) => {
    return updatePersona(data, { repo: createDrizzlePersonaRepository() })
  })

export const deletePersonaFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator((data: DeletePersonaInput) => {
    if (!data || typeof data !== 'object') {
      throw new PersonaValidationError('Invalid delete payload.')
    }
    return {
      id: assertPositivePersonaId(data.id),
    }
  })
  .handler(async ({ data }) => {
    return deletePersona(data, { repo: createDrizzlePersonaRepository() })
  })
