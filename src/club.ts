import { checkDocument, removeFiles, storeFile } from './content'
import { supabase } from './supabase'

export type Contact = { id: string; name: string; task: string; email: string }
export type ClubDocument = { id: string; title: string; path: string; updated_at: string }
export type ClubSettings = { contact_email: string; whatsapp_url: string }

export async function loadClub() {
  const [settings, contacts, documents] = await Promise.all([
    supabase.from('club_settings').select('contact_email, whatsapp_url').single<ClubSettings>().throwOnError(),
    supabase
      .from('club_contacts')
      .select('id, name, task, email')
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
  return { settings: settings.data, contacts: contacts.data, documents: documents.data }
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
