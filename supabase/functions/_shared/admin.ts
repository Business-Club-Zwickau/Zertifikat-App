import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'

/** Members have access up to and including their last day. Filter for "members". */
export const stillThere = () =>
  `left_on.is.null,left_on.gte.${new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' })}`

/** True if the request comes from the app of a signed-in admin. */
export async function calledByAdmin(supabase: SupabaseClient, request: Request) {
  const token = request.headers.get('authorization')?.replace(/^Bearer /i, '')
  if (!token) return false
  const { data } = await supabase.auth.getUser(token)
  if (!data.user) return false
  const { data: admin } = await supabase
    .from('members')
    .select('id')
    .eq('auth_user_id', data.user.id)
    .eq('role', 'admin')
    .eq('active', true)
    .or(stillThere())
    .maybeSingle()
    .throwOnError()
  return admin !== null
}
