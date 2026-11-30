import { useController } from 'react-hook-form'

// Money input for admin forms.
//
// <input type="number"> can't show thousands separators, so cash fields render
// as text with inputMode="numeric" (numeric keypad on phones) and format on
// every keystroke: what the customer types becomes digits, the field displays
// them via toLocaleString, and the form state stores a plain number.
export default function CurrencyInput({ control, name, className = '', ...props }) {
  const { field } = useController({ control, name })

  const value = Number(field.value)
  const display =
    field.value === '' || field.value === null || field.value === undefined || isNaN(value)
      ? ''
      : value.toLocaleString('en-US')

  return (
    <input
      {...props}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      className={className}
      value={display}
      onChange={e => {
        const digits = e.target.value.replace(/[^\d]/g, '')
        field.onChange(digits === '' ? '' : Number(digits))
      }}
      onBlur={field.onBlur}
      ref={field.ref}
    />
  )
}
