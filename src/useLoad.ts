import { useEffect, useState } from 'react'

type State<T> = { status: 'loading' } | { status: 'failed' } | { status: 'ready'; data: T }

/** Loads data once per id; "retry" starts again after an error. */
export function useLoad<T>(load: (id: string) => Promise<T>, id: string) {
  const [state, setState] = useState<State<T>>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let current = true
    setState({ status: 'loading' })
    load(id).then(
      (data) => current && setState({ status: 'ready', data }),
      () => current && setState({ status: 'failed' }),
    )
    return () => {
      current = false
    }
  }, [load, id, attempt])

  return { state, retry: () => setAttempt((n) => n + 1) }
}
