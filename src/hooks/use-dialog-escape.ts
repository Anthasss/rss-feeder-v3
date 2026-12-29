import * as React from 'react'

/**
 * Dismisses an active dialog when Escape is pressed, unless submission is in
 * flight (in which case dismissal stays blocked).
 */
export function useDialogEscape(
  active: boolean,
  disabled: boolean,
  onEscape: () => void,
): void {
  React.useEffect(() => {
    if (!active) return
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !disabled) {
        onEscape()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [active, disabled, onEscape])
}
