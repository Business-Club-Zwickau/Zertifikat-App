import { useId, useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from 'react'
import { describeError } from './errors'

type FieldProps = { label: string; name: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>

export function Field({ label, hint, ...input }: FieldProps) {
  const id = useId()
  return (
    <>
      <label htmlFor={id}>{label}</label>
      <input id={id} required {...input} />
      {hint && <p className="hint">{hint}</p>}
    </>
  )
}

type TextProps = { label: string; name: string; hint?: string; defaultValue?: string; rows?: number }

/** Several lines, never required. */
export function TextField({ label, hint, rows = 6, ...field }: TextProps) {
  const id = useId()
  return (
    <>
      <label htmlFor={id}>{label}</label>
      <textarea id={id} rows={rows} {...field} />
      {hint && <p className="hint">{hint}</p>}
    </>
  )
}

type SelectProps = {
  label: string
  name: string
  options: { value: string; label: string }[]
  /** Text of the empty choice. Without "optional" something must be chosen. */
  placeholder?: string
  optional?: boolean
  defaultValue?: string
}

export function SelectField({ label, name, options, placeholder = 'Bitte wählen', optional, defaultValue = '' }: SelectProps) {
  const id = useId()
  return (
    <>
      <label htmlFor={id}>{label}</label>
      <select id={id} name={name} required={!optional} defaultValue={defaultValue}>
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </>
  )
}

type FoldProps = { title: string; startOpen?: boolean; children: ReactNode }

/** A part that opens on a tap. Only the first "startOpen" counts, saving does not close it. */
export function Fold({ title, startOpen = false, children }: FoldProps) {
  const [open] = useState(startOpen)
  return (
    <details open={open}>
      <summary>{title}</summary>
      {children}
    </details>
  )
}

type ActionFormProps = {
  submitLabel: string
  /** Receives readers: for trimmed values, for exactly what was typed, for files. */
  onSubmit: (
    value: (name: string) => string,
    raw: (name: string) => string,
    file: (name: string) => File,
  ) => Promise<void>
  success: string
  /** Empty the form after success, for forms that create something. */
  resetAfter?: boolean
  children: ReactNode
}

export function ActionForm({ submitLabel, onSubmit, success, resetAfter, children }: ActionFormProps) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ text: string; failed: boolean }>()

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    setBusy(true)
    setMessage(undefined)
    try {
      const raw = (name: string) => String(data.get(name) ?? '')
      await onSubmit(
        (name) => raw(name).trim(),
        raw,
        (name) => data.get(name) as File,
      )
      if (resetAfter) form.reset()
      if (success) setMessage({ text: success, failed: false })
    } catch (error) {
      setMessage({ text: describeError(error), failed: true })
    }
    setBusy(false)
  }

  return (
    <form onSubmit={submit}>
      {children}
      {message && <p role={message.failed ? 'alert' : 'status'}>{message.text}</p>}
      <button disabled={busy}>{submitLabel}</button>
    </form>
  )
}

type ActionButtonProps = {
  onClick: () => Promise<void>
  /** Question to answer before anything happens. */
  confirm?: string
  success?: string
  small?: boolean
  /** The one thing to do here. */
  primary?: boolean
  children: ReactNode
}

export function ActionButton({ onClick, confirm, success, small, primary, children }: ActionButtonProps) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ text: string; failed: boolean }>()

  async function click() {
    if (confirm && !window.confirm(confirm)) return
    setBusy(true)
    setMessage(undefined)
    try {
      await onClick()
      if (success) setMessage({ text: success, failed: false })
    } catch (error) {
      setMessage({ text: describeError(error), failed: true })
    }
    setBusy(false)
  }

  return (
    <>
      <button type="button" className={small ? 'secondary small' : primary ? undefined : 'secondary'} disabled={busy} onClick={click}>
        {children}
      </button>
      {message && <p role={message.failed ? 'alert' : 'status'}>{message.text}</p>}
    </>
  )
}
