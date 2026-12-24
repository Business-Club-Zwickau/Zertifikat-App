export const formatDate = (isoDate: string) =>
  new Date(`${isoDate}T00:00`).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })

/** Time of day like "18:00", also valid for time inputs. */
export const formatTime = (timestamp: string) =>
  new Date(timestamp).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })

/** Today as needed by date inputs, e.g. "2026-12-24". */
export const today = () => new Date().toLocaleDateString('sv-SE')

export const formatPoints = (count: number) => `${count} ${count === 1 ? 'Punkt' : 'Punkte'}`
