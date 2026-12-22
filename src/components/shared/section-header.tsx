import type { ReactNode } from 'react'
import { Badge } from '@/components/ui/badge'

export function SectionHeader({
  id,
  children,
}: {
  id: string
  children: ReactNode
}) {
  return (
    <h2 id={id}>
      <Badge>{children}</Badge>
    </h2>
  )
}
