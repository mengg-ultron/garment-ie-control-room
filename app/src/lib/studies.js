import { supabase } from './supabaseClient'
import { AUTH_ERROR, classifyError, makeError } from './errors'

async function requireSession() {
  const { data, error } = await supabase.auth.getSession()
  if (error || !data.session) {
    return { session: null, error: makeError(AUTH_ERROR.NO_SESSION, classifyError(error, AUTH_ERROR.NO_SESSION).message) }
  }
  return { session: data.session, error: null }
}

function wrap(error) {
  if (!error) return null
  const info = error.kind ? { kind: error.kind, message: error.message } : classifyError(error)
  return makeError(info.kind, info.message)
}

export async function listStudies() {
  if (!supabase) return { data: [], error: null, configured: false }

  const { error: sessionError } = await requireSession()
  if (sessionError) return { data: [], error: sessionError, configured: true }

  const { data, error } = await supabase
    .from('studies')
    .select('id, study_code, study_type, status, style_code, style_name, line_name, study_date, updated_at')
    .order('updated_at', { ascending: false })

  return { data: data ?? [], error: wrap(error), configured: true }
}

export async function createStudy(input) {
  if (!supabase) return { data: null, error: makeError(AUTH_ERROR.NO_CONFIG, 'Supabase belum dikonfigurasi'), configured: false }

  const { session, error: sessionError } = await requireSession()
  if (sessionError) return { data: null, error: sessionError, configured: true }
  const userId = session.user.id

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('organization_id')
    .eq('id', userId)
    .maybeSingle()

  if (profileError) return { data: null, error: wrap(profileError), configured: true }
  if (!profile) return { data: null, error: makeError(AUTH_ERROR.NO_PROFILE, 'Profil pengguna belum dibuat di tabel profiles.'), configured: true }
  if (!profile.organization_id) return { data: null, error: makeError(AUTH_ERROR.NO_ORG, 'Profil pengguna belum terhubung ke organisasi.'), configured: true }

  const { data, error } = await supabase
    .from('studies')
    .insert({ ...input, organization_id: profile.organization_id, created_by: userId })
    .select()
    .single()

  return { data, error: wrap(error), configured: true }
}

export async function recordProductionOutput(studyId, quantity = 1) {
  if (!supabase) return { data: null, error: makeError(AUTH_ERROR.NO_CONFIG, 'Supabase belum dikonfigurasi'), configured: false }
  const { session, error: sessionError } = await requireSession()
  if (sessionError) return { data: null, error: sessionError, configured: true }
  const { data, error } = await supabase
    .from('production_output_events')
    .insert({ study_id: studyId, quantity, recorded_by: session.user.id })
    .select()
    .single()
  return { data, error: wrap(error), configured: true }
}
