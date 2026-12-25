/** Part of the forms for signing in and choosing a password; never ticked beforehand. */
export const StaySignedIn = () => (
  <>
    <label className="check">
      <input type="checkbox" name="stay" />
      Angemeldet bleiben
    </label>
    <p className="hint">Nur auf deinem eigenen Gerät. Ohne Haken bist du abgemeldet, sobald du die App schließt.</p>
  </>
)

export const wantsToStay = (raw: (name: string) => string) => raw('stay') === 'on'
