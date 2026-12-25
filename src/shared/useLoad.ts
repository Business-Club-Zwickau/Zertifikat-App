import { useCallback, useEffect, useState } from 'react'

type State<T> = { status: 'loading' } | { status: 'failed' } | { status: 'ready'; data: T }

/**
 * Loads data for an id. "reload" keeps the old data on screen meanwhile.
 * When the id changes, give the component a matching "key". "load" has to stay
 * the same function between renderings, otherwise it would load endlessly.
 */
export function useLoad<T>(load: (id: string) => Promise<T>, id: string) {
  const [state, setState] = useState<State<T>>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let current = true
    setState((previous) => (previous.status === 'ready' ? previous : { status: 'loading' }))
    load(id).then(
      (data) => current && setState({ status: 'ready', data }),
      () => current && setState({ status: 'failed' }),
    )
    return () => {
      current = false
    }
  }, [load, id, attempt])

  const reload = useCallback(() => setAttempt((n) => n + 1), [])
  return { state, reload }
}
