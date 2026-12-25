import { InputError } from './errors'
import { startDownload } from './files'
import { supabase } from './supabase'

/** Images and documents of events. The files are in a private storage. */
export type EventFile = { id: string; kind: 'image' | 'document'; title: string; path: string }

export const MAX_IMAGES = 3
const MAX_BYTES = 10 * 1024 * 1024 // same limit as the storage bucket
const HOUR = 3600

const bucket = () => supabase.storage.from('content')

export async function removeFiles(paths: string[]) {
  if (paths.length === 0) return
  const { error } = await bucket().remove(paths)
  if (error) throw error
}

/** Uploads a file, then "register" notes it in the database. Both or nothing. */
export async function storeFile(folder: string, file: Blob, register: (path: string) => Promise<unknown>) {
  const path = `${folder}/${crypto.randomUUID()}.${file.type === 'image/jpeg' ? 'jpg' : 'pdf'}`
  const { error } = await bucket().upload(path, file, { contentType: file.type })
  if (error) throw error
  try {
    await register(path)
  } catch (reason) {
    await removeFiles([path]).catch(() => undefined)
    throw reason
  }
}

/** Throws unless the file is a PDF of allowed size. */
export function checkDocument(file: File) {
  if (file.type !== 'application/pdf') throw new InputError('Bitte wähle eine PDF.')
  if (file.size > MAX_BYTES) throw new InputError('Die Datei ist größer als 10 MB. Speichere sie kleiner.')
}

/** "image" comes from ImageButton: small, and without the place where it was taken. */
export async function addImage(eventId: string, image: Blob) {
  await storeFile(`events/${eventId}`, image, (path) => addEventFile(eventId, 'image', '', path))
}

export async function addDocument(eventId: string, title: string, file: File) {
  checkDocument(file)
  await storeFile(`events/${eventId}`, file, (path) => addEventFile(eventId, 'document', title, path))
}

async function addEventFile(eventId: string, kind: EventFile['kind'], title: string, path: string) {
  await supabase.from('event_files').insert({ event_id: eventId, kind, title, path }).throwOnError()
}

/** Deletes the file first; the database refuses the rest while it exists. */
export async function deleteEventFile(file: EventFile) {
  await removeFiles([file.path])
  await supabase.from('event_files').delete().eq('id', file.id).throwOnError()
}

export async function deleteFilesOfEvent(eventId: string) {
  const { data, error } = await bucket().list(`events/${eventId}`, { limit: 1000 })
  if (error) throw error
  await removeFiles(data.map((file) => `events/${eventId}/${file.name}`))
}

/** Addresses that show the images for an hour. */
export async function loadImageUrls(paths: string[]) {
  const { data, error } = await bucket().createSignedUrls(paths, HOUR)
  if (error) throw error
  return data.map((entry) => entry.signedUrl ?? undefined)
}

export async function downloadDocument({ title, path }: { title: string; path: string }) {
  const name = `${title.replace(/[\\/:*?"<>|]/g, '-')}.pdf`
  const { data, error } = await bucket().createSignedUrl(path, 60, { download: name })
  if (error) throw error
  startDownload(data.signedUrl, name)
}
