import { supabase } from '../shared/supabase'

export const BACK_TO_MENU = { href: '#verwalten', label: 'Verwalten' }

export type Named = { id: string; name: string }
export type PointValue = { key: string; label: string; points: number }

/** Sorts like a German phone book, with Ä next to A. */
export const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'de')

/** Members that can be chosen for new bookings. */
export async function loadActiveMembers() {
  const { data } = await supabase
    .from('members')
    .select('id, name')
    .eq('active', true)
    .overrideTypes<Named[], { merge: false }>()
    .throwOnError()
  return data.sort(byName)
}

export async function loadPointValues(category: 'contribution' | 'attendance') {
  const { data } = await supabase
    .from('point_values')
    .select('key, label, points')
    .eq('category', category)
    .order('sort_order')
    .overrideTypes<PointValue[], { merge: false }>()
    .throwOnError()
  return data
}

export const memberOptions = (members: Named[]) => members.map(({ id, name }) => ({ value: id, label: name }))

export const pointOptions = (values: PointValue[]) =>
  values.map(({ key, label, points }) => ({ value: key, label: `${label} (${points})` }))
