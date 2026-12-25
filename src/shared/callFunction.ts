import { InputError } from './errors'
import { supabase } from './supabase'

/**
 * Calls one of the functions in "supabase/functions". When they refuse, they
 * explain it in German in the answer, which is shown to the user.
 */
export async function callFunction<T>(name: string, body: Record<string, unknown> = {}) {
  const { data, error } = await supabase.functions.invoke<T>(name, { body })
  if (!error) return data
  const answer: { error?: string } | undefined = await (error.context as Response | undefined)
    ?.json?.()
    .catch(() => undefined)
  throw answer?.error ? new InputError(answer.error) : error
}
