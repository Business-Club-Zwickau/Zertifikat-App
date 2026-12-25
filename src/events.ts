import { supabase } from './supabase'

export type EventDetails = {
  published: boolean
  summary: string
  description: string
  location: string
  contact: string
}

export type ClubEvent = {
  id: string
  title: string
  starts_at: string
  ends_at: string
  rsvp_count: number
  type: { label: string; points: number }
  details: EventDetails
}

export const DETAIL_COLUMNS = 'published, summary, description, location, contact'

const COLUMNS =
  `id, title, starts_at, ends_at, rsvp_count, type:point_values(label, points), details:event_details(${DETAIL_COLUMNS})` as const

export type Phase = 'upcoming' | 'running' | 'past'

export function phaseOf(event: { starts_at: string; ends_at: string }, now = Date.now()): Phase {
  if (Date.parse(event.ends_at) <= now) return 'past'
  return Date.parse(event.starts_at) <= now ? 'running' : 'upcoming'
}

/** Next event first, then the past ones, the latest first. */
export function sortEvents<T extends { starts_at: string; ends_at: string }>(events: T[], now = Date.now()) {
  const byStart = [...events].sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at))
  return {
    coming: byStart.filter((event) => phaseOf(event, now) !== 'past'),
    past: byStart.filter((event) => phaseOf(event, now) === 'past').reverse(),
  }
}

/** Published events with the member's own answers; at most the latest 1000. */
export async function loadEvents(memberId: string) {
  const [events, rsvps] = await Promise.all([
    supabase
      .from('events')
      .select(COLUMNS)
      .order('starts_at', { ascending: false })
      .overrideTypes<ClubEvent[], { merge: false }>()
      .throwOnError(),
    loadOwnRsvps(memberId),
  ])
  // Admins and editors also receive drafts.
  return { ...sortEvents(events.data.filter((event) => event.details.published)), attending: rsvps }
}

/** Ids of the events this member said yes to. */
async function loadOwnRsvps(memberId: string) {
  const { data } = await supabase
    .from('rsvps')
    .select('event_id')
    .eq('member_id', memberId)
    .overrideTypes<{ event_id: string }[], { merge: false }>()
    .throwOnError()
  return new Set(data.map((rsvp) => rsvp.event_id))
}

export async function loadEvent(eventId: string, memberId: string) {
  const [event, checkIn, all] = await Promise.all([
    supabase.from('events').select(COLUMNS).eq('id', eventId).maybeSingle<ClubEvent>().throwOnError(),
    supabase
      .from('attendances')
      .select('points')
      .eq('event_id', eventId)
      .eq('member_id', memberId)
      .maybeSingle<{ points: number }>()
      .throwOnError(),
    loadEvents(memberId),
  ])
  return { event: event.data, checkIn: checkIn.data, ...all }
}
