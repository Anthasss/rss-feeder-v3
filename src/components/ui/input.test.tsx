import '@testing-library/jest-dom/vitest'
import * as React from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Input } from './input'

afterEach(() => {
  cleanup()
})

describe('Input', () => {
  it('renders an input element with default size styling', () => {
    render(<Input aria-label="Feed URL" placeholder="https://example.com" />)
    const input = screen.getByLabelText('Feed URL')

    expect(input.tagName).toBe('INPUT')
    expect(input).toHaveClass('h-9', 'px-3', 'text-sm', 'rounded-none')
    expect(input).toHaveAttribute('placeholder', 'https://example.com')
  })

  it('supports the sm size variant for compact filter bars', () => {
    render(<Input size="sm" aria-label="Search articles" />)
    const input = screen.getByLabelText('Search articles')

    expect(input).toHaveClass('h-8', 'px-2.5', 'text-xs', 'rounded-none')
  })

  it('merges custom className and forwards ref to the underlying input', () => {
    const ref = React.createRef<HTMLInputElement>()
    render(<Input ref={ref} aria-label="Filter" className="w-auto max-w-[160px]" />)
    const input = screen.getByLabelText('Filter')

    expect(ref.current).toBe(input)
    expect(input).toHaveClass('w-auto', 'max-w-[160px]')
  })

  it('forwards type, accessibility attributes, disabled state, and change events', () => {
    const onChange = vi.fn()
    render(
      <Input
        type="url"
        aria-label="Feed URL"
        aria-invalid={true}
        disabled
        onChange={onChange}
      />,
    )
    const input = screen.getByLabelText('Feed URL')

    expect(input).toHaveAttribute('type', 'url')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toBeDisabled()

    fireEvent.change(input, { target: { value: 'https://example.com/rss' } })
    expect(onChange).toHaveBeenCalledTimes(1)
  })
})
