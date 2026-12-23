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

export async function createStudiesBatch(inputs) {
  if (!supabase) return { data: [], error: makeError(AUTH_ERROR.NO_CONFIG, 'Supabase belum dikonfigurasi'), configured: false }

  const { session, error: sessionError } = await requireSession()
  if (sessionError) return { data: [], error: sessionError, configured: true }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('organization_id')
    .eq('id', session.user.id)
    .maybeSingle()

  if (profileError) return { data: [], error: wrap(profileError), configured: true }
  if (!profile?.organization_id) return { data: [], error: makeError(AUTH_ERROR.NO_ORG, 'Profil pengguna belum terhubung ke organisasi.'), configured: true }

  const payload = inputs.map(input => ({ ...input, organization_id: profile.organization_id, created_by: session.user.id }))
  const { data, error } = await supabase.from('studies').insert(payload).select()
  return { data: data ?? [], error: wrap(error), configured: true }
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

export async function getStudy(studyId) {
  if (!supabase) return { data: null, error: null, configured: false }

  const { error: sessionError } = await requireSession()
  if (sessionError) return { data: null, error: sessionError, configured: true }

  const { data, error } = await supabase
    .from('studies')
    .select('id, study_code, study_type, status, style_code, style_name, line_name, department, shift_name, target_output, allowance, study_date')
    .eq('id', studyId)
    .single()

  return { data, error: wrap(error), configured: true }
}

export async function updateStudyStatus(studyId, status) {
  if (!supabase) return { data: null, error: null, configured: false }

  const { error: sessionError } = await requireSession()
  if (sessionError) return { data: null, error: sessionError, configured: true }

  const { data, error } = await supabase
    .from('studies')
    .update({ status })
    .eq('id', studyId)
    .select('id, study_code, status, updated_at')
    .single()

  return { data, error: wrap(error), configured: true }
}

export async function submitStudyForApproval(studyId, note = '') {
  if (!supabase) return { data: null, error: null, configured: false }

  const { session, error: sessionError } = await requireSession()
  if (sessionError) return { data: null, error: sessionError, configured: true }

  const { data: pending, error: pendingError } = await supabase
    .from('study_approvals')
    .select('id, study_id, reviewer_id, status, note, created_at')
    .eq('study_id', studyId)
    .eq('status', 'pending')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (pendingError) return { data: null, error: wrap(pendingError), configured: true }
  if (pending) {
    await updateStudyStatus(studyId, 'waiting_approval')
    return { data: pending, error: null, configured: true }
  }

  const { data, error } = await supabase
    .from('study_approvals')
    .insert({ study_id: studyId, requested_by: session.user.id, status: 'pending', note })
    .select('id, study_id, reviewer_id, requested_by, status, note, created_at')
    .single()

  if (error) return { data: null, error: wrap(error), configured: true }
  const statusResult = await updateStudyStatus(studyId, 'waiting_approval')
  if (statusResult.error) return { data: null, error: statusResult.error, configured: true }
  return { data, error: null, configured: true }
}

export async function getStudyApproval(studyId) {
  if (!supabase) return { data: null, error: null, configured: false }

  const studyResult = await getStudy(studyId)
  if (studyResult.error) return { data: null, error: studyResult.error, configured: true }

  const { data: approval, error } = await supabase
    .from('study_approvals')
    .select('id, study_id, reviewer_id, requested_by, status, note, reviewed_at, created_at')
    .eq('study_id', studyId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  return { data: { study: studyResult.data, approval }, error: wrap(error), configured: true }
}

export async function reviewStudyApproval({ approvalId, studyId, decision, note }) {
  if (!supabase) return { data: null, error: null, configured: false }

  const { session, error: sessionError } = await requireSession()
  if (sessionError) return { data: null, error: sessionError, configured: true }

  const { data, error } = await supabase
    .from('study_approvals')
    .update({ reviewer_id: session.user.id, status: decision, note, reviewed_at: new Date().toISOString() })
    .eq('id', approvalId)
    .select('id, study_id, status, note, reviewed_at')
    .single()

  if (error) return { data: null, error: wrap(error), configured: true }
  const nextStudyStatus = decision === 'approved' ? 'approved' : 'analysis'
  const statusResult = await updateStudyStatus(studyId, nextStudyStatus)
  if (statusResult.error) return { data: null, error: statusResult.error, configured: true }
  return { data, error: null, configured: true }
}

export async function getTimeStudyAnalysis(studyId) {
  if (!supabase) return { data: null, error: null, configured: false }

  const studyResult = await getStudy(studyId)
  if (studyResult.error) return { data: null, error: studyResult.error, configured: true }

  const { data: processes, error: processError } = await supabase
    .from('study_processes')
    .select('id, sequence_no, process_name, smv')
    .eq('study_id', studyId)
    .order('sequence_no', { ascending: true })

  if (processError) return { data: null, error: wrap(processError), configured: true }
  const processIds = (processes ?? []).map(process => process.id)
  let observations = []

  if (processIds.length) {
    const { data, error } = await supabase
      .from('time_observations')
      .select('id, study_process_id, observation_no, cycle_time_seconds, rating_percent, basic_time_seconds, recorded_at')
      .in('study_process_id', processIds)
      .order('observation_no', { ascending: true })
    if (error) return { data: null, error: wrap(error), configured: true }
    observations = data ?? []
  }

  return {
    data: {
      study: studyResult.data,
      processes: (processes ?? []).map(process => ({
        ...process,
        observations: observations.filter(observation => observation.study_process_id === process.id),
      })),
    },
    error: null,
    configured: true,
  }
}

export async function listProductionOutputEvents(studyId) {
  if (!supabase) return { data: [], error: null, configured: false }

  const { error: sessionError } = await requireSession()
  if (sessionError) return { data: [], error: sessionError, configured: true }

  const { data, error } = await supabase
    .from('production_output_events')
    .select('id, quantity, recorded_at, note')
    .eq('study_id', studyId)
    .order('recorded_at', { ascending: false })

  return { data: data ?? [], error: wrap(error), configured: true }
}

export async function listDowntimes(studyId) {
  if (!supabase) return { data: [], error: null, configured: false }

  const { error: sessionError } = await requireSession()
  if (sessionError) return { data: [], error: sessionError, configured: true }

  const { data, error } = await supabase
    .from('downtimes')
    .select('id, reason, started_at, ended_at, duration_seconds, note')
    .eq('study_id', studyId)
    .order('started_at', { ascending: false })

  return { data: data ?? [], error: wrap(error), configured: true }
}

export async function startDowntime(studyId, reason, note) {
  if (!supabase) return { data: null, error: null, configured: false }

  const { session, error: sessionError } = await requireSession()
  if (sessionError) return { data: null, error: sessionError, configured: true }

  const { data, error } = await supabase
    .from('downtimes')
    .insert({ study_id: studyId, reason, started_at: new Date().toISOString(), recorded_by: session.user.id, note })
    .select('id, reason, started_at, ended_at, duration_seconds, note')
    .single()

  return { data, error: wrap(error), configured: true }
}

export async function endDowntime(downtimeId) {
  if (!supabase) return { data: null, error: null, configured: false }

  const { error: sessionError } = await requireSession()
  if (sessionError) return { data: null, error: sessionError, configured: true }

  const { data, error } = await supabase
    .from('downtimes')
    .update({ ended_at: new Date().toISOString() })
    .eq('id', downtimeId)
    .select('id, reason, started_at, ended_at, duration_seconds, note')
    .single()

  return { data, error: wrap(error), configured: true }
}

export function subscribeToProductionStudy(studyId, onChange) {
  if (!supabase || !studyId) return () => {}

  const channel = supabase
    .channel(`production-study-${studyId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'production_output_events', filter: `study_id=eq.${studyId}` }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'downtimes', filter: `study_id=eq.${studyId}` }, onChange)
    .subscribe()

  return () => { supabase.removeChannel(channel) }
}

export async function ensureStudyProcess(studyId, processName) {
  if (!supabase) return { data: null, error: null, configured: false }

  const { error: sessionError } = await requireSession()
  if (sessionError) return { data: null, error: sessionError, configured: true }

  const { data: existing, error: findError } = await supabase
    .from('study_processes')
    .select('id, study_id, sequence_no, process_name')
    .eq('study_id', studyId)
    .order('sequence_no', { ascending: true })
    .limit(1)
    .maybeSingle()

  if (findError) return { data: null, error: wrap(findError), configured: true }
  if (existing) return { data: existing, error: null, configured: true }

  const { data, error } = await supabase
    .from('study_processes')
    .insert({ study_id: studyId, sequence_no: 1, process_name: processName })
    .select('id, study_id, sequence_no, process_name')
    .single()

  if (error && (error.code === '23505' || error.message?.includes('study_processes_study_id_sequence_no_key'))) {
    const { data: concurrentProcess, error: retryError } = await supabase
      .from('study_processes')
      .select('id, study_id, sequence_no, process_name')
      .eq('study_id', studyId)
      .eq('sequence_no', 1)
      .maybeSingle()

    return { data: concurrentProcess, error: wrap(retryError), configured: true }
  }

  return { data, error: wrap(error), configured: true }
}

export async function listTimeObservations(studyProcessId) {
  if (!supabase) return { data: [], error: null, configured: false }

  const { error: sessionError } = await requireSession()
  if (sessionError) return { data: [], error: sessionError, configured: true }

  const { data, error } = await supabase
    .from('time_observations')
    .select('id, observation_no, cycle_time_seconds, rating_percent, basic_time_seconds, recorded_at, note')
    .eq('study_process_id', studyProcessId)
    .order('observation_no', { ascending: true })

  return { data: data ?? [], error: wrap(error), configured: true }
}

export async function recordTimeObservation({ studyProcessId, observationNo, cycleTimeSeconds, ratingPercent = 100, note }) {
  if (!supabase) return { data: null, error: null, configured: false }

  const { session, error: sessionError } = await requireSession()
  if (sessionError) return { data: null, error: sessionError, configured: true }

  const { data, error } = await supabase
    .from('time_observations')
    .insert({
      study_process_id: studyProcessId,
      observation_no: observationNo,
      cycle_time_seconds: cycleTimeSeconds,
      rating_percent: ratingPercent,
      recorded_by: session.user.id,
      note,
    })
    .select('id, observation_no, cycle_time_seconds, rating_percent, basic_time_seconds, recorded_at, note')
    .single()

  return { data, error: wrap(error), configured: true }
}
