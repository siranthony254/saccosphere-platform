import type { InputHTMLAttributes } from 'react'

/**
 * An on/off switch for settings. It is a real checkbox underneath (hidden
 * from sight, not from keyboards or screen readers), so forms, defaultChecked
 * and onChange work exactly as before. When on, it glows in the theme colour.
 * Use it for things that are switched on or off, not for agreeing to terms
 * or picking several items from a list.
 */
export function Switch({ className = '', ...input }: Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'role'>) {
  return (
    <span className={`relative inline-flex h-5 w-9 shrink-0 align-middle ${className}`}>
      <input type="checkbox" role="switch" className="peer absolute inset-0 m-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed" {...input} />
      <span aria-hidden className="pointer-events-none absolute inset-0 rounded-full bg-ink-faint transition-[background-color,box-shadow] duration-200
        peer-checked:bg-[rgb(var(--accent-500))] peer-checked:shadow-[0_0_10px_rgb(var(--accent-400)/0.55)]
        peer-focus-visible:ring-2 peer-focus-visible:ring-[rgb(var(--accent-400))] peer-focus-visible:ring-offset-1
        peer-disabled:opacity-50 motion-reduce:transition-none" />
      <span aria-hidden className="pointer-events-none absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform duration-200
        peer-checked:translate-x-4 motion-reduce:transition-none" />
    </span>
  )
}
