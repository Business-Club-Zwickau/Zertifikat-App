export type Counts = { rsvps: number; event_images: number; members: number; certificate_records: number }

/** What the function needs from Supabase, so that it can be tested without it. */
export type CleanupServices = {
  /** Everything past its deadline that has files. */
  findDue: () => Promise<{ images: { id: string; path: string }[]; members: string[] }>
  removeImage: (path: string) => Promise<void>
  removeScansOf: (memberId: string) => Promise<void>
  /** The database checks the deadline again and refuses while there are files. */
  deleteImage: (id: string) => Promise<boolean>
  deleteMember: (id: string) => Promise<boolean>
  /** Replies and proofs of certificates: rows without files. */
  deleteRows: () => Promise<Pick<Counts, 'rsvps' | 'certificate_records'>>
}

const reason = (error: unknown) => (error as { message?: string } | null)?.message ?? 'unbekannter Fehler'

/** Deletes what is past its deadline. One failure does not stop the rest. */
export async function cleanUp(services: CleanupServices) {
  const counts: Counts = { rsvps: 0, event_images: 0, members: 0, certificate_records: 0 }
  const errors: string[] = []
  const attempt = async (label: string, work: () => Promise<void>) => {
    try {
      await work()
    } catch (error) {
      errors.push(`${label}: ${reason(error)}`)
    }
  }

  await attempt('Zusagen und Echtheitsnachweise', async () => {
    Object.assign(counts, await services.deleteRows())
  })
  await attempt('Suche nach abgelaufenen Daten', async () => {
    const due = await services.findDue()
    for (const { id, path } of due.images) {
      await attempt('Ein Event-Bild', async () => {
        await services.removeImage(path)
        if (await services.deleteImage(id)) counts.event_images += 1
      })
    }
    for (const id of due.members) {
      await attempt('Ein ausgetretenes Mitglied', async () => {
        await services.removeScansOf(id)
        if (await services.deleteMember(id)) counts.members += 1
      })
    }
  })
  return { counts, errors }
}
