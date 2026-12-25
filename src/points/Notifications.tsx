import { describeNotification, type NotificationKind } from '../../supabase/functions/_shared/notifications'
import { ActionButton } from '../shared/forms'
import { supabase } from '../shared/supabase'
import { useLoad } from '../shared/useLoad'

type Notification = { id: string; kind: NotificationKind; certificate_number: string }

async function loadUnread(memberId: string) {
  const { data } = await supabase
    .from('notifications')
    .select('id, kind, certificate_number')
    .eq('member_id', memberId)
    .is('read_at', null)
    .order('created_at', { ascending: false })
    .overrideTypes<Notification[], { merge: false }>()
    .throwOnError()
  return data
}

/** Unread messages. Without a connection the page below already says so. */
export function Notifications({ memberId }: { memberId: string }) {
  const { state, reload } = useLoad(loadUnread, memberId)
  if (state.status !== 'ready') return null

  return state.data.map((notification) => (
    <div key={notification.id} role="status">
      <p>{describeNotification(notification.kind, notification.certificate_number).text}</p>
      <ActionButton
        small
        onClick={async () => {
          await supabase
            .from('notifications')
            .update({ read_at: new Date().toISOString() })
            .eq('id', notification.id)
            .throwOnError()
          reload()
        }}
      >
        Verstanden
      </ActionButton>
    </div>
  ))
}
