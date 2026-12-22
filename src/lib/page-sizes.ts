/**
 * Browser-safe pagination constants shared by server cores and route UI.
 * Route modules must not import these from server cores: a runtime import of
 * any core module drags server-only dependencies into the client bundle.
 */
export const FETCH_RUNS_PAGE_SIZE = 25
export const SARAN_PAGE_SIZE = 25
export const TOPIC_RUNS_PAGE_SIZE = 25
export const SIMILARITY_RUNS_PAGE_SIZE = 25
export const SINTA_PUBLICATIONS_PAGE_SIZE = 25
