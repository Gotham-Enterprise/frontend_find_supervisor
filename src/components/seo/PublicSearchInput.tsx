import { Search } from 'lucide-react'

interface PublicSearchInputProps {
  value: string
  onChange: (value: string) => void
  placeholder: string
  /** Accessible name — the field has no visible label. */
  label: string
}

/**
 * Keyword field of the public directory filter bars. Styled to stand out from
 * the selects beside it: white fill, brand border, and brand icon. The border
 * color is important because the global `* { border-color }` rule in
 * globals.css is unlayered and beats plain utilities.
 */
export function PublicSearchInput({ value, onChange, placeholder, label }: PublicSearchInputProps) {
  return (
    <div className="relative flex-1">
      <Search
        className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-primary"
        aria-hidden="true"
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className="h-10 w-full rounded-md border-2 border-primary! bg-white pl-10 pr-3 text-sm font-medium text-foreground shadow-sm transition-shadow placeholder:font-normal placeholder:text-gray-600 hover:shadow-md focus:outline-none focus:ring-3 focus:ring-primary/30"
      />
    </div>
  )
}
