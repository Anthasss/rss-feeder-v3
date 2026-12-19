import '@testing-library/jest-dom/vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

let mockToastStackContainer: HTMLElement | null = null

vi.mock('@/components/app-shell', () => ({
  useToastStackContainer: () => mockToastStackContainer,
}))

import { DeleteSaranResultToast } from './delete-saran-result-toast'

function renderToast(
  result: { deletedIds: number[]; missingIds: number[] },
  onDismiss = vi.fn(),
) {
  render(<DeleteSaranResultToast result={result} onDismiss={onDismiss} />)
  return onDismiss
}

describe('DeleteSaranResultToast', () => {
  beforeEach(() => {
    mockToastStackContainer = null
  })

  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('reports a full success with a primary-toned icon', () => {
    renderToast({ deletedIds: [5, 7], missingIds: [] })

    const toast = screen.getByRole('status', {
      name: /saran deletion result/i,
    })
    expect(toast).toHaveTextContent('Deleted 2 Saran.')
    expect(toast.querySelector('svg.text-primary')).not.toBeNull()
    expect(toast.querySelector('svg.text-destructive')).toBeNull()
  })

  it('reports what was deleted and what was already gone for a partial result with a destructive-toned icon', () => {
    renderToast({ deletedIds: [5], missingIds: [6, 7] })

    const toast = screen.getByRole('status', {
      name: /saran deletion result/i,
    })
    expect(toast).toHaveTextContent('Deleted 1 of 3 Saran. 2 were already gone.')
    expect(toast.querySelector('svg.text-destructive')).not.toBeNull()
    expect(toast.querySelector('svg.text-primary')).toBeNull()
  })

  it('reports a fully missing result with a destructive-toned icon', () => {
    renderToast({ deletedIds: [], missingIds: [6] })

    const toast = screen.getByRole('status', {
      name: /saran deletion result/i,
    })
    expect(toast).toHaveTextContent('No Saran deleted. 1 was already gone.')
    expect(toast.querySelector('svg.text-destructive')).not.toBeNull()
  })

  it('auto-dismisses after about five seconds', () => {
    vi.useFakeTimers()
    const onDismiss = renderToast({ deletedIds: [5], missingIds: [] })

    act(() => {
      vi.advanceTimersByTime(4999)
    })
    expect(onDismiss).not.toHaveBeenCalled()

    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(onDismiss).toHaveBeenCalledTimes(1)
  })

  it('dismisses manually via the X button', () => {
    const onDismiss = renderToast({ deletedIds: [5], missingIds: [] })

    fireEvent.click(screen.getByRole('button', { name: /dismiss/i }))

    expect(onDismiss).toHaveBeenCalledTimes(1)
  })

  it('portals into the shared toast stack when one is available', () => {
    const stack = document.createElement('div')
    document.body.append(stack)
    mockToastStackContainer = stack

    renderToast({ deletedIds: [5], missingIds: [] })

    const toast = screen.getByRole('status', {
      name: /saran deletion result/i,
    })
    expect(stack).toContainElement(toast)
    expect(toast).not.toHaveClass('fixed')

    stack.remove()
  })

  it('falls back to a fixed bottom-right position outside AppShell', () => {
    renderToast({ deletedIds: [5], missingIds: [] })

    const toast = screen.getByRole('status', {
      name: /saran deletion result/i,
    })
    expect(toast).toHaveClass('fixed', 'bottom-4', 'right-4', 'z-40')
  })
})
