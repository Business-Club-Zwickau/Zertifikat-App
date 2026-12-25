import { checkDocument, loadImageUrls, removeFiles, storeFile } from '../shared/content'
import { supabase } from '../shared/supabase'

export type Contact = {
  id: string
  name: string
  task: string
  email: string
  /** Like "+4915123456789", or empty. */
  phone: string
  photo_path: string | null
  /** Phone and portrait exist only with consent; without a date only admins see them. */
  consent_on: string | null
  photo?: string
}
type Details = Pick<Contact, 'phone' | 'photo_path' | 'consent_on'>
export type ClubDocument = { id: string; title: string; path: string; updated_at: string }
export type ClubSettings = { contact_email: string; whatsapp_url: string }

export async function loadClub() {
  const [settings, contacts, documents] = await Promise.all([
    supabase.from('club_settings').select('contact_email, whatsapp_url').single<ClubSettings>().throwOnError(),
    supabase
      .from('club_contacts')
      .select('id, name, task, email, details:club_contact_details(consent_on, phone, photo_path)')
      .order('created_at')
      .overrideTypes<(ContactEntry & { id: string; details: Details | null })[], { merge: false }>()
      .throwOnError(),
    supabase
      .from('club_documents')
      .select('id, title, path, updated_at')
      .order('title')
      .overrideTypes<ClubDocument[], { merge: false }>()
      .throwOnError(),
  ])
  const paths = contacts.data.flatMap(({ details }) => details?.photo_path ?? [])
  // Without the pictures the page is still useful.
  const urls = paths.length > 0 ? await loadImageUrls(paths).catch(() => []) : []
  return {
    settings: settings.data,
    contacts: contacts.data.map(({ details, ...contact }): Contact => ({
      ...contact,
      phone: details?.phone ?? '',
      photo_path: details?.photo_path ?? null,
      consent_on: details?.consent_on ?? null,
      photo: details?.photo_path ? urls[paths.indexOf(details.photo_path)] : undefined,
    })),
    documents: documents.data,
  }
}

type ContactEntry = Pick<Contact, 'name' | 'task' | 'email'>

const updateDetails = async (contact: Contact, changes: Partial<Details>) => {
  await supabase.from('club_contact_details').update(changes).eq('contact_id', contact.id).throwOnError()
}

/** The consent to show phone number and portrait, together with the number. */
export async function saveConsent(contact: Contact, consent_on: string, phone: string) {
  await supabase
    .from('club_contact_details')
    .upsert({ contact_id: contact.id, consent_on, phone }, { onConflict: 'contact_id' })
    .throwOnError()
}

/** Deletes phone number and portrait at once, the file first. */
export async function withdrawConsent(contact: Contact) {
  if (contact.photo_path) await removeFiles([contact.photo_path])
  await supabase.from('club_contact_details').delete().eq('contact_id', contact.id).throwOnError()
}

/** Puts a new portrait in place of the old one, which is deleted. */
export async function replacePortrait(contact: Contact, photo: Blob) {
  await storeFile('club', photo, (photo_path) => updateDetails(contact, { photo_path }))
  if (contact.photo_path) await removeFiles([contact.photo_path])
}

export async function deletePortrait(contact: Contact) {
  if (contact.photo_path) await removeFiles([contact.photo_path])
  await updateDetails(contact, { photo_path: null })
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
