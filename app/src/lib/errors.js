// Mengubah error Supabase menjadi pesan yang jelas untuk pengguna.
export const AUTH_ERROR = {
  NO_CONFIG: 'no_config',
  NO_SESSION: 'no_session',
  NO_PROFILE: 'no_profile',
  NO_ORG: 'no_org',
  RLS: 'rls',
  BAD_KEY: 'bad_key',
  UNKNOWN: 'unknown',
}

export function classifyError(error, fallbackKind) {
  if (!error) return null
  const status = error.status ?? error.statusCode
  const code = String(error.code ?? '')
  const message = String(error.message ?? '')

  if (fallbackKind === AUTH_ERROR.NO_SESSION) {
    return { kind: AUTH_ERROR.NO_SESSION, message: 'Sesi login tidak ditemukan atau sudah berakhir. Silakan masuk kembali.' }
  }
  if (/invalid api key|apikey|no api key/i.test(message) || (status === 401 && /jwt|api/i.test(message) && !/expired/i.test(message))) {
    return { kind: AUTH_ERROR.BAD_KEY, message: 'API key Supabase tidak valid. Periksa VITE_SUPABASE_URL dan VITE_SUPABASE_PUBLISHABLE_KEY di .env.local, lalu restart Vite.' }
  }
  if (/jwt expired/i.test(message)) {
    return { kind: AUTH_ERROR.NO_SESSION, message: 'Sesi login sudah kedaluwarsa. Silakan masuk kembali.' }
  }
  if (code === 'PGRST116') {
    return { kind: AUTH_ERROR.NO_PROFILE, message: 'Profil pengguna tidak ditemukan atau tidak terbaca (periksa tabel profiles dan kebijakan RLS-nya).' }
  }
  if (code === '42501' || status === 401 || status === 403 || /row-level security|permission denied/i.test(message)) {
    return { kind: AUTH_ERROR.RLS, message: 'Akses ditolak oleh kebijakan keamanan database (RLS). Pastikan Anda sudah login dan profil terhubung ke organisasi.' }
  }
  return { kind: AUTH_ERROR.UNKNOWN, message: message || 'Terjadi kesalahan tidak dikenal.' }
}

export function makeError(kind, message) {
  const error = new Error(message)
  error.kind = kind
  return error
}
