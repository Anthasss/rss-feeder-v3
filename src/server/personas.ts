import { createServerFn } from '@tanstack/react-start'
import { PersonaValidationError } from '@/lib/persona-errors'
import { authMiddleware } from './auth'
import {
  assertPersonaDescriptionPayload,
  assertPositivePersonaId,
  createDrizzlePersonaRepository,
  createPersona,
  deletePersona,
  listPersonas,
  updatePersona,
  type CreatePersonaInput,
  type DeletePersonaInput,
  type UpdatePersonaInput,
} from './personas-core'

export const listPersonasFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .handler(async () => {
    return listPersonas({ repo: createDrizzlePersonaRepository() })
  })

export const createPersonaFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator((data: CreatePersonaInput) => ({
    description: assertPersonaDescriptionPayload(data),
  }))
  .handler(async ({ data }) => {
    return createPersona(data, { repo: createDrizzlePersonaRepository() })
  })

export const updatePersonaFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator((data: UpdatePersonaInput) => {
    const description = assertPersonaDescriptionPayload(data)
    return {
      id: assertPositivePersonaId(data?.id),
      description,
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
