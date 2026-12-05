import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DialogShell } from './dialog-shell'

afterEach(() => {
  cleanup()
})

describe('DialogShell', () => {
  it('renders an accessible modal dialog inside a backdrop', () => {
    render(
      <DialogShell labelledBy="test-dialog-title">
        <h2 id="test-dialog-title">Test Dialog</h2>
      </DialogShell>,
    )

    const dialog = screen.getByRole('dialog', { name: 'Test Dialog' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(dialog).toHaveAttribute('aria-labelledby', 'test-dialog-title')
    expect(dialog).toHaveClass('max-w-lg', 'rounded-none')
    expect(dialog.parentElement).toHaveClass('fixed', 'inset-0', 'bg-black/70')
  })

  it('supports custom maxWidthClassName', () => {
    render(
      <DialogShell
        labelledBy="delete-dialog-title"
        maxWidthClassName="max-w-md"
      >
        <h2 id="delete-dialog-title">Delete</h2>
      </DialogShell>,
    )

    expect(screen.getByRole('dialog')).toHaveClass('max-w-md')
  })

  it('calls onBackdropClick only when clicking the backdrop itself', () => {
    const onBackdropClick = vi.fn()
    render(
      <DialogShell
        labelledBy="backdrop-dialog-title"
        onBackdropClick={onBackdropClick}
      >
        <h2 id="backdrop-dialog-title">Dialog Content</h2>
      </DialogShell>,
    )

    const dialog = screen.getByRole('dialog')
    fireEvent.click(dialog)
    expect(onBackdropClick).not.toHaveBeenCalled()

    const backdrop = dialog.parentElement as HTMLElement
    fireEvent.click(backdrop)
    expect(onBackdropClick).toHaveBeenCalledTimes(1)
  })
})
