export function parseCsv(text) {
  const rows = []
  let row = []
  let value = ''
  let quoted = false

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    const next = text[index + 1]
    if (char === '"' && quoted && next === '"') {
      value += '"'
      index += 1
    } else if (char === '"') {
      quoted = !quoted
    } else if (char === ',' && !quoted) {
      row.push(value.trim())
      value = ''
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && next === '\n') index += 1
      row.push(value.trim())
      if (row.some(cell => cell !== '')) rows.push(row)
      row = []
      value = ''
    } else {
      value += char
    }
  }

  if (value || row.length) {
    row.push(value.trim())
    if (row.some(cell => cell !== '')) rows.push(row)
  }

  if (!rows.length) return { headers: [], rows: [] }
  const headers = rows[0].map(header => header.trim())
  return { headers, rows: rows.slice(1).map(cells => headers.reduce((record, header, index) => ({ ...record, [header]: cells[index] || '' }), {})) }
}

export function normalizeStudyType(value) {
  const normalized = String(value || '').toLowerCase().trim().replaceAll('-', '_').replaceAll(' ', '_')
  if (normalized.includes('production')) return 'production_study'
  if (normalized.includes('method')) return 'method_study'
  return 'time_study'
}

export function extractSheetId(value) {
  const match = String(value || '').match(/spreadsheets\/d\/([a-zA-Z0-9-_]+)/)
  return match?.[1] || String(value || '').trim()
}
