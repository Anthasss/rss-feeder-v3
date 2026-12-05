import '@testing-library/jest-dom/vitest'
import * as React from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Select } from './select'

afterEach(() => {
  cleanup()
})

describe('Select', () => {
  it('renders a select element with default size styling', () => {
    render(
      <Select aria-label="Feed">
        <option value="">All Feeds</option>
      </Select>,
    )
    const select = screen.getByLabelText('Feed')

    expect(select.tagName).toBe('SELECT')
    expect(select).toHaveClass('h-9', 'px-3', 'text-sm', 'rounded-none')
  })

  it('supports the sm size variant for compact filter bars', () => {
    render(
      <Select size="sm" aria-label="Status">
        <option value="all">All</option>
      </Select>,
    )
    const select = screen.getByLabelText('Status')

    expect(select).toHaveClass('h-8', 'px-2.5', 'text-xs', 'rounded-none')
  })

  it('merges custom className and forwards ref to the underlying select', () => {
    const ref = React.createRef<HTMLSelectElement>()
    render(
      <Select ref={ref} aria-label="Persona" className="w-auto max-w-[180px]">
        <option value="">All Personas</option>
      </Select>,
    )
    const select = screen.getByLabelText('Persona')

    expect(ref.current).toBe(select)
    expect(select).toHaveClass('w-auto', 'max-w-[180px]')
  })

  it('forwards accessibility attributes, disabled state, value, and change events', () => {
    const onChange = vi.fn()
    render(
      <Select
        aria-label="Sort Order"
        value="desc"
        disabled
        onChange={onChange}
      >
        <option value="desc">Newest first</option>
        <option value="asc">Oldest first</option>
      </Select>,
    )
    const select = screen.getByLabelText('Sort Order')

    expect(select).toHaveValue('desc')
    expect(select).toBeDisabled()

    fireEvent.change(select, { target: { value: 'asc' } })
    expect(onChange).toHaveBeenCalledTimes(1)
  })
})
