import { supabase } from './supabaseClient'
import { classifyError } from './errors'

export async function signIn(email, password) {
  if (!supabase) {
    return { data: null, error: new Error('Supabase belum dikonfigurasi. Isi app/.env.local lalu restart Vite.'), configured: false }
  }

  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) {
    const invalid = /invalid login credentials/i.test(error.message)
    const info = invalid ? { message: 'Email atau kata sandi salah.' } : classifyError(error)
    return { data: null, error: new Error(info.message), configured: true }
  }
  return { data, error: null, configured: true }
}

export async function signOut() {
  if (!supabase) return { error: null, configured: false }
  const { error } = await supabase.auth.signOut()
  return { error, configured: true }
}
