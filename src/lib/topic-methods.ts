import type { TopicMethod } from '@/db/schema'

/**
 * Display order of the topic-modeling methods. Browser-safe: route and
 * component code must not import this from a server core module.
 */
export const TOPIC_METHOD_ORDER = [
  'lda',
  'lda_ga',
  'full_llm',
] as const satisfies readonly TopicMethod[]
