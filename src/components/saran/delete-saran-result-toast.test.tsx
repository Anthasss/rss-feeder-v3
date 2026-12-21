import '@testing-library/jest-dom/vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { Toaster, toast } from 'sonner'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  DELETE_SARAN_TOAST_AUTO_DISMISS_MS,
  DELETE_SARAN_TOAST_ID,
  DeleteSaranResultToast,
  showDeleteSaranResultToast,
} from './delete-saran-result-toast'

function renderToast(
  result: { deletedIds: number[]; missingIds: number[] },
  onDismiss = vi.fn(),
) {
  render(<DeleteSaranResultToast result={result} onDismiss={onDismiss} />)
  return onDismiss
}

describe('DeleteSaranResultToast', () => {
  afterEach(() => {
    toast.dismiss()
    cleanup()
    vi.useRealTimers()
  })

  it('reports a full success with a primary-toned icon', () => {
    renderToast({ deletedIds: [5, 7], missingIds: [] })

    const el = screen.getByRole('status', {
      name: /saran deletion result/i,
    })
    expect(el).toHaveTextContent('Deleted 2 Saran.')
    expect(el.querySelector('svg.text-primary')).not.toBeNull()
    expect(el.querySelector('svg.text-destructive')).toBeNull()
  })

  it('reports what was deleted and what was already gone for a partial result with a destructive-toned icon', () => {
    renderToast({ deletedIds: [5], missingIds: [6, 7] })

    const el = screen.getByRole('status', {
      name: /saran deletion result/i,
    })
    expect(el).toHaveTextContent('Deleted 1 of 3 Saran. 2 were already gone.')
    expect(el.querySelector('svg.text-destructive')).not.toBeNull()
    expect(el.querySelector('svg.text-primary')).toBeNull()
  })

  it('reports a fully missing result with a destructive-toned icon', () => {
    renderToast({ deletedIds: [], missingIds: [6] })

    const el = screen.getByRole('status', {
      name: /saran deletion result/i,
    })
    expect(el).toHaveTextContent('No Saran deleted. 1 was already gone.')
    expect(el.querySelector('svg.text-destructive')).not.toBeNull()
  })

  it('dismisses manually via the X button', () => {
    const onDismiss = renderToast({ deletedIds: [5], missingIds: [] })

    fireEvent.click(screen.getByRole('button', { name: /dismiss/i }))

    expect(onDismiss).toHaveBeenCalledTimes(1)
  })

  it('publishes a Sonner custom toast with the expected id and 5s duration', () => {
    const spy = vi.spyOn(toast, 'custom')

    showDeleteSaranResultToast({ deletedIds: [5], missingIds: [] })

    expect(spy).toHaveBeenCalledWith(expect.any(Function), {
      id: DELETE_SARAN_TOAST_ID,
      duration: DELETE_SARAN_TOAST_AUTO_DISMISS_MS,
    })

    spy.mockRestore()
  })

  it('renders into a mounted Sonner Toaster and dismisses on X click', async () => {
    render(<Toaster position="bottom-right" />)

    act(() => {
      showDeleteSaranResultToast({ deletedIds: [5], missingIds: [] })
    })

    const el = await screen.findByRole('status', {
      name: /saran deletion result/i,
    })
    expect(el).toHaveTextContent('Deleted 1 Saran.')

    fireEvent.click(screen.getByRole('button', { name: /dismiss/i }))
  })
})
