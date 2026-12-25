/** Shown while data is loading or after loading failed. */
export function Pending({ failed, retry }: { failed: boolean; retry: () => void }) {
  if (!failed) return <p className="loading">Einen Moment …</p>
  return (
    <>
      <p role="alert">Die Daten konnten nicht geladen werden. Prüfe deine Internetverbindung.</p>
      <button onClick={retry}>Noch einmal versuchen</button>
    </>
  )
}
