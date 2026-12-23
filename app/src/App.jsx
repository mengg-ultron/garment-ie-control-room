import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { listStudies, createStudy, createStudiesBatch, ensureStudyProcess, listTimeObservations, recordTimeObservation, getStudy, updateStudyStatus, submitStudyForApproval, getStudyApproval, reviewStudyApproval, listProductionOutputEvents, listDowntimes, recordProductionOutput, startDowntime, endDowntime, subscribeToProductionStudy, getTimeStudyAnalysis } from './lib/studies'
import { signIn } from './lib/auth'
import { useAuth } from './lib/AuthContext'
import { downloadCsv } from './lib/export'
import { extractSheetId, normalizeStudyType, parseCsv } from './lib/csv'

const navItems = [
  ['/', '▦', 'Beranda'],
  ['/studies', '▤', 'Studi Saya'],
  ['/sheets/import', '▥', 'Data'],
  ['/reports', '≡', 'Laporan'],
]

const studies = [
  { id: 'STD-2026-041', type: 'Time Study', style: 'Polo Pique Pria', line: 'Line Sewing A3', owner: 'Budi Santoso', status: 'In Progress', date: '21 Des 2026' },
  { id: 'STD-2026-040', type: 'Production Study', style: 'Kemeja Oxford L/S', line: 'Line A1', owner: 'Rina Sari', status: 'Waiting for Approval', date: '20 Des 2026' },
  { id: 'STD-2026-039', type: 'Method Study', style: 'Celana Chino', line: 'Line B2', owner: 'Dimas Putra', status: 'Approved', date: '18 Des 2026' },
  { id: 'STD-2026-038', type: 'Time Study', style: 'Jaket Harrington', line: 'Line C1', owner: 'Budi Santoso', status: 'Draft', date: '17 Des 2026' },
]

function App() {
  const location = useLocation()
  const navigate = useNavigate()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const activeItem = useMemo(() => {
    const exact = navItems.find(([path]) => location.pathname === path)
    if (exact) return exact[0]
    if (location.pathname.startsWith('/studies') || ['/time-study', '/production-study', '/analysis', '/approval'].includes(location.pathname)) return '/studies'
    return navItems.find(([path]) => path !== '/' && location.pathname.startsWith(path))?.[0] || '/'
  }, [location.pathname])

  const { configured, session, loading, displayName, roleLabel, organizationName, profileError, signOut } = useAuth()

  const isLogin = location.pathname === '/login'
  if (loading) return <div className="login-page"><div className="login-card"><div className="brand-mark large">IE</div><h1>Memeriksa sesi...</h1><p>Mohon tunggu sebentar.</p></div></div>
  if (isLogin) {
    if (session) return <Navigate to={location.state?.from || '/'} replace />
    return <Login onLogin={() => navigate(location.state?.from || '/', { replace: true })} notice={location.state?.reason} />
  }
  if (configured && !session) return <Navigate to="/login" replace state={{ from: location.pathname, reason: 'Silakan masuk untuk melanjutkan.' }} />

  const initials = (displayName || '?').split(/[\s@.]+/).filter(Boolean).slice(0, 2).map(part => part[0].toUpperCase()).join('')
  const handleLogout = async () => { await signOut(); navigate('/login', { replace: true }) }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <div className="brand-mark">IE</div>
          <div><strong>Garment IE</strong><span>Control Room</span></div>
        </div>
        <nav className="sidebar-nav" aria-label="Navigasi utama">
          {navItems.map(([path, icon, label]) => (
            <Link key={path} to={path} onClick={() => setSidebarOpen(false)} className={`nav-link ${activeItem === path ? 'active' : ''}`}>
              <span className="nav-icon">{icon}</span><span>{label}</span>
            </Link>
          ))}
          <Link to="/studies/new" onClick={() => setSidebarOpen(false)} className="create-study-cta"><span>+</span><strong>Buat Studi Baru</strong><small>Mulai dari 3 langkah sederhana</small></Link>
        </nav>
        <div className="plant-card"><strong>Pabrik Cikarang</strong><span>Plant A · Shift 1</span><span>07:00 – 15:00</span></div>
        <div className="user-card"><span className="avatar">{initials}</span><span><strong>{displayName || 'Mode demo'}</strong><small>{[roleLabel, organizationName].filter(Boolean).join(' · ') || 'Belum login'}</small></span></div>
        {configured && <button className="button secondary full" onClick={handleLogout}>Keluar</button>}
      </aside>
      <main className="main-area">
        <header className="topbar">
          <button className="mobile-menu" onClick={() => setSidebarOpen(!sidebarOpen)} aria-label="Buka menu">☰</button>
          <div className="global-search">⌕ <input placeholder="Cari ID studi, style, atau line..." /></div>
          <div className="topbar-actions"><button className="icon-button">♢<span className="notification-dot" /></button><span className="topbar-date">21 Des 2026</span></div>
        </header>
        <div className="page-content">
          {profileError && <div className="form-notice error-notice">{profileError.message}</div>}
          <PageRouter path={location.pathname} navigate={navigate} />
        </div>
      </main>
    </div>
  )
}

function PageRouter({ path, navigate }) {
  if (path === '/') return <DashboardV2 navigate={navigate} />
  if (path === '/studies') return <StudyList navigate={navigate} />
  if (path === '/studies/new') return <NewStudy navigate={navigate} />
  if (path === '/sheets/import') return <SheetImportPersisted />
  if (path === '/time-study') return <TimeStudyPersisted />
  if (path === '/production-study') return <ProductionStudyPersisted />
  if (path === '/analysis') return <AnalysisPersisted />
  if (path === '/approval') return <ApprovalPersisted />
  if (path === '/reports') return <ReportsPersisted navigate={navigate} />
  return <EmptyPage title="Halaman belum tersedia" />
}

function PageHeader({ eyebrow, title, description, action, onAction, secondaryAction, onSecondaryAction }) {
  return <div className="page-header"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1>{description && <p>{description}</p>}</div><div className="page-header-actions">{secondaryAction && <button className="button secondary" onClick={onSecondaryAction}>{secondaryAction}</button>}{action && <button className="button primary" onClick={onAction}>{action}</button>}</div></div>
}

function Dashboard({ navigate }) {
  return <>
    <PageHeader eyebrow="GARMENT IE CONTROL ROOM" title="Dasbor Utama" description="Ringkasan performa studi industrial engineering dan aktivitas produksi hari ini." action="+ Buat Studi Baru" onAction={() => navigate('/studies/new')} />
    <div className="kpi-grid">{[['Studi Aktif', '12', '+3 minggu ini', 'blue'], ['Rata-rata Cycle Time', '28,4 dtk', '-2,1% vs bulan lalu', 'teal'], ['Efisiensi Rata-rata', '88,4%', '+4,6% vs bulan lalu', 'green'], ['Total Downtime', '42 mnt', '-12 mnt vs kemarin', 'orange']].map(([label, value, note, tone]) => <div className="kpi-card" key={label}><div className="kpi-label">{label}</div><div className="kpi-value">{value}</div><div className={`kpi-note ${tone}`}>{note}</div></div>)}</div>
    <div className="dashboard-grid"><section className="panel span-2"><div className="panel-header"><div><h2>Studi Terbaru</h2><p>Aktivitas studi yang perlu dilanjutkan.</p></div><Link to="/studies" className="text-link">Lihat semua</Link></div><StudyTable rows={studies.slice(0, 3)} compact /></section><section className="panel"><div className="panel-header"><div><h2>Target vs Aktual</h2><p>Output produksi hari ini.</p></div></div><div className="bar-chart"><div className="bar-group"><span>Line A1</span><i style={{height: '78%'}} /><b>94,8%</b></div><div className="bar-group"><span>Line A3</span><i style={{height: '92%'}} /><b>112,4%</b></div><div className="bar-group"><span>Line B2</span><i style={{height: '68%'}} /><b>86,1%</b></div><div className="bar-group"><span>Line C1</span><i style={{height: '84%'}} /><b>101,8%</b></div></div></section></div>
  </>
}

function DashboardV2({ navigate }) {
  return <>
    <section className="dashboard-hero">
      <div>
        <div className="eyebrow">SENIN · 21 DESEMBER 2026 · SHIFT 1</div>
        <h1>Selamat pagi, Budi.</h1>
        <p>Berikut ringkasan studi dan performa line yang perlu Anda pantau hari ini.</p>
      </div>
      <div className="hero-actions"><button className="button secondary">▣ Export ringkasan</button><button className="button primary" onClick={() => navigate('/studies/new')}>+ Buat Studi Baru</button></div>
    </section>
    <div className="dashboard-status"><span className="live-pulse" /> Semua sistem operasional <span className="status-divider" /> <b>12 studi aktif</b><span className="status-divider" /><span>Sinkron terakhir 2 menit lalu</span></div>
    <div className="kpi-grid rich-kpis">{[['Studi Aktif', '12', '3 perlu ditindaklanjuti', '▤', 'blue'], ['Rata-rata Cycle Time', '28,4 dtk', '−2,1% vs bulan lalu', '◷', 'teal'], ['Efisiensi Rata-rata', '88,4%', '+4,6% vs bulan lalu', '↗', 'green'], ['Total Downtime', '42 mnt', '−12 mnt vs kemarin', 'Ⅱ', 'orange']].map(([label, value, note, icon, tone]) => <div className={`kpi-card rich ${tone}`} key={label}><div className="kpi-top"><span className="kpi-label">{label}</span><span className="kpi-icon">{icon}</span></div><div className="kpi-value">{value}</div><div className={`kpi-note ${tone}`}>{note}</div></div>)}</div>
    <div className="dashboard-grid primary-grid"><section className="panel span-2 active-study-panel"><div className="panel-header"><div><div className="eyebrow">LIVE MONITORING</div><h2>Studi yang sedang berjalan</h2><p>Pengukuran aktif yang memerlukan perhatian saat ini.</p></div><Status label="3 aktif" /></div><div className="active-study-list"><button className="active-study-row" onClick={() => navigate('/time-study')}><span className="study-marker blue-marker">◷</span><span className="study-main"><strong>STD-2026-041 · Time Study</strong><small>Polo Pique Pria · Pasang Kerah Polo</small></span><span className="study-metric"><b>28,15 dtk</b><small>cycle time rata-rata</small></span><span className="row-arrow">→</span></button><button className="active-study-row" onClick={() => navigate('/production-study')}><span className="study-marker orange-marker">◉</span><span className="study-main"><strong>STD-2026-040 · Production Study</strong><small>Kemeja Oxford L/S · Line A1</small></span><span className="study-metric"><b>94,8%</b><small>target vs aktual</small></span><span className="row-arrow">→</span></button><button className="active-study-row"><span className="study-marker teal-marker">⌁</span><span className="study-main"><strong>STD-2026-039 · Method Study</strong><small>Celana Chino · workstation 04</small></span><span className="study-metric"><b>Review</b><small>menunggu analisis</small></span><span className="row-arrow">→</span></button></div></section><section className="panel performance-panel"><div className="panel-header"><div><div className="eyebrow">OUTPUT LINE</div><h2>Target vs Aktual</h2><p>Performa produksi hari ini.</p></div><button className="more-button">•••</button></div><div className="line-performance"><div className="performance-summary"><strong>98,4%</strong><span>rata-rata pencapaian</span></div><div className="mini-bars"><div><i style={{height:'72%'}} /><span>A1</span></div><div><i style={{height:'92%'}} /><span>A3</span></div><div><i style={{height:'64%'}} /><span>B2</span></div><div><i style={{height:'83%'}} /><span>C1</span></div><div><i style={{height:'76%'}} /><span>C2</span></div></div><div className="performance-legend"><span><i className="legend-blue" /> Target</span><span><i className="legend-teal" /> Aktual</span></div></div></section></div>
    <div className="dashboard-grid secondary-grid"><section className="panel span-2"><div className="panel-header"><div><div className="eyebrow">WORKSPACE</div><h2>Studi terbaru</h2><p>Aktivitas studi yang paling baru diperbarui.</p></div><Link to="/studies" className="text-link">Lihat semua →</Link></div><StudyTable rows={studies.slice(0, 3)} compact /></section><section className="panel activity-panel"><div className="panel-header"><div><div className="eyebrow">AUDIT TRAIL</div><h2>Aktivitas terbaru</h2></div><button className="more-button">•••</button></div><div className="activity-list"><div><span className="activity-dot success-dot" /><p><b>STD-2026-040</b> dikirim untuk approval<span>8 menit lalu · Budi Santoso</span></p></div><div><span className="activity-dot blue-dot" /><p><b>STD-2026-041</b> pengukuran baru dimulai<span>22 menit lalu · Rudi Hartono</span></p></div><div><span className="activity-dot orange-dot" /><p><b>Line A1</b> mencatat downtime 4 menit<span>41 menit lalu · Production</span></p></div></div><Link to="/reports" className="activity-link">Buka activity history →</Link></section></div>
  </>
}

function StudyList({ navigate }) {
  const [liveRows, setLiveRows] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  useEffect(() => {
    let active = true
    listStudies().then(({ data, configured, error }) => {
      if (!active) return
      if (error) { setLoadError(error.message); return }
      if (!configured || !data?.length) return
      setLiveRows(data.map(row => ({ id: row.study_code, studyId: row.id, type: row.study_type.replaceAll('_', ' '), style: row.style_name || row.style_code, line: row.line_name || '-', owner: '-', status: row.status === 'waiting_approval' ? 'Waiting for Approval' : row.status.replaceAll('_', ' '), date: row.study_date })))
    })
    return () => { active = false }
  }, [])
  const rows = liveRows || studies
  const filteredRows = rows.filter(row => {
    const haystack = `${row.id} ${row.type} ${row.style} ${row.line} ${row.owner}`.toLowerCase()
    const matchesQuery = haystack.includes(query.toLowerCase())
    const matchesType = typeFilter === 'all' || row.type.toLowerCase().replaceAll(' ', '_') === typeFilter
    const matchesStatus = statusFilter === 'all' || row.status.toLowerCase().replaceAll(' ', '_') === statusFilter
    return matchesQuery && matchesType && matchesStatus
  })
  const openStudy = row => navigate(`${studyWorkspacePath(row)}${row.studyId ? `?study=${row.studyId}` : ''}`)
  return <><PageHeader eyebrow="WORKSPACE" title="Studi Saya" description="Kelola seluruh studi Time Study, Production Study, dan Method Study." action="+ Buat Studi Baru" onAction={() => navigate('/studies/new')} /><div className="toolbar"><input className="input" value={query} onChange={event => setQuery(event.target.value)} placeholder="Cari ID, style, atau IE Engineer..." /><select className="input" value={typeFilter} onChange={event => setTypeFilter(event.target.value)}><option value="all">Semua tipe studi</option><option value="time_study">Time Study</option><option value="production_study">Production Study</option><option value="method_study">Method Study</option></select><select className="input" value={statusFilter} onChange={event => setStatusFilter(event.target.value)}><option value="all">Semua status</option><option value="draft">Draft</option><option value="in_progress">In Progress</option><option value="approved">Approved</option><option value="waiting_for_approval">Waiting for Approval</option></select></div>{loadError && <div className="form-notice error-notice">{loadError}</div>}<section className="panel"><div className="table-result-count">Menampilkan <b>{filteredRows.length}</b> dari {rows.length} studi</div><StudyTable rows={filteredRows} onOpen={openStudy} /></section></>
}

function studyWorkspacePath(row) {
  const type = String(row.type || '').toLowerCase()
  if (type.includes('production')) return '/production-study'
  if (type.includes('method')) return '/analysis'
  return '/time-study'
}

function StudyTable({ rows, compact, onOpen }) {
  return <div className="table-wrap"><table><thead><tr><th>Study ID</th><th>Tipe Studi</th><th>Style</th><th>Line</th><th>Owner</th><th>Status</th><th>Tanggal</th><th /></tr></thead><tbody>{rows.map(row => <tr key={row.id}><td className="mono">{row.id}</td><td>{row.type}</td><td><strong>{row.style}</strong></td><td>{row.line}</td><td>{row.owner}</td><td><Status label={row.status} /></td><td>{row.date}</td><td><button className="row-action" onClick={() => onOpen?.(row)}>Buka</button></td></tr>)}</tbody></table></div>
}

function NewStudy({ navigate }) {
  const [studyType, setStudyType] = useState('time_study')
  const [form, setForm] = useState({ styleCode: 'PL-2026-88', styleName: 'Polo Pique Pria', lineName: 'Line Sewing A3', department: 'Sewing', shiftName: 'Shift 1 (07:00 – 15:00)', targetOutput: '120', studyDate: new Date().toISOString().slice(0, 10) })
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const update = (key, value) => setForm(current => ({ ...current, [key]: value }))
  const targetPath = studyType === 'time_study' ? '/time-study' : studyType === 'production_study' ? '/production-study' : '/analysis'
  const saveStudy = async (goToStudy = false) => {
    setSaving(true)
    setError('')
    const input = { study_code: `STD-${new Date().getFullYear()}-${String(Date.now()).slice(-3)}`, study_type: studyType, status: 'draft', style_code: form.styleCode, style_name: form.styleName, line_name: form.lineName, department: form.department, shift_name: form.shiftName, target_output: Number(form.targetOutput) || null, study_date: form.studyDate }
    const result = await createStudy(input)
    setSaving(false)
    if (!result.configured) {
      setNotice('Mode demo: data belum dikirim ke Supabase. Isi .env.local untuk mengaktifkan penyimpanan.')
      if (goToStudy) navigate(targetPath)
      return
    }
    if (result.error) {
      setError(result.error.message || 'Studi belum dapat disimpan.')
      return
    }
    setNotice('Studi berhasil disimpan.')
    if (goToStudy) navigate(`${targetPath}?study=${result.data.id}`)
    else navigate('/studies')
  }
  const typeOptions = [['time_study', '◷', 'Time Study', 'Pengukuran cycle time dan kalkulasi SMV.'], ['production_study', '◉', 'Production Study', 'Pemantauan output, target, dan downtime line.'], ['method_study', '⌁', 'Method Study', 'Analisis gerakan dan tata letak workstation.']]
  return <><PageHeader eyebrow="WORKSPACE / STUDI BARU" title="Buat Studi Baru" description="Isi informasi inti, lalu lanjutkan ke ruang kerja pengukuran." /><div className="stepper"><span className="current">1 Pilih tipe studi</span><span>2 Informasi studi</span><span>3 Pengukuran</span><span>4 Analisis</span></div><form className="panel form-panel" onSubmit={event => { event.preventDefault(); saveStudy(true) }}><h2>Mulai dari informasi sederhana</h2><p className="panel-description">Data ini menjadi identitas studi dan dapat dilengkapi lagi setelah pengukuran.</p><div className="study-type-grid">{typeOptions.map(([value, icon, title, description]) => <button type="button" key={value} className={`study-type ${studyType === value ? 'selected' : ''}`} onClick={() => setStudyType(value)}><span className="type-icon">{icon}</span><strong>{title}</strong><small>{description}</small></button>)}</div><div className="form-grid"><label>Kode Style<input className="input" value={form.styleCode} onChange={event => update('styleCode', event.target.value)} required /></label><label>Nama Style<input className="input" value={form.styleName} onChange={event => update('styleName', event.target.value)} required /></label><label>Line Produksi<input className="input" value={form.lineName} onChange={event => update('lineName', event.target.value)} /></label><label>Departemen<input className="input" value={form.department} onChange={event => update('department', event.target.value)} /></label><label>Shift<input className="input" value={form.shiftName} onChange={event => update('shiftName', event.target.value)} /></label><label>Target Output (pcs/jam)<input className="input" type="number" min="1" value={form.targetOutput} onChange={event => update('targetOutput', event.target.value)} /></label><label>Tanggal Pelaksanaan<input className="input" type="date" value={form.studyDate} onChange={event => update('studyDate', event.target.value)} required /></label></div>{notice && <div className="form-notice success-notice">{notice}</div>}{error && <div className="form-notice error-notice">{error}</div>}<div className="form-actions"><button type="button" className="button secondary" onClick={() => navigate('/studies')}>Kembali</button><button type="button" className="button secondary" disabled={saving} onClick={() => saveStudy(false)}>Simpan Draf</button><button type="submit" className="button primary" disabled={saving}>{saving ? 'Menyimpan...' : 'Mulai Pengukuran →'}</button></div></form></>
}

function SheetImportPersisted() {
  const [sheetUrl, setSheetUrl] = useState('')
  const [sheetName, setSheetName] = useState('Study_Info')
  const [preview, setPreview] = useState({ headers: [], rows: [] })
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const loadPreview = async () => {
    setBusy(true)
    setMessage('')
    setError('')
    try {
      const sheetId = extractSheetId(sheetUrl)
      if (!sheetId) throw new Error('Masukkan URL Google Sheet terlebih dahulu.')
      const csvUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(sheetName || 'Study_Info')}`
      const response = await fetch(csvUrl)
      if (!response.ok) throw new Error('Google Sheet tidak dapat dibaca. Pastikan aksesnya Anyone with the link → Viewer.')
      const parsed = parseCsv(await response.text())
      if (!parsed.headers.length || !parsed.rows.length) throw new Error('Worksheet belum memiliki baris data.')
      setPreview(parsed)
      setMessage(`${parsed.rows.length} baris berhasil dibaca dari worksheet ${sheetName || 'Study_Info'}.`)
    } catch (loadError) {
      setPreview({ headers: [], rows: [] })
      setError(loadError.message || 'Google Sheet gagal dibaca.')
    } finally {
      setBusy(false)
    }
  }

  const valueFrom = (row, aliases) => {
    const entry = Object.entries(row).find(([key]) => aliases.includes(key.toLowerCase().replace(/[^a-z0-9]+/g, '_')))
    return entry?.[1]?.trim() || ''
  }

  const importStudies = async () => {
    setBusy(true)
    setMessage('')
    setError('')
    const payload = preview.rows.map(row => ({
      study_code: valueFrom(row, ['study_code', 'study_id', 'id']),
      study_type: normalizeStudyType(valueFrom(row, ['study_type', 'type', 'tipe_studi'])),
      status: 'draft',
      style_code: valueFrom(row, ['style_code', 'style', 'kode_style']),
      style_name: valueFrom(row, ['style_name', 'nama_style']),
      line_name: valueFrom(row, ['line_name', 'line', 'line_produksi']),
      department: valueFrom(row, ['department', 'departemen']) || 'Sewing',
      shift_name: valueFrom(row, ['shift_name', 'shift']),
      target_output: Number(valueFrom(row, ['target_output', 'target', 'target_output_pcs_jam'])) || null,
      study_date: valueFrom(row, ['study_date', 'date', 'tanggal']) || new Date().toISOString().slice(0, 10),
    })).filter(row => row.study_code && row.style_code)

    if (!payload.length) {
      setBusy(false)
      setError('Tidak ada baris valid. Minimal kolom yang wajib diisi: study_code dan style_code.')
      return
    }
    const result = await createStudiesBatch(payload)
    setBusy(false)
    if (result.error) setError(result.error.message)
    else setMessage(`${result.data.length} studi berhasil diimpor ke Supabase.`)
  }

  return <><PageHeader eyebrow="INTEGRASI DATA" title="Impor Google Sheet" description="Baca worksheet Study_Info dan masukkan data studi ke Supabase." /><div className="import-grid"><section className="panel"><div className="sheet-connect-form"><div className="sheet-help"><strong>Persiapan Google Sheet</strong><span>Set Share menjadi Anyone with the link → Viewer. Jangan gunakan sheet berisi data rahasia pada mode ini.</span></div><label>URL Google Sheet<input className="input" value={sheetUrl} onChange={event => setSheetUrl(event.target.value)} placeholder="https://docs.google.com/spreadsheets/d/..." /></label><label>Nama Worksheet<input className="input" value={sheetName} onChange={event => setSheetName(event.target.value)} placeholder="Study_Info" /></label><div className="sheet-action-row"><button className="button primary" disabled={busy} onClick={loadPreview}>{busy ? 'Membaca...' : 'Tampilkan Preview'}</button><a className="button secondary" href="/templates/Study_Info.csv" download>↓ Download Template</a></div>{message && <div className="form-notice success-notice">{message}</div>}{error && <div className="form-notice error-notice">{error}</div>}</div></section><section className="panel"><h2>Format Study_Info</h2><p className="panel-description">Kolom wajib: <b>study_code</b> dan <b>style_code</b>. Kolom lain akan dipetakan otomatis.</p><div className="template-list">{['study_code', 'study_type', 'style_code', 'style_name', 'line_name', 'department', 'shift_name', 'target_output', 'study_date'].map(name => <div className="template-row" key={name}><span>▤</span><strong>{name}</strong><span className="muted">Kolom</span></div>)}</div></section></div>{preview.headers.length > 0 && <section className="panel sheet-preview"><div className="panel-header"><div><div className="eyebrow">PREVIEW DATA</div><h2>{preview.rows.length} baris siap diimpor</h2><p>Periksa struktur data sebelum disimpan.</p></div><button className="button primary" disabled={busy} onClick={importStudies}>{busy ? 'Mengimpor...' : 'Import ke Supabase'}</button></div><div className="table-wrap"><table><thead><tr>{preview.headers.map(header => <th key={header}>{header}</th>)}</tr></thead><tbody>{preview.rows.slice(0, 8).map((row, index) => <tr key={index}>{preview.headers.map(header => <td key={header}>{row[header]}</td>)}</tr>)}</tbody></table></div>{preview.rows.length > 8 && <p className="muted preview-note">Menampilkan 8 baris pertama dari {preview.rows.length} baris.</p>}</section>}</>
}

function SheetImport() {
  return <><PageHeader eyebrow="INTEGRASI DATA" title="Impor Google Sheet" description="Hubungkan template Google Sheet untuk mengisi master data dan parameter studi." /><div className="import-grid"><section className="panel"><div className="upload-box"><div className="upload-icon">▥</div><h2>Hubungkan Google Sheet</h2><p>Gunakan template resmi agar kolom dapat dipetakan secara otomatis.</p><button className="button primary">Hubungkan Google Sheet</button><span className="muted">atau unggah file .xlsx / .csv</span></div></section><section className="panel"><h2>Template yang didukung</h2><div className="template-list">{['Study_Info', 'Operators', 'Machines', 'Processes', 'Time_Observations', 'Production_Output', 'Downtime'].map(name => <div className="template-row" key={name}><span>▤</span><strong>{name}</strong><span className="muted">Worksheet</span></div>)}</div></section></div></>
}

function TimeStudy() {
  const [running, setRunning] = useState(false)
  const [elapsed, setElapsed] = useState(27.42)
  useEffect(() => { if (!running) return undefined; const id = setInterval(() => setElapsed(v => v + 0.1), 100); return () => clearInterval(id) }, [running])
  return <><PageHeader eyebrow="STD-2026-041 / TIME STUDY" title="Ruang Kerja Time Study" description="Pengukuran langsung cycle time per elemen kerja." /><div className="context-strip">{[['Style', 'Polo Pique Pria'], ['Line', 'Line Sewing A3'], ['Proses Aktif', 'Pasang Kerah Polo'], ['Operator', 'Rudi Hartono (OP-115)'], ['Mesin', 'SNLS-04'], ['Allowance', '15%']].map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div><div className="measurement-grid"><section className="panel timer-panel"><span className="kpi-label">STOPWATCH PENGUKURAN LANGSUNG</span><div className="timer">{formatTimer(elapsed)}</div><div className="timer-metrics"><div><span>Cycle Time Saat Ini</span><strong>{elapsed.toFixed(2).replace('.', ',')} dtk</strong></div><div><span>Rata-rata Cycle Time</span><strong>28,15 dtk</strong></div></div><div className="measure-actions"><button className="button primary large" onClick={() => setRunning(!running)}>{running ? 'Ⅱ Jeda' : '▶ Mulai / Catat Siklus'}</button><button className="button secondary large">↶ Undo</button><button className="button secondary large danger-text">↻ Reset</button></div></section><section className="panel rating-panel"><h2>Input Rating Operator</h2><p className="panel-description">Standar normal = 100%.</p><div className="rating-buttons"><button>95%</button><button className="selected">100%</button><button>105%</button></div><label>Nilai Rating Kustom (%)<input className="input" type="number" defaultValue="100" /></label><div className="formula-box"><span>Estimasi Basic Time</span><strong>28,15 dtk</strong></div></section></div><section className="panel"><div className="panel-header"><div><h2>Tabel Observasi Pengukuran</h2><p>Catatan siklus waktu per proses dan operator.</p></div><Status label="Pengukuran Aktif" /></div><StudyTable rows={[]} /></section></>
}

function ProductionStudy() { return <><PageHeader eyebrow="STD-2026-040 / PRODUCTION STUDY" title="Ruang Kerja Production Study" description="Pantau output line, target per jam, dan downtime secara langsung." /><div className="context-strip">{[['Style', 'Kemeja Oxford L/S'], ['Line', 'Line A1'], ['Operator', 'Tim Line A1'], ['Target', '270 pcs'], ['Shift', '07:00 – 15:00']].map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div><section className="panel production-timer"><span className="kpi-label">TIMER SESI PRODUKSI</span><div className="timer">02:14:35</div><div className="production-actions"><button className="button primary large">▣ Tambah Output <b>+10 pcs</b></button><button className="button warning large">Ⅱ Mulai Downtime</button><button className="button secondary large">▶ Akhiri Downtime</button></div><label>Alasan Downtime<select className="input"><option>Putus Benang / Ganti Bobbin</option><option>Jarum Patah</option><option>Tunggu Bahan dari Cutting</option><option>Perbaikan Mesin (Mekanik)</option></select></label></section><div className="dashboard-grid"><section className="panel"><div className="panel-header"><div><h2>Target vs Aktual</h2><p className="mono">256 / 270 pcs (94,8%)</p></div></div><div className="progress-track"><i style={{width: '94.8%'}} /></div><div className="timeline"><div><b>Output +10 pcs dicatat</b><span>09:14:20</span></div><div className="warning-line"><b>Downtime selesai: Putus Benang (4 mnt)</b><span>09:08:12</span></div><div><b>Output +10 pcs dicatat</b><span>09:01:45</span></div></div></section><section className="panel"><h2>Output per Jam</h2><div className="big-stat">114 <small>pcs/jam</small></div><p className="success-text">+4,2% dari target line</p></section></div></> }
function AnalysisPersisted() {
  const location = useLocation()
  const navigate = useNavigate()
  const studyId = useMemo(() => new URLSearchParams(location.search).get('study'), [location.search])
  const [result, setResult] = useState({ loading: Boolean(studyId), data: null, error: '' })
  const [approvalBusy, setApprovalBusy] = useState(false)

  useEffect(() => {
    if (!studyId) return undefined
    let active = true
    getTimeStudyAnalysis(studyId).then(response => {
      if (!active) return
      setResult({ loading: false, data: response.data, error: response.error?.message || '' })
    })
    return () => { active = false }
  }, [studyId])

  if (!studyId) return <Analysis />
  if (result.loading) return <div className="empty-page"><div className="empty-icon">◷</div><h1>Menghitung analisis...</h1><p>Data observasi sedang dimuat dari Supabase.</p></div>
  if (result.error) return <><PageHeader eyebrow="ANALISIS STUDI" title="Analisis belum tersedia" description="Data studi belum dapat dibaca dari Supabase." /><div className="form-notice error-notice">{result.error}</div></>

  const study = result.data?.study
  const processes = result.data?.processes || []
  const observations = processes.flatMap(process => process.observations)
  const averageCycle = observations.length ? observations.reduce((sum, observation) => sum + Number(observation.cycle_time_seconds || 0), 0) / observations.length : 0
  const averageBasic = observations.length ? observations.reduce((sum, observation) => sum + Number(observation.basic_time_seconds || 0), 0) / observations.length : 0
  const allowance = Number(study?.allowance || 1.15)
  const allowancePercent = Math.round((allowance - 1) * 100)
  const standardTime = averageBasic * allowance
  const smv = standardTime / 60
  const capacity = standardTime ? 3600 / standardTime : 0
  const target = Number(study?.target_output || 0)
  const efficiency = capacity ? target / capacity * 100 : 0
  const bottlenecks = processes.map(process => ({ name: process.process_name, average: process.observations.length ? process.observations.reduce((sum, observation) => sum + Number(observation.cycle_time_seconds || 0), 0) / process.observations.length : 0 })).filter(item => item.average > 0).sort((a, b) => b.average - a.average)
  const formatNumber = value => value.toFixed(2).replace('.', ',')
  const exportAnalysis = () => downloadCsv(`${study?.study_code || 'study'}-analysis.csv`, [['Study ID', 'Style', 'Line', 'Process', 'Observation No', 'Cycle Time (sec)', 'Rating (%)', 'Basic Time (sec)', 'Recorded At'], ...processes.flatMap(process => process.observations.map(observation => [study?.study_code, study?.style_name || study?.style_code, study?.line_name, process.process_name, observation.observation_no, observation.cycle_time_seconds, observation.rating_percent, observation.basic_time_seconds, observation.recorded_at]))])
  const submitApproval = async () => {
    if (!observations.length) {
      setResult(current => ({ ...current, error: 'Catat minimal satu observasi sebelum mengirim studi untuk approval.' }))
      return
    }
    setApprovalBusy(true)
    const response = await submitStudyForApproval(studyId, 'Hasil pengukuran siap direview oleh supervisor.')
    setApprovalBusy(false)
    if (response.error) setResult(current => ({ ...current, error: response.error.message }))
    else navigate(`/approval?study=${studyId}`)
  }

  return <><PageHeader eyebrow={`ANALISIS / ${study?.study_code || 'STUDI'}`} title="Hasil & Analisis" description={`${study?.style_name || study?.style_code || 'Studi'} · ${study?.line_name || 'Line belum diisi'}`} action={approvalBusy ? 'Mengirim...' : 'Kirim untuk Approval'} onAction={submitApproval} secondaryAction="Export CSV" onSecondaryAction={exportAnalysis} /><div className="kpi-grid">{[['Cycle Time', `${formatNumber(averageCycle)} dtk`, `${observations.length} observasi`], ['Basic Time', `${formatNumber(averageBasic)} dtk`, `rating dari observasi`], ['SMV', `${formatNumber(smv)} mnt`, `allowance ${allowancePercent}%`], ['Capacity', `${Math.round(capacity)} pcs/jam`, `target ${target || '-'} pcs/jam`], ['Standard Time', `${formatNumber(standardTime)} dtk`, `basic time × allowance`], ['Efficiency', `${formatNumber(efficiency)}%`, `target vs kapasitas`]].map(([label, value, note]) => <div className="kpi-card" key={label}><div className="kpi-label">{label}</div><div className="kpi-value">{value}</div><div className="kpi-note teal">{note}</div></div>)}</div>{!observations.length ? <section className="panel empty-analysis"><h2>Belum ada observasi</h2><p>Masuk ke ruang Time Study dan catat minimal satu siklus untuk menghasilkan analisis.</p></section> : <div className="dashboard-grid"><section className="panel span-2"><div className="panel-header"><div><h2>Ringkasan Kapasitas</h2><p>Perbandingan target line dengan kapasitas berdasarkan hasil pengukuran.</p></div></div><div className="analysis-summary-bar"><div><span>Target line</span><strong>{target || '-'} pcs/jam</strong></div><div><span>Kapasitas hasil study</span><strong>{Math.round(capacity)} pcs/jam</strong></div><div><span>Efisiensi</span><strong>{formatNumber(efficiency)}%</strong></div></div><div className="progress-track big-progress"><i style={{ width: `${Math.min(efficiency, 100)}%` }} /></div><div className="legend"><span className="blue-dot" /> Target <span className="teal-dot" /> Kapasitas hasil study</div></section><section className="panel"><div className="panel-header"><div><h2>Process Bottleneck</h2><p>Proses dengan cycle time tertinggi.</p></div></div>{bottlenecks.length ? bottlenecks.slice(0, 5).map(item => <div className="bottleneck" key={item.name}><b>{item.name}</b><span>{formatNumber(item.average)} dtk</span></div>) : <p>Belum ada data proses.</p>}</section></div>}<section className="panel"><div className="panel-header"><div><h2>Detail Observasi</h2><p>Data yang digunakan dalam perhitungan analisis.</p></div><span className="status success">{observations.length} observasi</span></div><div className="table-wrap"><table><thead><tr><th>Proses</th><th>Observasi</th><th>Cycle Time</th><th>Rating</th><th>Basic Time</th><th>Recorded At</th></tr></thead><tbody>{processes.flatMap(process => process.observations.map(observation => <tr key={observation.id}><td>{process.process_name}</td><td className="mono">#{observation.observation_no}</td><td className="mono">{formatNumber(Number(observation.cycle_time_seconds))} dtk</td><td>{Number(observation.rating_percent)}%</td><td className="mono">{formatNumber(Number(observation.basic_time_seconds))} dtk</td><td className="mono">{new Date(observation.recorded_at).toLocaleString('id-ID')}</td></tr>))}</tbody></table></div></section></>
}

function Analysis() { return <><PageHeader eyebrow="ANALISIS STUDI" title="Hasil & Analisis" description="Ringkasan hasil pengukuran dan indikator performa studi." action="Export Report" /><div className="kpi-grid">{[['Cycle Time', '28,15 dtk', 'per pcs'], ['SMV', '0,83 mnt', 'allowance 15%'], ['Capacity', '128 pcs/jam', '100% capacity'], ['Efficiency', '88,4%', 'target 85%']].map(([label, value, note]) => <div className="kpi-card" key={label}><div className="kpi-label">{label}</div><div className="kpi-value">{value}</div><div className="kpi-note teal">{note}</div></div>)}</div><div className="dashboard-grid"><section className="panel span-2"><h2>Target vs Aktual</h2><div className="analysis-chart"><div className="chart-line blue-line" /><div className="chart-line teal-line" /></div><div className="legend"><span className="blue-dot" /> Target <span className="teal-dot" /> Aktual</div></section><section className="panel"><h2>Process Bottleneck</h2><div className="bottleneck"><b>Pasang Kerah Polo</b><span>32,4 dtk</span></div><div className="bottleneck"><b>Top Stitch Kerah</b><span>30,1 dtk</span></div><div className="bottleneck"><b>Join Shoulder</b><span>28,8 dtk</span></div></section></div></> }
function ApprovalPersisted() {
  const location = useLocation()
  const navigate = useNavigate()
  const { roleLabel } = useAuth()
  const studyId = useMemo(() => new URLSearchParams(location.search).get('study'), [location.search])
  const [result, setResult] = useState({ loading: Boolean(studyId), data: null, error: '' })
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!studyId) return undefined
    let active = true
    getStudyApproval(studyId).then(response => {
      if (!active) return
      setResult({ loading: false, data: response.data, error: response.error?.message || '' })
      setNote(response.data?.approval?.note || '')
    })
    return () => { active = false }
  }, [studyId])

  if (!studyId) return <Approval />
  if (result.loading) return <div className="empty-page"><div className="empty-icon">✓</div><h1>Memuat review...</h1><p>Data approval sedang dibaca dari Supabase.</p></div>
  if (result.error) return <><PageHeader eyebrow="REVIEW WORKFLOW" title="Approval belum tersedia" description="Data review belum dapat dibaca." /><div className="form-notice error-notice">{result.error}</div></>

  const study = result.data?.study
  const approval = result.data?.approval
  if (!approval) return <><PageHeader eyebrow="REVIEW WORKFLOW" title="Belum dikirim untuk approval" description="Kirim studi dari halaman Analisis terlebih dahulu." action="Kembali ke Studi" onAction={() => navigate('/studies')} /><section className="panel empty-analysis"><h2>Belum ada permintaan review</h2><p>Studi ini belum memiliki permintaan approval supervisor.</p></section></>

  const review = async decision => {
    if (!canReview) {
      setResult(current => ({ ...current, error: 'Hanya supervisor yang dapat memberikan keputusan approval.' }))
      return
    }
    setBusy(true)
    const response = await reviewStudyApproval({ approvalId: approval.id, studyId, decision, note })
    setBusy(false)
    if (response.error) setResult(current => ({ ...current, error: response.error.message }))
    else navigate('/studies')
  }
  const statusLabel = approval.status === 'approved' ? 'Approved' : approval.status === 'revision_requested' ? 'Revision Requested' : approval.status === 'rejected' ? 'Rejected' : 'Waiting for Approval'
  const isPending = approval.status === 'pending'
  const canReview = roleLabel === 'supervisor'

  return <><PageHeader eyebrow="REVIEW WORKFLOW" title="Persetujuan Supervisor" description="Review dan validasi hasil studi sebelum dirilis." /><section className="panel approval-card"><div className="approval-head"><div><Status label={statusLabel} /><h2>{study.study_code} · {study.study_type.replaceAll('_', ' ')}</h2><p>{study.style_name || study.style_code} · {study.line_name || '-'} · {study.department || 'Sewing'}</p></div><div className="approval-meta"><span>Dikirim untuk review</span><strong>{new Date(approval.created_at).toLocaleString('id-ID')}</strong><span>Reviewer ID: {approval.reviewer_id.slice(0, 8)}...</span></div></div><div className="approval-summary"><div><span>Target Output</span><strong>{study.target_output || '-'} pcs</strong></div><div><span>Allowance</span><strong>{Math.round((Number(study.allowance || 1.15) - 1) * 100)}%</strong></div><div><span>Status Studi</span><strong>{study.status}</strong></div><div><span>Status Approval</span><strong>{statusLabel}</strong></div></div><label>Catatan verifikasi<textarea className="input" rows="4" value={note} onChange={event => setNote(event.target.value)} disabled={!isPending} placeholder="Tulis catatan review supervisor..." /></label><div className="form-actions"><button className="button danger" disabled={busy || !isPending} onClick={() => review('rejected')}>Tolak</button><button className="button secondary" disabled={busy || !isPending} onClick={() => review('revision_requested')}>Minta Revisi</button><button className="button success" disabled={busy || !isPending} onClick={() => review('approved')}>✓ Setujui Laporan</button></div></section></>
  return <><PageHeader eyebrow="REVIEW WORKFLOW" title="Persetujuan Supervisor" description="Review dan validasi hasil studi sebelum dirilis." /><section className="panel approval-card"><div className="approval-head"><div><Status label={statusLabel} /><h2>{study.study_code} · {study.study_type.replaceAll('_', ' ')}</h2><p>{study.style_name || study.style_code} · {study.line_name || '-'} · {study.department || 'Sewing'}</p></div><div className="approval-meta"><span>Dikirim untuk review</span><strong>{new Date(approval.created_at).toLocaleString('id-ID')}</strong><span>Diajukan oleh: {(approval.requested_by || approval.reviewer_id || '').slice(0, 8)}...</span></div></div><div className="approval-summary"><div><span>Target Output</span><strong>{study.target_output || '-'} pcs</strong></div><div><span>Allowance</span><strong>{Math.round((Number(study.allowance || 1.15) - 1) * 100)}%</strong></div><div><span>Status Studi</span><strong>{study.status}</strong></div><div><span>Status Approval</span><strong>{statusLabel}</strong></div></div>{!canReview && isPending && <div className="form-notice error-notice">Role Anda adalah {roleLabel || 'belum ditentukan'}. Hanya user dengan role supervisor yang dapat memberikan keputusan approval.</div>}<label>Catatan verifikasi<textarea className="input" rows="4" value={note} onChange={event => setNote(event.target.value)} disabled={!isPending || !canReview} placeholder="Tulis catatan review supervisor..." /></label><div className="form-actions"><button className="button danger" disabled={busy || !isPending || !canReview} onClick={() => review('rejected')}>Tolak</button><button className="button secondary" disabled={busy || !isPending || !canReview} onClick={() => review('revision_requested')}>Minta Revisi</button><button className="button success" disabled={busy || !isPending || !canReview} onClick={() => review('approved')}>✓ Setujui Laporan</button></div></section></>
}

function Approval() { return <><PageHeader eyebrow="REVIEW WORKFLOW" title="Persetujuan Supervisor" description="Review dan validasi hasil studi sebelum dirilis." /><section className="panel approval-card"><div className="approval-head"><div><Status label="Waiting for Approval" /><h2>STD-2026-040 · Production Study</h2><p>Kemeja Oxford L/S · Line A1 · Rina Sari</p></div><div className="approval-meta"><span>Dikirim oleh</span><strong>Budi Santoso</strong><span>20 Des 2026, 16:42</span></div></div><div className="approval-summary"><div><span>Cycle Time</span><strong>31,6 dtk</strong></div><div><span>Output Aktual</span><strong>256 pcs</strong></div><div><span>Efficiency</span><strong>94,8%</strong></div><div><span>Downtime</span><strong>18 mnt</strong></div></div><label>Catatan verifikasi<textarea className="input" rows="4" defaultValue="Data cycle time dan allowance 15% sudah sesuai standar pabrik. Siap disetujui dan dirilis ke tim PPIC." /></label><div className="form-actions"><button className="button danger">Tolak</button><button className="button secondary">Minta Revisi</button><button className="button success">✓ Setujui Laporan</button></div></section></> }
function ReportsPersisted({ navigate }) {
  const [liveRows, setLiveRows] = useState(null)
  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    let active = true
    listStudies().then(({ data, configured, error }) => {
      if (!active) return
      if (error) { setLoadError(error.message); return }
      if (!configured || !data?.length) return
      setLiveRows(data.map(row => ({ id: row.study_code, studyId: row.id, type: row.study_type.replaceAll('_', ' '), style: row.style_name || row.style_code, line: row.line_name || '-', owner: '-', status: row.status === 'waiting_approval' ? 'Waiting for Approval' : row.status.replaceAll('_', ' '), date: row.study_date })))
    })
    return () => { active = false }
  }, [])

  const rows = liveRows || studies
  const filteredRows = rows.filter(row => {
    const haystack = `${row.id} ${row.type} ${row.style} ${row.line}`.toLowerCase()
    return haystack.includes(query.toLowerCase()) && (typeFilter === 'all' || row.type.toLowerCase().replaceAll(' ', '_') === typeFilter)
  })
  const openStudy = row => navigate(`${studyWorkspacePath(row)}${row.studyId ? `?study=${row.studyId}` : ''}`)
  const exportRegister = () => downloadCsv('garment-ie-study-register.csv', [['Study ID', 'Tipe Studi', 'Style', 'Line', 'Owner', 'Status', 'Tanggal'], ...filteredRows.map(row => [row.id, row.type, row.style, row.line, row.owner, row.status, row.date])])

  return <><PageHeader eyebrow="DOKUMEN" title="Laporan & Riwayat" description="Akses daftar studi dan export data untuk kebutuhan review." action="Export CSV" onAction={exportRegister} /><div className="toolbar"><input className="input" value={query} onChange={event => setQuery(event.target.value)} placeholder="Cari Study ID atau style..." /><select className="input" value={typeFilter} onChange={event => setTypeFilter(event.target.value)}><option value="all">Semua jenis studi</option><option value="time_study">Time Study</option><option value="production_study">Production Study</option><option value="method_study">Method Study</option></select></div>{loadError && <div className="form-notice error-notice">{loadError}</div>}<section className="panel"><div className="table-result-count">Menampilkan <b>{filteredRows.length}</b> laporan studi</div><StudyTable rows={filteredRows} onOpen={openStudy} /></section></>
}

function Reports() { return <><PageHeader eyebrow="DOKUMEN" title="Laporan & Riwayat" description="Akses laporan yang telah dibuat dan histori perubahan studi." /><div className="toolbar"><input className="input" placeholder="Cari Study ID atau style..." /><select className="input"><option>Semua jenis laporan</option><option>Time Study</option><option>Production Study</option></select><button className="button secondary">Export CSV</button></div><section className="panel"><StudyTable rows={studies.filter(s => s.status === 'Approved' || s.status === 'Waiting for Approval')} /></section></> }
function Status({ label }) { const cls = label.includes('Approved') || label.includes('Aktif') ? 'success' : label.includes('Waiting') ? 'warning' : label.includes('Draft') ? 'neutral' : 'blue'; return <span className={`status ${cls}`}>{label}</span> }
function EmptyPage({ title }) { return <div className="empty-page"><div className="empty-icon">⌁</div><h1>{title}</h1><p>Halaman ini akan dihubungkan pada fase berikutnya.</p></div> }
function Login({ onLogin, notice }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const submit = async event => {
    event.preventDefault()
    setBusy(true)
    setError('')
    const result = await signIn(email, password)
    setBusy(false)
    if (result.error) {
      setError(result.error.message || 'Email atau kata sandi tidak sesuai.')
      return
    }
    onLogin(result.data?.user)
  }
  return <div className="login-page"><form className="login-card" onSubmit={submit}><div className="brand-mark large">IE</div><div className="eyebrow">GARMENT IE CONTROL ROOM</div><h1>Masuk ke workspace</h1><p>Kelola studi industrial engineering dengan data yang terukur.</p><label>Email perusahaan<input className="input" value={email} onChange={event => setEmail(event.target.value)} type="email" required /></label><label>Kata sandi<input className="input" value={password} onChange={event => setPassword(event.target.value)} type="password" required /></label>{notice && !error && <div className="form-notice">{notice}</div>}{error && <div className="form-notice error-notice">{error}</div>}<button className="button primary full" disabled={busy}>{busy ? 'Memeriksa...' : 'Masuk'}</button><a href="#forgot" className="text-link center">Lupa kata sandi?</a></form></div>
}
function formatTimer(seconds) { const min = Math.floor(seconds / 60).toString().padStart(2, '0'); const sec = (seconds % 60).toFixed(2).padStart(5, '0'); return `${min}:${sec}` }

function formatObservationRow(row) {
  const cycle = Number(row.cycle_time_seconds || 0)
  const rating = Number(row.rating_percent || 100)
  const basic = Number(row.basic_time_seconds ?? cycle * rating / 100)
  const recordedAt = row.recorded_at ? new Date(row.recorded_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '-'
  return [String(row.observation_no).padStart(2, '0'), `${cycle.toFixed(2).replace('.', ',')} dtk`, `${rating}%`, `${basic.toFixed(2).replace('.', ',')} dtk`, recordedAt]
}

function TimeStudyPersisted() {
  const location = useLocation()
  const navigate = useNavigate()
  const studyId = useMemo(() => new URLSearchParams(location.search).get('study'), [location.search])
  const [running, setRunning] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [rating, setRating] = useState(100)
  const [studyProcessId, setStudyProcessId] = useState(null)
  const [laps, setLaps] = useState([])
  const [loadingData, setLoadingData] = useState(Boolean(studyId))
  const [saving, setSaving] = useState(false)
  const [dbError, setDbError] = useState('')

  useEffect(() => {
    if (!studyId) {
      setLoadingData(false)
      return undefined
    }
    let active = true
    const loadStudyData = async () => {
      setLoadingData(true)
      const studyResult = await getStudy(studyId)
      if (!active) return
      if (studyResult.error) {
        setDbError(studyResult.error.message)
        setLoadingData(false)
        return
      }
      if (studyResult.data?.status === 'draft') await updateStudyStatus(studyId, 'in_progress')
      const processResult = await ensureStudyProcess(studyId, 'Pasang Kerah Polo')
      if (!active) return
      if (processResult.error) {
        setDbError(processResult.error.message)
        setLoadingData(false)
        return
      }
      setStudyProcessId(processResult.data.id)
      const observations = await listTimeObservations(processResult.data.id)
      if (!active) return
      if (observations.error) setDbError(observations.error.message)
      else setLaps(observations.data.map(formatObservationRow))
      setLoadingData(false)
    }
    loadStudyData()
    return () => { active = false }
  }, [studyId])

  useEffect(() => {
    if (!running) return undefined
    const id = setInterval(() => setElapsed(value => value + 0.1), 100)
    return () => clearInterval(id)
  }, [running])

  const record = async () => {
    const cycleTime = Number(elapsed.toFixed(2))
    if (cycleTime <= 0 || saving || loadingData) return
    setDbError('')
    if (!studyId || !studyProcessId) {
      setLaps(rows => [...rows, [String(rows.length + 1).padStart(2, '0'), `${cycleTime.toFixed(2).replace('.', ',')} dtk`, `${rating}%`, `${(cycleTime * rating / 100).toFixed(2).replace('.', ',')} dtk`, new Date().toLocaleTimeString('id-ID')]])
      setElapsed(0)
      setRunning(true)
      return
    }
    setSaving(true)
    const result = await recordTimeObservation({ studyProcessId, observationNo: laps.length + 1, cycleTimeSeconds: cycleTime, ratingPercent: rating })
    setSaving(false)
    if (result.error) {
      setDbError(result.error.message)
      return
    }
    setLaps(rows => [...rows, formatObservationRow(result.data)])
    setElapsed(0)
    setRunning(true)
  }

  const average = laps.length ? laps.reduce((total, row) => total + Number(row[1].replace(',', '.').replace(' dtk', '')), 0) / laps.length : 0
  const basicTime = elapsed * rating / 100
  const finishStudy = async () => {
    if (!studyId) {
      navigate('/analysis')
      return
    }
    setSaving(true)
    const result = await updateStudyStatus(studyId, 'analysis')
    setSaving(false)
    if (result.error) setDbError(result.error.message)
    else navigate(`/analysis?study=${studyId}`)
  }
  return <>
    <div className="workspace-header"><div><div className="breadcrumb">Proyek Studi <span>›</span> {studyId ? 'Studi tersambung' : 'Mode demo'}</div><div className="workspace-title-row"><div><div className="eyebrow">TIME STUDY · PENGUKURAN LANGSUNG</div><h1>Pasang Kerah Polo</h1><p>Pengukuran cycle time per elemen kerja.</p></div><Status label={studyId ? 'Terhubung ke Supabase' : 'Mode demo'} /></div></div><div className="workspace-actions"><button className="button secondary">⋮</button><button className="button success" disabled={saving} onClick={finishStudy}>✓ Selesai Studi</button></div></div>
    <div className="context-strip enhanced-context">{[['Style', 'Polo Pique Pria'], ['Line', 'Line Sewing A3'], ['Proses Aktif', 'Pasang Kerah Polo'], ['Operator', 'Rudi Hartono (OP-115)'], ['Allowance', '15%'], ['Status Data', studyId ? 'Tersimpan online' : 'Belum terhubung']].map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
    {dbError && <div className="form-notice error-notice">{dbError}</div>}
    <div className="time-workspace-grid"><section className="panel live-clock-card"><div className="clock-top"><span className="eyebrow">STOPWATCH PENGUKURAN LANGSUNG</span><span className="recording-indicator"><i /> {saving ? 'Menyimpan' : running ? 'Merekam' : loadingData ? 'Memuat studi' : 'Siap mengukur'}</span></div><div className="timer live-timer">{formatTimer(elapsed)}</div><div className="timer-subtitle">Waktu siklus berjalan</div><div className="clock-stats"><div><span>Cycle Time saat ini</span><strong>{elapsed.toFixed(2).replace('.', ',')} dtk</strong></div><div><span>Rata-rata</span><strong>{average.toFixed(2).replace('.', ',')} dtk</strong></div><div><span>Observasi</span><strong>{String(laps.length).padStart(2, '0')}</strong></div></div><div className="clock-controls"><button className="button primary record-button" disabled={saving || loadingData} onClick={record}>● Catat Siklus</button><button className="button secondary large" disabled={saving} onClick={() => setRunning(value => !value)}>{running ? 'Ⅱ Jeda' : '▶ Mulai'}</button><button className="button secondary large" onClick={() => { setElapsed(0); setRunning(false) }}>↻ Reset</button></div><div className="keyboard-hint">Tekan <kbd>Space</kbd> untuk mulai/jeda · <kbd>Enter</kbd> untuk mencatat siklus</div></section><section className="panel rating-card"><div className="panel-header"><div><div className="eyebrow">RATING OPERATOR</div><h2>Input Rating</h2><p>Standar normal = 100%.</p></div><span className="help-badge">?</span></div><div className="rating-buttons large-rating">{[95, 100, 105].map(value => <button key={value} className={rating === value ? 'selected' : ''} onClick={() => setRating(value)}>{value}%</button>)}</div><label>Nilai kustom (%)<input className="input" type="number" min="0" value={rating} onChange={event => setRating(Number(event.target.value) || 0)} /></label><div className="basic-time-result"><span>Estimasi Basic Time</span><strong>{basicTime.toFixed(2).replace('.', ',')} dtk</strong><small>Cycle time × rating</small></div><div className="rating-note">Rating digunakan untuk menyesuaikan kecepatan operator terhadap standar normal.</div></section></div>
    <section className="panel observation-panel"><div className="panel-header"><div><div className="eyebrow">DATA PENGUKURAN</div><h2>Observasi Siklus</h2><p>Catatan waktu yang tersimpan untuk proses aktif.</p></div><span className="status success">{studyId ? 'Tersimpan di Supabase' : 'Mode demo'}</span></div><div className="table-wrap"><table className="observation-table"><thead><tr><th>No</th><th>Cycle Time</th><th>Rating</th><th>Basic Time</th><th>Waktu Catat</th><th>Status</th></tr></thead><tbody>{laps.map(row => <tr key={row[0]}><td className="mono">{row[0]}</td><td className="mono strong-cell">{row[1]}</td><td><span className="rating-pill">{row[2]}</span></td><td className="mono">{row[3]}</td><td className="mono muted-cell">{row[4]}</td><td><span className="status success">Tersimpan</span></td></tr>)}</tbody></table></div><div className="observation-footer"><span><b>{laps.length}</b> observasi tersimpan</span><span>Rata-rata cycle time <b>{average.toFixed(2).replace('.', ',')} dtk</b></span></div></section>
  </>
}

function TimeStudyV2() {
  const [running, setRunning] = useState(false)
  const [elapsed, setElapsed] = useState(27.42)
  const [laps, setLaps] = useState([
    ['01', '27,88 dtk', '100%', '27,88 dtk', '09:14:20'],
    ['02', '28,15 dtk', '100%', '28,15 dtk', '09:14:48'],
    ['03', '27,62 dtk', '95%', '26,24 dtk', '09:15:16'],
    ['04', '29,10 dtk', '105%', '30,56 dtk', '09:15:45'],
  ])
  useEffect(() => { if (!running) return undefined; const id = setInterval(() => setElapsed(v => v + 0.1), 100); return () => clearInterval(id) }, [running])
  const record = () => { setLaps(v => [...v, [String(v.length + 1).padStart(2, '0'), `${elapsed.toFixed(2).replace('.', ',')} dtk`, '100%', `${elapsed.toFixed(2).replace('.', ',')} dtk`, '09:16:12']]); setElapsed(0); setRunning(true) }
  return <>
    <div className="workspace-header"><div><div className="breadcrumb">Proyek Studi <span>›</span> STD-2026-041</div><div className="workspace-title-row"><div><div className="eyebrow">TIME STUDY · PENGUKURAN LANGSUNG</div><h1>Pasang Kerah Polo</h1><p>STD-2026-041 · Polo Pique Pria · Line Sewing A3</p></div><Status label="Pengukuran Aktif" /></div></div><div className="workspace-actions"><button className="button secondary">⋮</button><button className="button success">✓ Selesai Studi</button></div></div>
    <div className="context-strip enhanced-context">{[['Style', 'Polo Pique Pria'], ['Line', 'Line Sewing A3'], ['Operator', 'Rudi Hartono (OP-115)'], ['Mesin', 'SNLS-04'], ['Observer', 'Budi Santoso'], ['Allowance', '15%']].map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
    <div className="time-workspace-grid"><section className="panel live-clock-card"><div className="clock-top"><span className="eyebrow">STOPWATCH PENGUKURAN LANGSUNG</span><span className="recording-indicator"><i /> {running ? 'Merekam' : 'Siap mengukur'}</span></div><div className="timer live-timer">{formatTimer(elapsed)}</div><div className="timer-subtitle">Waktu siklus berjalan</div><div className="clock-stats"><div><span>Cycle Time saat ini</span><strong>{elapsed.toFixed(2).replace('.', ',')} dtk</strong></div><div><span>Rata-rata</span><strong>28,15 dtk</strong></div><div><span>Observasi</span><strong>{String(laps.length).padStart(2, '0')}</strong></div></div><div className="clock-controls"><button className="button primary record-button" onClick={record}>● Catat Siklus</button><button className="button secondary large" onClick={() => setRunning(!running)}>{running ? 'Ⅱ Jeda' : '▶ Mulai'}</button><button className="button secondary large" onClick={() => setElapsed(0)}>↻ Reset</button></div><div className="keyboard-hint">Tekan <kbd>Space</kbd> untuk mulai/jeda · <kbd>Enter</kbd> untuk mencatat siklus</div></section><section className="panel rating-card"><div className="panel-header"><div><div className="eyebrow">RATING OPERATOR</div><h2>Input Rating</h2><p>Standar normal = 100%.</p></div><span className="help-badge">?</span></div><div className="rating-buttons large-rating"><button>95%</button><button className="selected">100%</button><button>105%</button></div><label>Nilai kustom (%)<input className="input" type="number" defaultValue="100" /></label><div className="basic-time-result"><span>Estimasi Basic Time</span><strong>28,15 dtk</strong><small>Cycle time × rating</small></div><div className="rating-note">Rating digunakan untuk menyesuaikan kecepatan operator terhadap standar normal.</div></section></div>
    <section className="panel observation-panel"><div className="panel-header"><div><div className="eyebrow">DATA PENGUKURAN</div><h2>Observasi Siklus</h2><p>Catatan waktu yang telah direkam untuk proses aktif.</p></div><button className="button secondary">↓ Export data</button></div><div className="table-wrap"><table className="observation-table"><thead><tr><th>No</th><th>Cycle Time</th><th>Rating</th><th>Basic Time</th><th>Waktu Catat</th><th>Status</th><th /></tr></thead><tbody>{laps.map(row => <tr key={row[0]}><td className="mono">{row[0]}</td><td className="mono strong-cell">{row[1]}</td><td><span className="rating-pill">{row[2]}</span></td><td className="mono">{row[3]}</td><td className="mono muted-cell">{row[4]}</td><td><span className="status success">Tersimpan</span></td><td><button className="row-action">•••</button></td></tr>)}</tbody></table></div><div className="observation-footer"><span><b>{laps.length}</b> observasi tersimpan</span><span>Rata-rata cycle time <b>28,19 dtk</b></span><span>Variasi <b className="success-text">±0,72 dtk</b></span></div></section>
  </>
}

function formatSessionDuration(seconds) {
  const hours = Math.floor(seconds / 3600).toString().padStart(2, '0')
  const minutes = Math.floor((seconds % 3600) / 60).toString().padStart(2, '0')
  const remaining = Math.floor(seconds % 60).toString().padStart(2, '0')
  return `${hours}:${minutes}:${remaining}`
}

function ProductionStudyPersisted() {
  const location = useLocation()
  const navigate = useNavigate()
  const studyId = useMemo(() => new URLSearchParams(location.search).get('study'), [location.search])
  const [study, setStudy] = useState(null)
  const [outputEvents, setOutputEvents] = useState([])
  const [downtimeEvents, setDowntimeEvents] = useState([])
  const [reason, setReason] = useState('Putus Benang / Ganti Bobbin')
  const [demoOutput, setDemoOutput] = useState(256)
  const [demoDowntime, setDemoDowntime] = useState(false)
  const [sessionSeconds, setSessionSeconds] = useState(0)
  const [saving, setSaving] = useState(false)
  const [dbError, setDbError] = useState('')

  const refresh = useCallback(async () => {
    if (!studyId) return
    const [studyResult, outputResult, downtimeResult] = await Promise.all([
      getStudy(studyId),
      listProductionOutputEvents(studyId),
      listDowntimes(studyId),
    ])
    const firstError = studyResult.error || outputResult.error || downtimeResult.error
    if (firstError) setDbError(firstError.message)
    else {
      if (studyResult.data?.status === 'draft') await updateStudyStatus(studyId, 'in_progress')
      setStudy({ ...studyResult.data, status: studyResult.data?.status === 'draft' ? 'in_progress' : studyResult.data?.status })
      setOutputEvents(outputResult.data)
      setDowntimeEvents(downtimeResult.data)
      setDbError('')
    }
  }, [studyId])

  useEffect(() => {
    if (!studyId) return undefined
    refresh()
    return subscribeToProductionStudy(studyId, refresh)
  }, [studyId, refresh])

  useEffect(() => {
    const id = setInterval(() => setSessionSeconds(value => value + 1), 1000)
    return () => clearInterval(id)
  }, [])

  const output = studyId ? outputEvents.reduce((total, event) => total + Number(event.quantity || 0), 0) : demoOutput
  const target = studyId ? Number(study?.target_output || 0) : 270
  const activeDowntime = downtimeEvents.find(item => !item.ended_at)
  const downtimeActive = studyId ? Boolean(activeDowntime) : demoDowntime
  const downtimeMinutes = studyId ? downtimeEvents.reduce((total, item) => total + Number(item.duration_seconds || 0) / 60, 0) : 18
  const progress = target ? Math.min(output / target * 100, 100) : 0
  const outputPerHour = Math.round(output / Math.max(sessionSeconds / 3600, 1))

  const addOutput = async () => {
    if (!studyId) {
      setDemoOutput(value => value + 10)
      return
    }
    setSaving(true)
    const result = await recordProductionOutput(studyId, 10)
    if (result.error) setDbError(result.error.message)
    else await refresh()
    setSaving(false)
  }

  const toggleDowntime = async () => {
    if (!studyId) {
      setDemoDowntime(value => !value)
      return
    }
    setSaving(true)
    const result = activeDowntime ? await endDowntime(activeDowntime.id) : await startDowntime(studyId, reason)
    if (result.error) setDbError(result.error.message)
    else await refresh()
    setSaving(false)
  }

  const finishSession = async () => {
    if (!studyId) return
    setSaving(true)
    const result = await updateStudyStatus(studyId, 'analysis')
    setSaving(false)
    if (result.error) setDbError(result.error.message)
    else navigate('/reports')
  }

  const timeline = [
    ...outputEvents.map(event => ({ date: event.recorded_at, icon: '+', tone: 'output-event', title: `Output +${event.quantity} pcs dicatat`, detail: `Jumlah output menjadi ${output} pcs` })),
    ...downtimeEvents.map(event => ({ date: event.ended_at || event.started_at, icon: 'Ⅱ', tone: 'downtime-event', title: event.ended_at ? `Downtime selesai · ${event.reason}` : `Downtime dimulai · ${event.reason}`, detail: event.ended_at ? `Durasi downtime ${Math.round(Number(event.duration_seconds || 0) / 60)} menit` : 'Downtime sedang berjalan' })),
  ].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 5)

  return <>
    <div className="workspace-header"><div><div className="breadcrumb">Proyek Studi <span>›</span> {study?.study_code || (studyId ? 'Studi tersambung' : 'Mode demo')}</div><div className="workspace-title-row"><div><div className="eyebrow">PRODUCTION STUDY · LIVE MONITORING</div><h1>{study?.line_name || 'Line A1'} · {study?.style_name || 'Kemeja Oxford L/S'}</h1><p>Pemantauan output dan downtime line secara langsung.</p></div><Status label={studyId ? 'Terhubung ke Supabase' : 'Mode demo'} /></div></div><div className="workspace-actions"><button className="button secondary">⋮</button><button className="button success" disabled={saving} onClick={finishSession}>✓ Selesai Sesi</button></div></div>
    <div className="context-strip enhanced-context production-context">{[['Style', study?.style_name || 'Kemeja Oxford L/S'], ['Line', study?.line_name || 'Line A1'], ['Section', study?.department || 'Sewing'], ['Target', `${target} pcs`], ['Shift', study?.shift_name || '07:00 – 15:00'], ['Data', studyId ? 'Realtime' : 'Demo']].map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
    {dbError && <div className="form-notice error-notice">{dbError}</div>}
    <div className="production-workspace-grid"><section className="panel production-live-card"><div className="clock-top"><span className="eyebrow">TIMER SESI PRODUKSI</span><span className="recording-indicator"><i /> Sesi berjalan</span></div><div className="timer live-timer">{formatSessionDuration(sessionSeconds)}</div><div className="production-kpis"><div><span>Output aktual</span><strong>{output} <small>/ {target} pcs</small></strong></div><div><span>Output per jam</span><strong>{outputPerHour} <small>pcs/jam</small></strong></div><div><span>Downtime</span><strong className="orange-number">{Math.round(downtimeMinutes)} <small>menit</small></strong></div></div><div className="production-command-grid"><button className="command-button output-command" disabled={saving} onClick={addOutput}><span>▣</span><strong>+10 pcs</strong><small>Tambah output</small></button><button className={`command-button downtime-command ${downtimeActive ? 'active' : ''}`} disabled={saving} onClick={toggleDowntime}><span>Ⅱ</span><strong>{downtimeActive ? 'Akhiri' : 'Mulai'} downtime</strong><small>{downtimeActive ? 'Downtime sedang berjalan' : 'Catat waktu berhenti'}</small></button><button className="command-button secondary-command"><span>↶</span><strong>Undo terakhir</strong><small>Segera tersedia</small></button></div><label className="downtime-select">Alasan Downtime<select className="input" value={reason} onChange={event => setReason(event.target.value)}><option>Putus Benang / Ganti Bobbin</option><option>Jarum Patah</option><option>Tunggu Bahan dari Cutting</option><option>Perbaikan Mesin (Mekanik)</option><option>Ketidakseimbangan Line (Bottleneck)</option></select></label></section><aside className="panel production-status-card"><div className="panel-header"><div><div className="eyebrow">PERFORMA HARI INI</div><h2>Target vs Aktual</h2></div><span className="status success">{progress.toFixed(1)}%</span></div><div className="target-number"><strong>{output}</strong><span>/ {target} pcs</span></div><div className="progress-track big-progress"><i style={{width: `${progress}%`}} /></div><div className="target-labels"><span>0 pcs</span><b>Target {target} pcs</b><span>100%</span></div><div className="status-divider-wide" /><div className="small-stat-row"><span>Gap ke target</span><b>{Math.max(target - output, 0)} pcs</b></div><div className="small-stat-row"><span>Event output</span><b>{outputEvents.length}</b></div><div className="small-stat-row"><span>Downtime event</span><b>{downtimeEvents.length}</b></div></aside></div>
    <div className="dashboard-grid production-bottom-grid"><section className="panel span-2"><div className="panel-header"><div><div className="eyebrow">EVENT LOG</div><h2>Linimasa Output & Downtime</h2><p>{studyId ? 'Sinkron realtime dari Supabase.' : 'Mode demo belum menyimpan data.'}</p></div><button className="button secondary">Export log</button></div><div className="event-timeline">{timeline.length ? timeline.map((event, index) => <div className="event-item" key={`${event.date}-${index}`}><span className={`event-icon ${event.tone}`}>{event.icon}</span><div><b>{event.title}</b><small>{event.detail}</small></div><time>{new Date(event.date).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</time></div>) : <div className="empty-event">Belum ada event produksi.</div>}</div></section><section className="panel hourly-panel"><div className="panel-header"><div><div className="eyebrow">PER JAM</div><h2>Output</h2></div></div><div className="hourly-stat"><strong>{outputPerHour}</strong><span>pcs/jam</span></div><div className="hourly-bars"><i style={{height:'45%'}} /><i style={{height:'62%'}} /><i className="active" style={{height:'78%'}} /><i style={{height:'55%'}} /><i style={{height:'68%'}} /></div><div className="hour-labels"><span>07</span><span>08</span><span>09</span><span>10</span><span>11</span></div></section></div>
  </>
}

function ProductionStudyV2() {
  const [output, setOutput] = useState(256)
  const [downtime, setDowntime] = useState(false)
  return <>
    <div className="workspace-header"><div><div className="breadcrumb">Proyek Studi <span>›</span> STD-2026-040</div><div className="workspace-title-row"><div><div className="eyebrow">PRODUCTION STUDY · LIVE MONITORING</div><h1>Line A1 · Kemeja Oxford L/S</h1><p>Pemantauan output dan downtime line secara langsung.</p></div><Status label="Line Berjalan" /></div></div><div className="workspace-actions"><button className="button secondary">⋮</button><button className="button success">✓ Selesai Sesi</button></div></div>
    <div className="context-strip enhanced-context production-context">{[['Style', 'Kemeja Oxford L/S'], ['Line', 'Line A1'], ['Section', 'Sewing'], ['Target', '270 pcs'], ['Shift', '07:00 – 15:00'], ['Observer', 'Budi Santoso']].map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
    <div className="production-workspace-grid"><section className="panel production-live-card"><div className="clock-top"><span className="eyebrow">TIMER SESI PRODUKSI</span><span className="recording-indicator"><i /> Sesi berjalan</span></div><div className="timer live-timer">02:14:35</div><div className="production-kpis"><div><span>Output aktual</span><strong>{output} <small>/ 270 pcs</small></strong></div><div><span>Output per jam</span><strong>114 <small>pcs/jam</small></strong></div><div><span>Downtime</span><strong className="orange-number">18 <small>menit</small></strong></div></div><div className="production-command-grid"><button className="command-button output-command" onClick={() => setOutput(v => v + 10)}><span>▣</span><strong>+10 pcs</strong><small>Tambah output</small></button><button className={`command-button downtime-command ${downtime ? 'active' : ''}`} onClick={() => setDowntime(!downtime)}><span>Ⅱ</span><strong>{downtime ? 'Akhiri' : 'Mulai'} downtime</strong><small>{downtime ? 'Downtime sedang berjalan' : 'Catat waktu berhenti'}</small></button><button className="command-button secondary-command"><span>↶</span><strong>Undo terakhir</strong><small>Batalkan pencatatan</small></button></div><label className="downtime-select">Alasan Downtime<select className="input"><option>Putus Benang / Ganti Bobbin</option><option>Jarum Patah</option><option>Tunggu Bahan dari Cutting</option><option>Perbaikan Mesin (Mekanik)</option><option>Ketidakseimbangan Line (Bottleneck)</option></select></label></section><aside className="panel production-status-card"><div className="panel-header"><div><div className="eyebrow">PERFORMA HARI INI</div><h2>Target vs Aktual</h2></div><span className="status success">94,8%</span></div><div className="target-number"><strong>{output}</strong><span>/ 270 pcs</span></div><div className="progress-track big-progress"><i style={{width: `${Math.min(output / 270 * 100, 100)}%`}} /></div><div className="target-labels"><span>0 pcs</span><b>Target 270 pcs</b><span>100%</span></div><div className="status-divider-wide" /><div className="small-stat-row"><span>Gap ke target</span><b>{Math.max(270 - output, 0)} pcs</b></div><div className="small-stat-row"><span>Efisiensi line</span><b className="success-text">88,4%</b></div><div className="small-stat-row"><span>Estimasi akhir shift</span><b>+32 pcs</b></div></aside></div>
    <div className="dashboard-grid production-bottom-grid"><section className="panel span-2"><div className="panel-header"><div><div className="eyebrow">EVENT LOG</div><h2>Linimasa Output & Downtime</h2><p>Aktivitas pencatatan sesi produksi.</p></div><button className="button secondary">Export log</button></div><div className="event-timeline"><div className="event-item"><span className="event-icon output-event">+</span><div><b>Output +10 pcs dicatat</b><small>Jumlah output menjadi {output} pcs</small></div><time>09:14:20</time></div><div className="event-item"><span className="event-icon downtime-event">Ⅱ</span><div><b>Downtime selesai · Putus Benang</b><small>Durasi downtime 4 menit</small></div><time>09:08:12</time></div><div className="event-item"><span className="event-icon output-event">+</span><div><b>Output +10 pcs dicatat</b><small>Jumlah output menjadi 246 pcs</small></div><time>09:01:45</time></div></div></section><section className="panel hourly-panel"><div className="panel-header"><div><div className="eyebrow">PER JAM</div><h2>Output</h2></div></div><div className="hourly-stat"><strong>114</strong><span>pcs/jam</span></div><div className="hourly-bars"><i style={{height:'65%'}} /><i style={{height:'78%'}} /><i className="active" style={{height:'88%'}} /><i style={{height:'55%'}} /><i style={{height:'72%'}} /></div><div className="hour-labels"><span>07</span><span>08</span><span>09</span><span>10</span><span>11</span></div></section></div>
  </>
}

export default App
