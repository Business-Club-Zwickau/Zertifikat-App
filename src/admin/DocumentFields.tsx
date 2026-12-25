import { Field } from '../shared/forms'

/** What every upload of a document asks for: "title", "file" and the permission. */
export function DocumentFields({ title }: { title?: string }) {
  return (
    <>
      <Field label="Name des Dokuments" name="title" maxLength={100} defaultValue={title} autoComplete="off" />
      <Field label="Datei" name="file" type="file" accept="application/pdf" hint="Nur PDF, höchstens 10 MB." />
      <label className="check">
        <input type="checkbox" required />
        Wir dürfen dieses Dokument an Mitglieder weitergeben.
      </label>
    </>
  )
}
