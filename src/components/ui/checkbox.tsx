'use client'

import { CheckIcon } from 'lucide-react'
import * as React from 'react'

import { cn } from '@/lib/utils'

type CheckboxProps = Omit<React.ComponentProps<'button'>, 'onChange'> & {
  checked?: boolean
  onCheckedChange?: (checked: boolean) => void
}

/**
 * Box look shared with other checkbox visuals (e.g. TagInput options). The
 * unchecked border is dark enough (≥ 3:1 on white) to read as a control. Border
 * colors are important because the global `* { border-color }` rule in
 * globals.css is unlayered and beats plain utilities.
 */
function checkboxBoxClasses(checked: boolean) {
  return cn(
    // `flex`, not `inline-flex`: an inline box's baseline moves when the check icon
    // appears, which shifts the row height on every toggle.
    'flex size-4.5 shrink-0 items-center justify-center rounded border-2 transition-colors',
    checked ? 'border-primary! bg-primary text-white' : 'border-gray-500! bg-white',
  )
}

function Checkbox({
  className,
  checked = false,
  onCheckedChange,
  disabled,
  ...props
}: CheckboxProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => !disabled && onCheckedChange?.(!checked)}
      data-slot="checkbox"
      className={cn(
        checkboxBoxClasses(checked),
        'outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-offset-1',
        'disabled:cursor-not-allowed disabled:opacity-50',
        !checked &&
          'enabled:hover:border-primary! enabled:hover:bg-primary/10 aria-invalid:border-destructive!',
        className,
      )}
      {...props}
    >
      {checked && <CheckIcon className="size-3 stroke-[3]" />}
    </button>
  )
}

export { Checkbox, checkboxBoxClasses }
