import { checkDocument, loadImageUrls, removeFiles, storeFile } from './content'
import { cropPortrait } from './images'
import { supabase } from './supabase'

export type Contact = {
  id: string
  name: string
  task: string
  email: string
  photo_path: string | null
  photo?: string
}
export type ClubDocument = { id: string; title: string; path: string; updated_at: string }
export type ClubSettings = { contact_email: string; whatsapp_url: string }

export async function loadClub() {
  const [settings, contacts, documents] = await Promise.all([
    supabase.from('club_settings').select('contact_email, whatsapp_url').single<ClubSettings>().throwOnError(),
    supabase
      .from('club_contacts')
      .select('id, name, task, email, photo_path')
      .order('created_at')
      .overrideTypes<Contact[], { merge: false }>()
      .throwOnError(),
    supabase
      .from('club_documents')
      .select('id, title, path, updated_at')
      .order('title')
      .overrideTypes<ClubDocument[], { merge: false }>()
      .throwOnError(),
  ])
  const paths = contacts.data.flatMap(({ photo_path }) => photo_path ?? [])
  // Without the pictures the page is still useful.
  const urls = paths.length > 0 ? await loadImageUrls(paths).catch(() => []) : []
  return {
    settings: settings.data,
    contacts: contacts.data.map((contact) => ({
      ...contact,
      photo: contact.photo_path ? urls[paths.indexOf(contact.photo_path)] : undefined,
    })),
    documents: documents.data,
  }
}

type ContactEntry = Pick<Contact, 'name' | 'task' | 'email'>

export async function addContact(entry: ContactEntry, photo?: File) {
  const save = async (changes: ContactEntry & { photo_path?: string }) => {
    await supabase.from('club_contacts').insert(changes).throwOnError()
  }
  if (!photo) return save(entry)
  await storeFile('club', await cropPortrait(photo), (photo_path) => save({ ...entry, photo_path }))
}

/** Puts a new portrait in place of the old one, which is deleted. */
export async function replacePortrait(contact: Contact, photo: File) {
  await storeFile('club', await cropPortrait(photo), async (photo_path) => {
    await supabase.from('club_contacts').update({ photo_path }).eq('id', contact.id).throwOnError()
  })
  if (contact.photo_path) await removeFiles([contact.photo_path])
}

export async function deletePortrait(contact: Contact) {
  if (contact.photo_path) await removeFiles([contact.photo_path])
  await supabase.from('club_contacts').update({ photo_path: null }).eq('id', contact.id).throwOnError()
}

export async function deleteContact(contact: Contact) {
  if (contact.photo_path) await removeFiles([contact.photo_path])
  await supabase.from('club_contacts').delete().eq('id', contact.id).throwOnError()
}

export async function addClubDocument(title: string, file: File) {
  checkDocument(file)
  await storeFile('club', file, async (path) => {
    await supabase.from('club_documents').insert({ title, path }).throwOnError()
  })
}

/** Puts a new version in place of the old one, which is deleted. */
export async function replaceClubDocument(document: ClubDocument, title: string, file: File) {
  checkDocument(file)
  await storeFile('club', file, async (path) => {
    await supabase.from('club_documents').update({ title, path }).eq('id', document.id).throwOnError()
  })
  await removeFiles([document.path])
}

export async function deleteClubDocument(document: ClubDocument) {
  await removeFiles([document.path])
  await supabase.from('club_documents').delete().eq('id', document.id).throwOnError()
}
