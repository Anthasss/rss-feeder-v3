/**
 * Browser-safe error type shared by Feed server functions (validators run on
 * the client too) and their server core. Kept free of server-only imports.
 */
export class FeedValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'FeedValidationError'
  }
}
