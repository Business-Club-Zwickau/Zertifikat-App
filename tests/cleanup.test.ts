import { expect, it, vi } from 'vitest'
import { cleanUp } from '../supabase/functions/cleanup/clean.ts'

const services = (changes = {}) => ({
  findDue: async () => ({
    images: [
      { id: 'i1', path: 'a.jpg' },
      { id: 'i2', path: 'b.jpg' },
    ],
    members: ['m1', 'm2'],
  }),
  removeImage: vi.fn(async (_path: string) => {}),
  removeScansOf: vi.fn(async (_id: string) => {}),
  deleteImage: vi.fn(async (_id: string) => true),
  deleteMember: vi.fn(async (_id: string) => true),
  deleteRows: async () => ({ rsvps: 4, certificate_records: 1 }),
  ...changes,
})

it('löscht erst die Datei, dann den Eintrag, und zählt mit', async () => {
  const all = services()
  expect(await cleanUp(all)).toEqual({
    counts: { rsvps: 4, event_images: 2, members: 2, certificate_records: 1 },
    errors: [],
  })
  expect(all.removeImage.mock.invocationCallOrder[0]).toBeLessThan(all.deleteImage.mock.invocationCallOrder[0])
  expect(all.removeScansOf.mock.invocationCallOrder[0]).toBeLessThan(all.deleteMember.mock.invocationCallOrder[0])
})

it('ein Fehler hält den Rest nicht auf, der Eintrag bleibt für die nächste Nacht', async () => {
  const all = services({
    removeImage: async (path: string) => {
      if (path === 'a.jpg') throw new Error('Speicher nicht erreichbar')
    },
    deleteRows: async () => Promise.reject({ message: 'Datenbank besetzt' }),
  })
  expect(await cleanUp(all)).toEqual({
    counts: { rsvps: 0, event_images: 1, members: 2, certificate_records: 0 },
    errors: ['Zusagen und Echtheitsnachweise: Datenbank besetzt', 'Ein Event-Bild: Speicher nicht erreichbar'],
  })
  expect(all.deleteImage.mock.calls).toEqual([['i2']])
})
