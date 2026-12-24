import { MemberView } from './MemberView'
import { Pending } from './Pending'
import { supabase } from './supabase'
import { useLoad } from './useLoad'

type Member = { id: string; name: string; role: 'member' | 'admin' }

async function loadMember(userId: string) {
  const { data } = await supabase
    .from('members')
    .select('id, name, role')
    .eq('auth_user_id', userId)
    .maybeSingle<Member>()
    .throwOnError()
  return data
}

export function Home({ userId }: { userId: string }) {
  const { state, retry } = useLoad(loadMember, userId)

  return (
    <>
      {state.status !== 'ready' ? (
        <Pending failed={state.status === 'failed'} retry={retry} />
      ) : state.data === null ? (
        <p role="alert">Dein Zugang ist nicht aktiv. Wende dich bitte an den Vorstand.</p>
      ) : (
        <>
          <p>Hallo {state.data.name}!</p>
          <MemberView memberId={state.data.id} />
        </>
      )}
      <button className="secondary" onClick={() => supabase.auth.signOut({ scope: 'local' })}>
        Abmelden
      </button>
    </>
  )
}
