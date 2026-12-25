import { useEffect, useState } from 'react'

/** The part of the address after "#", which decides what is shown. */
export function useHash() {
  const [hash, setHash] = useState(() => window.location.hash.slice(1))

  useEffect(() => {
    const update = () => {
      setHash(window.location.hash.slice(1))
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])

  return hash
}
