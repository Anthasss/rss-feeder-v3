export const MAX_PERSONA_DESCRIPTION_LENGTH = 500

/**
 * Browser-safe error type shared by Persona server functions (validators run
 * on the client too), UI validation, and the server core.
 */
export class PersonaValidationError extends Error {
  readonly statusCode = 400

  constructor(message: string) {
    super(message)
    this.name = 'PersonaValidationError'
  }
}

/**
 * Trims a Persona description and returns a validation error message when it
 * is empty or exceeds the 500-character limit, or `null` when valid.
 */
export function validatePersonaDescription(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) {
    return 'Persona description is required.'
  }
  if (trimmed.length > MAX_PERSONA_DESCRIPTION_LENGTH) {
    return `Persona description must be at most ${MAX_PERSONA_DESCRIPTION_LENGTH} characters.`
  }
  return null
}
