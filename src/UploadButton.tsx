import { useId, useState, type ChangeEvent } from 'react'
import { describeError } from './errors'

type UploadButtonProps = { label: string; accept: string; onFile: (file: File) => Promise<void> }

/** Uploads a file as soon as it is chosen. */
export function UploadButton({ label, accept, onFile }: UploadButtonProps) {
  const id = useId()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const file = input.files?.[0]
    if (!file) return
    setBusy(true)
    setError('')
    try {
      await onFile(file)
    } catch (reason) {
      setError(describeError(reason))
    }
    input.value = '' // so that the same file can be chosen again
    setBusy(false)
  }

  return (
    <>
      <input id={id} className="upload" type="file" accept={accept} disabled={busy} onChange={choose} />
      <label htmlFor={id} className="upload-label">
        {busy ? 'Wird hochgeladen …' : label}
      </label>
      {error && <p role="alert">{error}</p>}
    </>
  )
}
