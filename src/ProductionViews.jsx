import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity, Archive, ArchiveRestore, ArrowLeftRight, CalendarDays, Check, ChevronDown, Clock3, GripVertical,
  LogOut, Mail, MapPin, Maximize, Minimize, MonitorPlay, Pause, Play, Plus, Save, Search, Send, Timer,
  Crosshair, Flag, Pencil, Settings2, SkipBack, SkipForward, Trash2, X, ZoomIn, ZoomOut,
} from 'lucide-react'
import {
  DEFAULT_MEMBER_COLOR, EVENT_TIME_ZONE, MAX_QUEUE_ITEMS, NOTE_DEPARTMENTS, NOTE_FILTER_DEPARTMENTS, calculateDrift, currentDateInZone, dateTimeInZone, formatClock, formatDuration, formatSignedOffset, formatTimelineMinute, getCueWidths, getPerformanceNumbers, isSceneChangeItem,
  isValidColor, isValidFullName, isValidQueueDuration, parseDuration, timelineSecondsAtPixel, timestampToMillis,
} from './timeline'
import { mapEditorClipboard, parseEditorClipboard } from './editorGrid'

const DEPARTMENT_LABELS = { ALL: 'KÕIK', HELI: 'HELI', VALGUS: 'VALGUS', VIDEO: 'VIDEO', MUU: 'MUU' }
const DEFAULT_COLORS = ['#7645ff', '#bd5c41', '#e58f98', '#176c68', '#e000d0', '#4a8d22', '#00a8bd', '#357de0']
const CUE_GAP_PX = 2
const EDITOR_COMPACT_QUERY = '(max-width: 1200px), (any-pointer: coarse) and (max-width: 1440px)'
const APP_VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev'

function useCompactEditorLayout() {
  const [compact, setCompact] = useState(() => typeof window !== 'undefined' && window.matchMedia?.(EDITOR_COMPACT_QUERY).matches === true)
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const media = window.matchMedia(EDITOR_COMPACT_QUERY)
    const update = event => setCompact(event.matches)
    update(media)
    if (media.addEventListener) media.addEventListener('change', update)
    else media.addListener?.(update)
    return () => {
      if (media.removeEventListener) media.removeEventListener('change', update)
      else media.removeListener?.(update)
    }
  }, [])
  return compact
}

function readStoredNumber(key, fallback, min, max) {
  try {
    const value = Number(localStorage.getItem(key))
    return Number.isFinite(value) && value >= min && value <= max ? value : fallback
  } catch { return fallback }
}

function matchesPerformance(item, search) {
  const needle = search.trim().toLocaleLowerCase('et')
  return !needle || `${item.title || ''} ${item.performer || ''}`.toLocaleLowerCase('et').includes(needle)
}

function SearchControl({ value, onChange, open, setOpen, placeholder = 'Otsi esinemist' }) {
  const inputRef = useRef(null)
  useEffect(() => { if (open) inputRef.current?.focus() }, [open])
  const close = () => { onChange(''); setOpen(false) }
  return open ? <div className="q-search-field" role="search"><Search size={15} aria-hidden="true"/><input ref={inputRef} type="search" value={value} onChange={event => onChange(event.target.value)} onKeyDown={event => { if (event.key === 'Escape') close() }} placeholder={placeholder} aria-label={placeholder}/><button type="button" onClick={close} aria-label="Sulge otsing"><X size={15}/></button></div>
    : <button className="q-search-trigger" type="button" onClick={() => setOpen(true)} aria-label="Otsi esinemist" title="Otsi esinemist"><Search size={16}/></button>
}

export function AuthScreen({ configured, busy, error, notice, onLogin, onReset }) {
  const [email, setEmail] = useState('')
  const [resetBusy, setResetBusy] = useState(false)
  const [resetCooldown, setResetCooldown] = useState(0)
  useEffect(() => {
    if (!resetCooldown) return undefined
    const timer = window.setInterval(() => setResetCooldown(value => Math.max(0, value - 1)), 1000)
    return () => window.clearInterval(timer)
  }, [resetCooldown > 0])
  const requestReset = async () => {
    if (busy || resetBusy || resetCooldown || !email.trim()) return
    setResetBusy(true)
    try {
      if (await onReset(email)) setResetCooldown(60)
    } finally { setResetBusy(false) }
  }
  if (!configured) return <main className="q-auth-screen"><section className="q-auth-card"><QueueMark/><p className="q-eyebrow">FIREBASE</p><h1>Seadista ühendus</h1><p>Lisa Firebase Web Appi seaded faili <code>.env.local</code>, seejärel käivita CueDeck uuesti.</p><a className="q-link" href="https://console.firebase.google.com/" target="_blank" rel="noreferrer">Ava Firebase Console</a></section></main>
  return <main className="q-auth-screen"><section className="q-auth-card"><h1>Logi sisse</h1>
    <form className="q-form" onSubmit={onLogin}>
      <label>E-post<input type="email" name="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} placeholder="nimi@kool.ee" required/></label>
      <label>Parool<input type="password" name="password" autoComplete="current-password" placeholder="Parool" required/></label>
      {error && <p className="q-alert" role="alert">{error}</p>}
      {notice && <p className="q-success" role="status">{notice}</p>}
      <button className="q-button q-button--primary" disabled={busy}>{busy ? 'Kontrollin…' : 'Logi sisse'}</button>
    </form>
    <button type="button" className="q-text-button q-reset" disabled={busy || resetBusy || resetCooldown > 0 || !email.trim()} onClick={requestReset}><Mail size={15}/>{resetBusy ? 'Saadan e-kirja…' : resetCooldown ? `Proovi uuesti ${resetCooldown} s pärast` : 'Esimene kord või unustasid parooli?'}</button>
    <p className="q-auth-foot"><a className="q-link" href={`${import.meta.env.BASE_URL}privacy.html`}>Andmekaitse</a></p>
  </section></main>
}

export function AccessScreen({ status, error, onRetry, onSignOut }) {
  const copy = status === 'invalid-name'
    ? ['Profiili nimi puudub', 'Lisa Firestore’i liikmeprofiilile nimi. Nimi võib koosneda ühest või mitmest sõnast.']
    : ['CueDecki ligipääs puudub', 'See e-posti aadress pole CueDecki liikmete nimekirjas. Ligipääsu haldab projekti omanik Firebase’is.']
  return <main className="q-auth-screen"><section className="q-auth-card"><QueueMark/><p className="q-eyebrow">CUEDECK ACCESS</p><h1>{copy[0]}</h1><p>{error || copy[1]}</p><div className="q-auth-actions"><button className="q-button" onClick={onRetry}>Proovi uuesti</button><button className="q-button q-button--quiet" onClick={onSignOut}><LogOut size={15}/>Logi välja</button></div></section></main>
}

export function MemberSetupScreen({ email, busy, error, onCreate, onSignOut }) {
  const [fullName, setFullName] = useState('')
  const validName = isValidFullName(fullName)
  return <main className="q-auth-screen"><section className="q-auth-card"><QueueMark/><p className="q-eyebrow">CUEDECK PROFILE</p><h1>Lisa oma nimi</h1><p>{email ? `${email} konto on lubatud. ` : ''}Sisesta nimi, mille järgi tiim sind ära tunneb. CueDeck loob profiili automaatselt.</p>
    <form className="q-form" onSubmit={event => { event.preventDefault(); if (validName) onCreate(fullName.trim()) }}>
      <label>Nimi<input autoComplete="name" maxLength={120} value={fullName} onChange={event => setFullName(event.target.value)} placeholder="Sergei Žuravljov" required/></label>
      {error && <p className="q-alert" role="alert">{error}</p>}
      <button className="q-button q-button--primary" disabled={busy || !validName}>{busy ? 'Loon profiili…' : 'Jätka'}</button>
    </form>
    <button type="button" className="q-text-button q-reset" onClick={onSignOut}><LogOut size={15}/>Logi välja</button>
  </section></main>
}

export function AppShell({ mode, setMode, canHost = false, onOpenSettings, children }) {
  return <div className="q-app-shell">
    <main className="q-main">
      <header className="q-topbar">
        <nav className="q-mode-nav" aria-label="Töörežiim">
          <ModeButton active={mode === 'production'} onClick={() => setMode('production')} icon={<MonitorPlay size={16}/>} label="Production"/>
          <ViewModeMenu mode={mode} setMode={setMode} canHost={canHost}/>
        </nav>
        <div className="q-topbar-actions"><FullscreenButton/><button className={`q-settings-button ${mode === 'settings' ? 'is-active' : ''}`} onClick={onOpenSettings} aria-label="Sätted" title="Sätted"><Settings2 size={17}/><span>Sätted</span></button></div>
      </header>
      <div className={`q-content ${mode === 'production' || mode === 'host' ? 'q-content--show' : ''} ${mode === 'edit' ? 'q-content--edit' : ''}`}>{children}</div>
    </main>
  </div>
}

function ModeButton({ active, onClick, icon, label }) {
  return <button className={`q-mode-button ${active ? 'is-active' : ''}`} aria-current={active ? 'page' : undefined} onClick={onClick}>{icon}<span>{label}</span></button>
}

function ViewModeMenu({ mode, setMode, canHost }) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)
  useEffect(() => {
    if (!open) return undefined
    const closeOutside = event => { if (!rootRef.current?.contains(event.target)) setOpen(false) }
    const closeOnEscape = event => { if (event.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => { document.removeEventListener('pointerdown', closeOutside); document.removeEventListener('keydown', closeOnEscape) }
  }, [open])
  const activeLabel = mode === 'host' ? 'Host' : mode === 'timer' ? 'Timer' : mode === 'edit' ? 'Edit' : 'Vaated'
  const choose = next => { setMode(next); setOpen(false) }
  return <div className="q-view-menu" ref={rootRef}>
    <button className={`q-view-menu-trigger ${mode === 'host' || mode === 'timer' || mode === 'edit' ? 'is-active' : ''}`} type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(value => !value)}>{activeLabel}<ChevronDown size={14}/></button>
    {open && <div className="q-view-menu-popover" aria-label="Muud vaated">
      {canHost && <button type="button" aria-pressed={mode === 'host'} onClick={() => choose('host')}><Activity size={15}/><span>Host</span></button>}
      <button type="button" aria-pressed={mode === 'edit'} onClick={() => choose('edit')}><Pencil size={15}/><span>Edit</span></button>
      <button type="button" aria-pressed={mode === 'timer'} onClick={() => choose('timer')}><Timer size={15}/><span>Timer</span></button>
    </div>}
  </div>
}

function FullscreenButton() {
  const [fullscreen, setFullscreen] = useState(false)
  useEffect(() => {
    const sync = () => setFullscreen(Boolean(document.fullscreenElement || document.webkitFullscreenElement))
    document.addEventListener('fullscreenchange', sync)
    document.addEventListener('webkitfullscreenchange', sync)
    return () => { document.removeEventListener('fullscreenchange', sync); document.removeEventListener('webkitfullscreenchange', sync) }
  }, [])
  const toggle = async () => {
    try {
      if (document.fullscreenElement || document.webkitFullscreenElement) {
        const exit = document.exitFullscreen || document.webkitExitFullscreen
        await exit?.call(document)
      } else {
        const request = document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen
        await request?.call(document.documentElement)
      }
    } catch { /* The browser may not allow fullscreen in this context. */ }
  }
  return <button className="q-fullscreen-button" type="button" onClick={toggle} aria-label={fullscreen ? 'Välju täisekraanist' : 'Lülita täisekraan sisse'} title={fullscreen ? 'Välju täisekraanist' : 'Täisekraan'}>{fullscreen ? <Minimize size={17}/> : <Maximize size={17}/>}</button>
}

function QueueMark() {
  return <div className="q-brand"><span className="q-brand-mark">C</span><strong>CueDeck</strong></div>
}

function NotePanel({ notes, as: Panel = 'div', rowAs: Row = 'div', className = '', renderActions, footer }) {
  if (!notes.length && !footer) return null
  return <Panel className={`q-note-panel ${className}`.trim()}>
    {notes.map(note => <Row className="q-note-row" key={note.id}>
      <b className="q-note-type">{DEPARTMENT_LABELS[note.department] || DEPARTMENT_LABELS.ALL}</b>
      <span className="q-note-body">{note.body}</span>
      {renderActions?.(note)}
    </Row>)}
    {footer}
  </Panel>
}

function EditorNoteActions({ item, note, noteBusy, onEditNote, onDeleteNote }) {
  return <span className="q-note-actions">
    <button className="q-icon-button" type="button" title="Muuda märkust" aria-label="Muuda märkust" disabled={noteBusy} onClick={() => onEditNote(item, note)}><Pencil size={14}/></button>
    <button className="q-icon-button q-icon-button--danger" type="button" title="Kustuta märkus" aria-label="Kustuta märkus" disabled={noteBusy} onClick={() => { if (window.confirm('Kustuta see märkus?')) onDeleteNote(item, note) }}><Trash2 size={14}/></button>
  </span>
}

export function ProductionView({
  mode, event, items, timeline, serverNow, selectedId, onSelect,
  notesByItem, noteFilters, onToggleNoteFilter,
  messages, messagesReady, directoryMembers, eventId, currentName, onSendMessage, chatError,
  onSkipBack, onSkipForward, onTogglePlay, onToggleAutoContinue, onJumpSelected, busy, clockWarning, networkOnline,
}) {
  const isHost = mode === 'host'
  const timelineItem = items[timeline.currentIndex] || null
  const currentIndex = isSceneChangeItem(timelineItem)
    ? (() => {
      const nextPerformance = items.findIndex((item, index) => index > timeline.currentIndex && !isSceneChangeItem(item))
      if (nextPerformance >= 0) return nextPerformance
      for (let index = timeline.currentIndex - 1; index >= 0; index -= 1) if (!isSceneChangeItem(items[index])) return index
      return -1
    })()
    : timeline.currentIndex
  const current = items[currentIndex] || null
  const currentNotes = current && !isSceneChangeItem(current)
    ? (notesByItem[current.id] || []).filter(note => note.department === 'ALL' || noteFilters.includes(note.department))
    : []
  const nextShows = currentIndex >= 0
    ? items.slice(currentIndex + 1).filter(item => !isSceneChangeItem(item))
    : items.filter(item => !isSceneChangeItem(item))
  const currentPerformanceNumber = current && !isSceneChangeItem(current)
    ? items.slice(0, currentIndex + 1).filter(item => !isSceneChangeItem(item)).length
    : null
  const driftValue = calculateDrift(event, timeline, serverNow)
  const drift = driftValue === null ? null : formatSignedOffset(driftValue)
  const [split, setSplitState] = useState(() => readStoredNumber('queue-chat-split', 66, 35, 85))
  const [workspaceHeight, setWorkspaceHeight] = useState(() => typeof window === 'undefined' ? 0 : window.innerHeight)
  const [resizing, setResizing] = useState(false)
  const workspaceRef = useRef(null)
  const scrollRef = useRef(null)
  const [zoom, setZoomState] = useState(() => readStoredNumber('queue-timeline-zoom', 1, .55, 6))
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const splitLimits = getSplitLimits(workspaceHeight || window.innerHeight)
  const setSplit = value => {
    const next = typeof value === 'function' ? value(split) : value
    setSplitState(next)
    try { localStorage.setItem('queue-chat-split', String(next)) } catch { /* Storage is optional. */ }
  }
  const setZoom = value => {
    const next = typeof value === 'function' ? value(zoom) : value
    setZoomState(next)
    try { localStorage.setItem('queue-timeline-zoom', String(next)) } catch { /* Storage is optional. */ }
  }
  const visibleShows = searchQuery.trim()
    ? items.filter(item => !isSceneChangeItem(item) && matchesPerformance(item, searchQuery))
    : nextShows

  useEffect(() => {
    const workspace = workspaceRef.current
    if (!workspace) return undefined
    let frame = 0
    const measure = () => {
      window.cancelAnimationFrame(frame)
      frame = window.requestAnimationFrame(() => {
        const height = Math.round(workspace.getBoundingClientRect().height || window.visualViewport?.height || window.innerHeight)
        if (height <= 0) return
        setWorkspaceHeight(current => current === height ? current : height)
        const limits = getSplitLimits(height)
        setSplitState(current => {
          const next = Math.max(limits.min, Math.min(limits.max, current))
          if (next !== current) {
            try { localStorage.setItem('queue-chat-split', String(next)) } catch { /* Storage is optional. */ }
          }
          return next
        })
      })
    }
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    let orientationTimer = 0
    const handleOrientationChange = () => {
      measure()
      window.clearTimeout(orientationTimer)
      orientationTimer = window.setTimeout(measure, 220)
    }
    observer?.observe(workspace)
    window.addEventListener('resize', measure, { passive: true })
    window.addEventListener('orientationchange', handleOrientationChange, { passive: true })
    window.screen?.orientation?.addEventListener?.('change', handleOrientationChange)
    window.visualViewport?.addEventListener('resize', measure, { passive: true })
    measure()
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', measure)
      window.removeEventListener('orientationchange', handleOrientationChange)
      window.screen?.orientation?.removeEventListener?.('change', handleOrientationChange)
      window.visualViewport?.removeEventListener('resize', measure)
      window.clearTimeout(orientationTimer)
      window.cancelAnimationFrame(frame)
    }
  }, [])

  useEffect(() => {
    if (!resizing) return
    const move = e => {
      const box = workspaceRef.current?.getBoundingClientRect()
      if (!box?.height) return
      const limits = getSplitLimits(box.height)
      setSplit(Math.max(limits.min, Math.min(limits.max, ((e.clientY - box.top) / box.height) * 100)))
    }
    const stop = () => setResizing(false)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', stop)
    window.addEventListener('pointercancel', stop)
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', stop); window.removeEventListener('pointercancel', stop) }
  }, [resizing])

  const offsets = useMemo(() => {
    let cursor = 0
    return items.map(item => {
      const start = cursor
      cursor += parseDuration(item.duration) ?? 0
      return start
    })
  }, [items])

  return <div className={`q-show-workspace ${resizing ? 'is-resizing' : ''}`} ref={workspaceRef} style={{ '--q-split': `${split}%` }}>
    <section className="q-production-pane">
      <div className="q-stage-strip">
        <div className={`q-stage-current ${current ? 'has-current' : ''}`} style={current ? { '--cue-color': current.color || DEFAULT_COLORS[Math.max(0, timeline.currentIndex) % DEFAULT_COLORS.length] } : undefined}>
          {current ? <>
            <div className="q-stage-number">{currentPerformanceNumber ? String(currentPerformanceNumber).padStart(2, '0') : <ArrowLeftRight size={17}/>}</div>
            <div className="q-stage-copy"><h1>{current.title}</h1>{current.performer && <p>{current.performer}</p>}
              {!!currentNotes.length && <NotePanel notes={currentNotes}/>}
            </div>
            {isHost && drift !== null && <div className={`q-drift ${drift.startsWith('−') ? 'is-ahead' : drift.startsWith('+') ? 'is-late' : ''}`} aria-label="Graafikust kõrvalekalle">{drift}</div>}
          </> : null}
        </div>
        {clockWarning && isHost && <div className="q-clock-warning" role="status" title={clockWarning}>Kella sünkroonimine vajab seadistamist</div>}
        {isHost && <div className="q-host-controls">
          <button className="q-transport" title="Eelmine segment" aria-label="Eelmine segment" disabled={!items.length || busy} onClick={onSkipBack}><SkipBack size={22}/></button>
          <button className={`q-play-button ${timeline.effectiveStatus === 'playing' ? 'is-playing' : 'is-paused'}`} title={timeline.effectiveStatus === 'playing' ? 'Paus' : 'Esita'} aria-label={timeline.effectiveStatus === 'playing' ? 'Paus' : 'Esita'} disabled={!items.length || busy} onClick={onTogglePlay}>{timeline.effectiveStatus === 'playing' ? <Pause size={24} fill="currentColor"/> : <Play size={24} fill="currentColor"/>}</button>
          <button className="q-transport" title="Järgmine segment" aria-label="Järgmine segment" disabled={!items.length || busy} onClick={onSkipForward}><SkipForward size={22}/></button>
          <button className="q-jump-button" type="button" title="Mine valitud cue juurde" aria-label="Mine valitud cue juurde" disabled={!selectedId || !items.some(item => item.id === selectedId) || selectedId === timeline.itemId || busy} onClick={onJumpSelected}><Crosshair size={21}/></button>
          <button className={`q-auto-continue ${timeline.autoContinue ? 'is-active' : ''}`} type="button" title={timeline.autoContinue ? 'Peatu iga segmendi lõpus' : 'Jätka automaatselt järgmise segmendiga'} aria-pressed={timeline.autoContinue === true} disabled={!items.length || busy} onClick={onToggleAutoContinue}>AUTOSKIP</button>
        </div>}
      </div>

      <CueTimeline items={items} offsets={offsets} timeline={timeline} selectedId={selectedId} onSelect={isHost ? onSelect : undefined} zoom={zoom} setZoom={setZoom} viewportRef={scrollRef}/>

      <section className="q-up-next" aria-label="Järgmised esinemised">
        <nav className="q-note-filters" aria-label="Märkmete filter">{NOTE_FILTER_DEPARTMENTS.map(department => <button key={department} className={noteFilters.includes(department) ? 'is-active' : ''} aria-pressed={noteFilters.includes(department)} onClick={() => onToggleNoteFilter(department)}>{DEPARTMENT_LABELS[department] || department}</button>)}<SearchControl value={searchQuery} onChange={setSearchQuery} open={searchOpen} setOpen={setSearchOpen}/></nav>
        <div className="q-upcoming-list">{visibleShows.map(item => {
          const index = items.findIndex(row => row.id === item.id)
          const number = items.slice(0, index + 1).filter(row => !isSceneChangeItem(row)).length
          const notes = (notesByItem[item.id] || []).filter(note => note.department === 'ALL' || noteFilters.includes(note.department))
          const isCurrent = index === currentIndex
          const isPast = currentIndex >= 0 && index < currentIndex
          return <article key={item.id} className={`q-queue-row ${isHost && selectedId === item.id ? 'is-selected' : ''} ${isCurrent ? 'is-current' : ''} ${isPast ? 'is-past' : ''}`} style={{ '--cue-color': item.color || DEFAULT_COLORS[index % DEFAULT_COLORS.length] }}>
            <button className="q-queue-select" onClick={() => isHost && onSelect(item.id)} disabled={!isHost} aria-label={`Vali ${item.title}`} aria-pressed={isHost && selectedId === item.id}>
              <span className="q-queue-number">{String(number).padStart(2, '0')}</span>
              <span className="q-queue-main"><strong>{item.title}</strong>{item.performer && <small>{item.performer}</small>}
                {!!notes.length && <NotePanel as="span" rowAs="span" notes={notes}/>}
              </span>
              <span className="q-queue-time">{formatClock(offsets[index] || 0)}</span>
              <span className="q-queue-duration">{item.duration || '00:00'}</span>
            </button>
          </article>
        })}
        {!visibleShows.length && <div className="q-queue-empty">{searchQuery.trim() ? 'Otsingule vastavaid esinemisi ei leitud.' : items.length ? 'Järgmisi esinemisi pole.' : 'Järjekord on tühi.'}</div>}</div>
      </section>
    </section>

    <div className="q-show-splitter" role="separator" aria-label="Muuda vestluse suurust" aria-orientation="horizontal" aria-valuemin={Math.round(splitLimits.min)} aria-valuemax={Math.round(splitLimits.max)} aria-valuenow={Math.round(split)} tabIndex={0} onPointerDown={e => { e.preventDefault(); setResizing(true) }} onKeyDown={e => { if (e.key === 'ArrowUp') setSplit(v => Math.min(splitLimits.max, v + 3)); if (e.key === 'ArrowDown') setSplit(v => Math.max(splitLimits.min, v - 3)) }}><span/></div>
    <section className="q-chat-pane"><ChatPanel eventId={eventId} messages={messages} messagesReady={messagesReady} directoryMembers={directoryMembers} currentName={currentName} onSend={onSendMessage} error={chatError} networkOnline={networkOnline}/></section>
  </div>
}

export function CountdownView({ items, timeline, offline, onExit }) {
  const current = items[timeline.currentIndex] || null
  const segment = timeline.starts[timeline.currentIndex]
  const remaining = current && !isSceneChangeItem(current) && segment
    ? Math.ceil(Math.max(0, segment.end - timeline.positionSeconds))
    : 0
  const timerClass = remaining === 0 ? 'is-ended' : remaining <= 30 ? 'is-warning' : ''
  const displayTime = formatTimer(remaining)
  const onExitRef = useRef(onExit)
  onExitRef.current = onExit
  useEffect(() => {
    const handleKey = event => { if (event.key === 'Escape') onExitRef.current() }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [])
  return <main className="q-countdown-screen">
    {offline && <div className="q-offline-alert" role="alert">Internetiühendus katkes. Taimer töötab seni kohaliku ajastuse järgi.</div>}
    <output className={`q-countdown-time ${timerClass} ${current && isSceneChangeItem(current) ? 'is-transition' : ''}`} role="timer" aria-live="off" aria-label={current && isSceneChangeItem(current) ? 'Lava vahetus' : `Aega esinemise lõpuni ${displayTime}`}>{displayTime}</output>
    <div className="q-countdown-controls"><FullscreenButton/><button className="q-fullscreen-button" type="button" onClick={onExit} aria-label="Välju taimerist" title="Välju taimerist"><X size={17}/></button></div>
  </main>
}

function formatTimer(totalSeconds) {
  const safeSeconds = Math.max(0, Math.floor(Number(totalSeconds) || 0))
  const minutes = Math.floor(safeSeconds / 60)
  const seconds = safeSeconds % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

function CueTimeline({ items, offsets, timeline, selectedId, onSelect, zoom, setZoom, viewportRef }) {
  const [width, setWidth] = useState(900)
  useEffect(() => {
    const element = viewportRef.current
    if (!element || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(entries => setWidth(entries[0]?.contentRect.width || 900))
    observer.observe(element)
    return () => observer.disconnect()
  }, [viewportRef])
  const widths = useMemo(() => getCueWidths(items, zoom), [items, zoom])
  const scale = 0.42 * zoom
  const segmentPixelStarts = useMemo(() => {
    let cursor = 0
    return widths.map((itemWidth, index) => {
      const start = cursor
      cursor += itemWidth + (index < widths.length - 1 ? CUE_GAP_PX : 0)
      return start
    })
  }, [widths])
  const contentWidth = widths.reduce((sum, itemWidth) => sum + itemWidth, 0) + Math.max(0, widths.length - 1) * CUE_GAP_PX
  const totalSeconds = timeline.starts.at(-1)?.end || 0
  const actNumbers = getPerformanceNumbers(items)
  const currentStart = timeline.currentIndex >= 0 ? offsets[timeline.currentIndex] || 0 : 0
  const elapsed = Math.max(0, timeline.positionSeconds - currentStart)
  let leftOfMarker = 0
  for (let index = 0; index < Math.max(0, timeline.currentIndex); index += 1) leftOfMarker += widths[index] + CUE_GAP_PX
  if (timeline.currentIndex >= 0) {
    leftOfMarker += Math.min(1, Math.max(0, elapsed / Math.max(timeline.starts[timeline.currentIndex]?.duration || 0, 0.001))) * widths[timeline.currentIndex]
  }
  const translate = width / 2 - leftOfMarker
  const leftLanePixel = -translate
  const rightLanePixel = width - translate
  const leftSeconds = timelineSecondsAtPixel(leftLanePixel, timeline.starts, segmentPixelStarts, widths, contentWidth, scale)
  const rightSeconds = timelineSecondsAtPixel(rightLanePixel, timeline.starts, segmentPixelStarts, widths, contentWidth, scale)
  const firstMinute = Math.max(0, Math.floor(leftSeconds / 60) - 1)
  const lastMinute = Math.max(firstMinute, Math.ceil(rightSeconds / 60) + 1)
  const labelWidth = timeline.positionSeconds >= 3600 ? 74 : 43
  const labelInterval = [1, 2, 5, 10, 15, 30, 60].find(interval => interval * 60 * scale >= labelWidth) || 60
  const minuteTicks = []
  for (let minute = firstMinute; minute <= lastMinute; minute += 1) {
    const seconds = minute * 60
    let segmentIndex = timeline.starts.findIndex(segment => seconds < segment.end)
    if (segmentIndex < 0) segmentIndex = widths.length
    const segment = timeline.starts[segmentIndex]
    const progress = segmentIndex < widths.length && segment.duration > 0
      ? Math.min(1, Math.max(0, (seconds - segment.start) / segment.duration))
      : 1
    const tickX = segmentIndex < widths.length
      ? segmentPixelStarts[segmentIndex] + widths[segmentIndex] * progress
      : contentWidth + Math.max(0, seconds - totalSeconds) * scale
    minuteTicks.push({ minute, tickX, major: minute % labelInterval === 0 })
  }
  const activeSegment = timeline.currentIndex >= 0 ? timeline.starts[timeline.currentIndex] : null
  const remainingSeconds = activeSegment
    ? Math.max(0, Math.ceil(activeSegment.end - timeline.positionSeconds))
    : null
  return <section className="q-cue-timeline" aria-label="Ajatelg">
    <div className="q-timeline-tools"><button title="Vähenda suumi" aria-label="Vähenda suumi" onClick={() => setZoom(value => Math.max(.55, Number((value - .25).toFixed(2))))}><ZoomOut size={15}/></button><button title="Suurenda suumi" aria-label="Suurenda suumi" onClick={() => setZoom(value => Math.min(6, Number((value + .25).toFixed(2))))}><ZoomIn size={15}/></button></div>
    <div className="q-cue-viewport" ref={viewportRef}>
      <div className="q-time-ruler" aria-hidden="true">
        {minuteTicks.map(({ minute, tickX, major }) => <span key={minute} className={`q-time-tick ${major ? 'is-major' : ''}`} style={{ left: tickX + translate }}>
          {major && <span>{formatTimelineMinute(minute)}</span>}
        </span>)}
      </div>
      <div className="q-cue-lane" style={{ gap: `${CUE_GAP_PX}px`, transform: `translateX(${translate}px)` }}>
        {items.map((item, index) => <button key={item.id} className={`q-cue-block ${isSceneChangeItem(item) ? 'is-transition' : ''} ${item.id === timeline.itemId ? 'is-current' : ''} ${item.id === selectedId ? 'is-selected' : ''}`} style={{ width: widths[index], '--cue-color': isSceneChangeItem(item) ? '#606a77' : item.color || DEFAULT_COLORS[index % DEFAULT_COLORS.length] }} title={`${item.title} · ${item.duration || '00:00'}`} onClick={() => onSelect?.(item.id)}><span>{actNumbers[index] || '↔'}</span><strong>{item.title}</strong></button>)}
      </div>
      <div className="q-playhead"><i/></div>
      <div className="q-playhead-time">{formatClock(Math.floor(timeline.positionMs / 1000))}</div>
      {remainingSeconds !== null && <output className="q-end-countdown" style={{ left: segmentPixelStarts[timeline.currentIndex] + widths[timeline.currentIndex] + translate }} role="timer" aria-live="off" aria-label={`Järgmise segmendini ${formatDuration(remainingSeconds)}`}>-{formatDuration(remainingSeconds)}</output>}
    </div>
  </section>
}

function visibleEditorRect(nodes) {
  if (!nodes) return null
  for (const node of Object.values(nodes)) {
    const rect = node?.getBoundingClientRect()
    if (rect?.width > 0 && rect.height > 0) return rect
  }
  return null
}

export function QueueEditor({ event, items, queueRevision, notesByItem = {}, noteBusy, onAddNote, onEditNote, onDeleteNote, onSaveItem, onSaveItems, onDeleteItem, onMoveItem, onAddItem, onSaveEvent }) {
  const compactLayout = useCompactEditorLayout()
  const [drafts, setDrafts] = useState({})
  const [pastedRows, setPastedRows] = useState([])
  const [pasteMessage, setPasteMessage] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [adding, setAdding] = useState(false)
  const [newDraft, setNewDraft] = useState({ title: '', performer: '', duration: '03:00', color: DEFAULT_COLORS[0] })
  const [drag, setDrag] = useState(null)
  const [busy, setBusy] = useState(false)
  const [savingRows, setSavingRows] = useState({})
  const [sceneBusy, setSceneBusy] = useState(null)
  const dragRef = useRef(null)
  const pasteIdRef = useRef(0)
  const rowElements = useRef(new Map())
  const itemRef = useRef(items)
  const moveRef = useRef(onMoveItem)
  itemRef.current = items
  moveRef.current = onMoveItem

  useEffect(() => {
    setDrafts({})
    setPastedRows([])
    setPasteMessage('')
  }, [event?.id])
  useEffect(() => {
    if (!drag) return
    const move = e => {
      const active = dragRef.current
      if (!active) return
      const rows = itemRef.current.map(item => ({ item, rect: visibleEditorRect(rowElements.current.get(item.id)) })).filter(row => row.rect && !isSceneChangeItem(row.item))
      const target = rows.find(row => e.clientY < row.rect.top + row.rect.height / 2) || rows[rows.length - 1]
      if (!target || active.targetId === target.item.id) return
      const next = { ...active, targetId: target.item.id }
      dragRef.current = next
      setDrag(next)
    }
    const finish = () => {
      const active = dragRef.current
      if (!active) return
      dragRef.current = null
      setDrag(null)
      if (active.targetId !== active.id) {
        setBusy(true)
        Promise.resolve(moveRef.current?.(active.id, active.targetId)).finally(() => setBusy(false))
      }
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', finish)
    window.addEventListener('pointercancel', finish)
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', finish); window.removeEventListener('pointercancel', finish) }
  }, [Boolean(drag)])

  const draftFor = item => drafts[item.id] || item
  const eventStart = timestampToMillis(event?.startAt) ?? getStartMillis(event)
  const schedule = useMemo(() => getSegmentSchedule(items, drafts), [items, drafts])
  const actNumbers = getPerformanceNumbers(items)
  const visibleItems = items.map((item, index) => ({ item, index })).filter(({ item, index }) => {
    const needle = searchQuery.trim()
    if (!needle) return true
    if (!isSceneChangeItem(item)) return matchesPerformance(item, needle)
    return [items[index - 1], items[index + 1]].some(neighbor => neighbor && !isSceneChangeItem(neighbor) && matchesPerformance(neighbor, needle))
  })
  const isDirty = (item, draft, index) => {
    const color = isValidColor(item.color) ? item.color : DEFAULT_COLORS[index % DEFAULT_COLORS.length]
    const newColor = isValidColor(draft.color) ? draft.color : color
    return String(draft.title || '').trim() !== String(item.title || '').trim()
      || String(draft.performer || '').trim() !== String(item.performer || '').trim()
      || String(draft.duration || '').trim() !== String(item.duration || '').trim()
      || newColor !== color
  }
  const changedRows = items.map((item, index) => ({ item, index, row: draftFor(item) })).filter(({ item, index, row }) => isDirty(item, row, index))
  const manualAddition = adding && newDraft.title.trim() ? newDraft : null
  const pendingAdditionCount = pastedRows.length + (manualAddition ? 1 : 0)
  const hasPendingChanges = changedRows.length > 0 || pendingAdditionCount > 0
  const validRow = (item, row) => isValidQueueDuration(row.duration)
    && (isSceneChangeItem(item) || (String(row.title || '').trim().length > 0 && String(row.title || '').length <= 120 && String(row.performer || '').length <= 120))
  const canSaveAll = changedRows.every(({ item, row }) => validRow(item, row))
    && pastedRows.every(row => String(row.title || '').trim().length > 0 && String(row.title || '').length <= 120 && String(row.performer || '').length <= 120 && isValidQueueDuration(row.duration))
    && (!manualAddition || (String(manualAddition.title).length <= 120 && String(manualAddition.performer || '').length <= 120 && isValidQueueDuration(manualAddition.duration)))
    && items.length + pendingAdditionCount <= MAX_QUEUE_ITEMS

  const registerRow = (id, variant, node) => {
    const refs = rowElements.current.get(id) || {}
    if (node) refs[variant] = node
    else delete refs[variant]
    if (Object.keys(refs).length) rowElements.current.set(id, refs)
    else rowElements.current.delete(id)
  }
  const updateDraft = (item, key, value) => setDrafts(current => ({ ...current, [item.id]: { ...(current[item.id] || item), [key]: value } }))
  const updatePastedRow = (tempId, key, value) => setPastedRows(current => current.map(row => row.tempId === tempId ? { ...row, [key]: value } : row))
  const beginDrag = (e, item) => {
    if (busy || isSceneChangeItem(item) || (e.pointerType === 'mouse' && e.button !== 0)) return
    e.preventDefault()
    const next = { id: item.id, targetId: item.id }
    dragRef.current = next
    setDrag(next)
  }
  const moveByKeyboard = (item, direction) => {
    const performances = items.filter(candidate => !isSceneChangeItem(candidate))
    const current = performances.findIndex(candidate => candidate.id === item.id)
    const target = performances[current + direction]
    if (!target || busy) return
    setBusy(true)
    Promise.resolve(onMoveItem?.(item.id, target.id)).finally(() => setBusy(false))
  }
  const saveRow = async (item, row) => {
    setSavingRows(current => ({ ...current, [item.id]: true }))
    try {
      if (await onSaveItem(item.id, row)) setDrafts(current => { const next = { ...current }; delete next[item.id]; return next })
    } finally {
      setSavingRows(current => { const next = { ...current }; delete next[item.id]; return next })
    }
  }
  const deleteRow = item => {
    const question = isSceneChangeItem(item) ? 'Eemalda lava vahetus?' : `Eemalda esinemine „${item.title}“?`
    if (!window.confirm(question)) return
    setDrafts(current => { const next = { ...current }; delete next[item.id]; return next })
    onDeleteItem(item.id)
  }
  const addTransitionAt = async index => {
    setSceneBusy(index)
    try {
      await onAddItem({ title: 'Lava vahetus', performer: '', duration: '01:00', color: '#59616c', type: 'scene-change' }, index + 1)
    } finally {
      setSceneBusy(null)
    }
  }
  const pasteGrid = event => {
    const target = event.target.closest?.('[data-paste-item][data-paste-field], [data-paste-new][data-paste-field]')
    if (!target || busy) return
    const rows = parseEditorClipboard(event.clipboardData?.getData('text/plain') || '')
    if (!rows.length) return
    event.preventDefault()
    if (target.dataset.pasteNew === 'true') {
      const available = Math.max(0, MAX_QUEUE_ITEMS - items.length - pastedRows.length)
      const eligibleRows = rows.filter(cells => String(cells[0] ?? '').trim())
      const acceptedRows = eligibleRows.slice(0, available)
      const [first, ...rest] = acceptedRows
      if (first) {
        setNewDraft({
          title: String(first[0] ?? ''),
          performer: String(first[1] ?? ''),
          duration: String(first[2] ?? '').trim() || '03:00',
          color: DEFAULT_COLORS[items.length % DEFAULT_COLORS.length],
        })
        setAdding(true)
        setPastedRows(current => [...current, ...rest.map((cells, index) => ({
          title: String(cells[0] ?? ''),
          performer: String(cells[1] ?? ''),
          duration: String(cells[2] ?? '').trim() || '03:00',
          color: DEFAULT_COLORS[(items.length + current.length + index + 1) % DEFAULT_COLORS.length],
          type: 'performance',
          tempId: `paste-${Date.now()}-${++pasteIdRef.current}`,
        }))])
      }
      const skipped = rows.length - acceptedRows.length
      setPasteMessage(acceptedRows.length
        ? `${acceptedRows.length} rida kopeeriti tabelisse.${skipped ? ` ${skipped} rida jäi lisamata.` : ''}`
        : 'Kleebitud andmed ei sobitunud tühja esinemisreaga või järjekord on täis.')
      return
    }
    const result = mapEditorClipboard({
      items, drafts, startItemId: target.dataset.pasteItem, startField: target.dataset.pasteField,
      rows, maxItems: MAX_QUEUE_ITEMS - pastedRows.length - (manualAddition ? 1 : 0), colors: DEFAULT_COLORS,
    })
    setDrafts(result.drafts)
    if (result.additions.length) {
      const additions = result.additions.map(row => ({ ...row, tempId: `paste-${Date.now()}-${++pasteIdRef.current}` }))
      setPastedRows(current => [...current, ...additions])
    }
    const changed = result.applied + result.additions.length
    setPasteMessage(changed
      ? `${changed} rida kopeeriti tabelisse.${result.ignored ? ` ${result.ignored} rida jäi lisamata.` : ''}`
      : 'Kleebitud andmed ei sobitunud valitud lahtri ja järjekorraga.')
  }
  const saveAllChanges = async () => {
    if (!canSaveAll || !hasPendingChanges || busy || !onSaveItems) return
    const updates = changedRows.map(({ item, row }) => ({ id: item.id, values: row }))
    const additions = [...pastedRows.map(({ tempId, ...row }) => row), ...(manualAddition ? [manualAddition] : [])]
    setBusy(true)
    try {
      if (await onSaveItems(updates, additions)) {
        setDrafts({})
        setPastedRows([])
        setAdding(false)
        setNewDraft({ title: '', performer: '', duration: '03:00', color: DEFAULT_COLORS[0] })
        setPasteMessage('Salvestatud.')
      }
    } finally { setBusy(false) }
  }
  const saveNewPerformance = async () => {
    if (!newDraft.title.trim() || !isValidQueueDuration(newDraft.duration) || busy || items.length + pastedRows.length >= MAX_QUEUE_ITEMS) return
    if (await onAddItem({ ...newDraft, type: 'performance' })) {
      setNewDraft({ title: '', performer: '', duration: '03:00', color: DEFAULT_COLORS[(items.length + 1) % DEFAULT_COLORS.length] })
      setAdding(false)
    }
  }
  const notePanel = item => <NotePanel
    className="q-note-panel--edit"
    notes={notesByItem[item.id] || []}
    rowAs="article"
    renderActions={note => <EditorNoteActions item={item} note={note} noteBusy={noteBusy} onEditNote={onEditNote} onDeleteNote={onDeleteNote}/>}
    footer={<button className="q-editor-note-add" type="button" disabled={noteBusy || busy} onClick={() => onAddNote(item)}><Plus size={14}/>{notesByItem[item.id]?.length ? 'Lisa märkus' : 'Lisa esimene märkus'}</button>}
  />
  const dragHandle = item => <button className="q-drag-handle" type="button" disabled={busy || Boolean(searchQuery.trim())} aria-label={`Lohista ${item.title}; kasuta nooli järjekorra muutmiseks`} onPointerDown={event => beginDrag(event, item)} onKeyDown={event => { if (event.key === 'ArrowUp' || event.key === 'ArrowDown') { event.preventDefault(); moveByKeyboard(item, event.key === 'ArrowUp' ? -1 : 1) } }}><GripVertical size={17}/></button>
  const actionButtons = (item, row, dirty) => <>
    <button className="q-icon-button" type="button" title="Salvesta rida" aria-label="Salvesta rida" disabled={!dirty || Boolean(savingRows[item.id]) || !validRow(item, row) || busy} onClick={() => saveRow(item, row)}><Save size={15}/></button>
    <button className="q-icon-button q-icon-button--danger" type="button" title={isSceneChangeItem(item) ? 'Eemalda lava vahetus' : 'Eemalda esinemine'} aria-label={isSceneChangeItem(item) ? 'Eemalda lava vahetus' : 'Eemalda esinemine'} disabled={busy} onClick={() => deleteRow(item)}><Trash2 size={15}/></button>
  </>
  const performanceInput = (item, row, field, label) => <input
    aria-label={label}
    data-paste-item={item.id}
    data-paste-field={field}
    value={row[field] || ''}
    onChange={event => updateDraft(item, field, event.target.value)}
    maxLength={field === 'duration' ? 8 : 120}
    placeholder={field === 'duration' ? '03:00' : undefined}
    inputMode={field === 'duration' ? 'numeric' : undefined}
    className={field === 'duration' && !isValidQueueDuration(row.duration) ? 'is-invalid' : undefined}
  />
  const transitionInput = (item, row) => <input
    aria-label="Lava vahetuse kestus"
    value={row.duration || ''}
    onChange={event => updateDraft(item, 'duration', event.target.value)}
    maxLength={8}
    placeholder="01:00"
    inputMode="numeric"
    className={!isValidQueueDuration(row.duration) ? 'is-invalid' : undefined}
  />
  const canInsertTransitionAfter = index => !isSceneChangeItem(items[index]) && (!items[index + 1] || !isSceneChangeItem(items[index + 1]))
  const addTransitionButton = index => <button type="button" className="q-editor-transition-add" disabled={busy || sceneBusy === index || items.length + pendingAdditionCount >= MAX_QUEUE_ITEMS} onClick={() => addTransitionAt(index)}><Plus size={14}/>{sceneBusy === index ? 'Lisan…' : 'Lisa 1 min Lava vahetus'}</button>

  return <section className="q-editor-page" onPaste={pasteGrid}>
    <EventSettingsEditor event={event} onSave={onSaveEvent}/>
    <div className={`q-editor-toolbar ${searchQuery.trim() ? 'is-searching' : ''}`}>
      <button className="q-button q-button--primary" disabled={!event || busy || items.length + pendingAdditionCount >= MAX_QUEUE_ITEMS} onClick={() => setAdding(true)}><Plus size={15}/>Lisa esinemine</button>
      <span>{searchQuery.trim() ? `${visibleItems.filter(({ item }) => !isSceneChangeItem(item)).length} / ` : ''}{items.filter(item => !isSceneChangeItem(item)).length + pendingAdditionCount} esinemist</span>
      {hasPendingChanges && <button className="q-button q-button--primary q-editor-save-all" type="button" disabled={!canSaveAll || busy} onClick={saveAllChanges}><Save size={15}/>Salvesta muudatused ({changedRows.length + pendingAdditionCount})</button>}
      <SearchControl value={searchQuery} onChange={setSearchQuery} open={searchOpen} setOpen={setSearchOpen} placeholder="Otsi esinejat või pealkirja"/>
    </div>
    <div className="q-editor-clipboard-help">Kleebi Excelist veerud: Esinemine · Laval · Kestus</div>
    {pasteMessage && <div className="q-editor-paste-status" role="status">{pasteMessage}</div>}
    {!event ? <div className="q-empty">Vali või loo tööruum seadete lehel.</div> : <>
      {!compactLayout && <div className="q-editor-desktop">
        <div className="q-editor-table-wrap"><table className="q-editor-table"><thead><tr><th>#</th><th>Esinemine</th><th>Laval</th><th>Kestus</th><th>Algus</th><th>Lõpp</th><th>Värv</th><th/></tr></thead><tbody>
          {visibleItems.map(({ item, index }) => {
            const row = draftFor(item)
            const transition = isSceneChangeItem(item)
            const number = actNumbers[index]
            const dirty = isDirty(item, row, index)
            return <Fragment key={item.id}>
              <tr ref={node => registerRow(item.id, 'desktop', node)} data-editor-item={item.id} className={`q-editor-row ${transition ? 'is-transition' : ''} ${dirty ? 'is-dirty' : ''} ${drag?.id === item.id ? 'is-dragging' : ''} ${drag?.targetId === item.id ? 'is-drop-target' : ''}`}>
                <td className="q-row-index">{transition ? <ArrowLeftRight size={15}/> : <><span>{String(number).padStart(2, '0')}</span>{dragHandle(item)}</>}</td>
                <td data-label="Esinemine">{transition ? <strong className="q-transition-title">Lava vahetus</strong> : performanceInput(item, row, 'title', 'Esinemise pealkiri')}</td>
                <td data-label="Laval">{transition ? <span className="q-muted">—</span> : performanceInput(item, row, 'performer', 'Kes laval')}</td>
                <td data-label="Kestus">{transition ? transitionInput(item, row) : performanceInput(item, row, 'duration', 'Esinemise kestus')}</td>
                <td data-label="Algus"><time>{formatScheduledTime(eventStart, schedule[index]?.start ?? 0)}</time></td>
                <td data-label="Lõpp"><time>{formatScheduledTime(eventStart, schedule[index]?.end ?? 0)}</time></td>
                <td data-label="Värv">{transition ? <span className="q-transition-swatch"/> : <input className="q-color-input" type="color" aria-label={`Värv: ${item.title}`} value={isValidColor(row.color) ? row.color : DEFAULT_COLORS[index % DEFAULT_COLORS.length]} onChange={event => updateDraft(item, 'color', event.target.value)}/>}</td>
                <td className="q-row-actions">{actionButtons(item, row, dirty)}</td>
              </tr>
              {!transition && <tr className="q-editor-notes-row"><td colSpan={8}>{notePanel(item)}</td></tr>}
              {canInsertTransitionAfter(index) && <tr className="q-gap-row"><td colSpan={8}>{addTransitionButton(index)}</td></tr>}
            </Fragment>
          })}
          {pastedRows.map(row => <tr className="q-editor-row q-pasted-row is-dirty" key={row.tempId}>
            <td className="q-row-index">+</td>
            <td data-label="Esinemine"><input aria-label="Esinemise pealkiri" maxLength={120} value={row.title} onChange={event => updatePastedRow(row.tempId, 'title', event.target.value)} className={!row.title.trim() ? 'is-invalid' : undefined}/></td>
            <td data-label="Laval"><input aria-label="Kes laval" maxLength={120} value={row.performer} onChange={event => updatePastedRow(row.tempId, 'performer', event.target.value)}/></td>
            <td data-label="Kestus"><input aria-label="Esinemise kestus" maxLength={8} inputMode="numeric" value={row.duration} onChange={event => updatePastedRow(row.tempId, 'duration', event.target.value)} className={!isValidQueueDuration(row.duration) ? 'is-invalid' : undefined}/></td>
            <td data-label="Algus">—</td><td data-label="Lõpp">—</td>
            <td data-label="Värv"><input className="q-color-input" type="color" aria-label="Värv" value={row.color} onChange={event => updatePastedRow(row.tempId, 'color', event.target.value)}/></td>
            <td className="q-row-actions"><button className="q-icon-button q-icon-button--danger" type="button" title="Eemalda uus rida" aria-label="Eemalda uus rida" onClick={() => setPastedRows(current => current.filter(value => value.tempId !== row.tempId))}><Trash2 size={15}/></button></td>
          </tr>)}
          {adding && <tr className="q-new-row"><td>+</td><td data-label="Esinemine"><input aria-label="Esinemise pealkiri" data-paste-new="true" data-paste-field="title" placeholder="Pealkiri" maxLength={120} value={newDraft.title} onChange={event => setNewDraft(current => ({ ...current, title: event.target.value }))}/></td><td data-label="Laval"><input aria-label="Kes laval" placeholder="Nimi või rühm" maxLength={120} value={newDraft.performer} onChange={event => setNewDraft(current => ({ ...current, performer: event.target.value }))}/></td><td data-label="Kestus"><input aria-label="Kestus" inputMode="numeric" className={!isValidQueueDuration(newDraft.duration) ? 'is-invalid' : ''} value={newDraft.duration} onChange={event => setNewDraft(current => ({ ...current, duration: event.target.value }))}/></td><td data-label="Algus">—</td><td data-label="Lõpp">—</td><td data-label="Värv"><input className="q-color-input" type="color" aria-label="Värv" value={newDraft.color} onChange={event => setNewDraft(current => ({ ...current, color: event.target.value }))}/></td><td className="q-row-actions"><button className="q-icon-button" type="button" title="Lisa" disabled={!newDraft.title.trim() || !isValidQueueDuration(newDraft.duration) || busy || items.length + pastedRows.length >= MAX_QUEUE_ITEMS} onClick={saveNewPerformance}><Check size={15}/></button><button className="q-icon-button" type="button" title="Tühista" onClick={() => setAdding(false)}><X size={15}/></button></td></tr>}
        </tbody></table>{!items.length && !pastedRows.length && !adding && <div className="q-empty">Järjekord on tühi. Lisa esimene esinemine.</div>}{items.length > 0 && !visibleItems.length && !adding && !pastedRows.length && <div className="q-empty">Otsingule vastavaid esinemisi ei leitud.</div>}</div>
      </div>}
      {compactLayout && <div className="q-editor-mobile">
        <div className="q-editor-mobile-list">
          {visibleItems.map(({ item, index }) => {
            const row = draftFor(item)
            const transition = isSceneChangeItem(item)
            const number = actNumbers[index]
            const dirty = isDirty(item, row, index)
            return <Fragment key={item.id}>
              {transition ? <article ref={node => registerRow(item.id, 'mobile', node)} data-editor-item={item.id} className={`q-editor-mobile-transition ${dirty ? 'is-dirty' : ''} ${drag?.id === item.id ? 'is-dragging' : ''} ${drag?.targetId === item.id ? 'is-drop-target' : ''}`}>
                <div className="q-editor-mobile-transition-head"><ArrowLeftRight size={16}/><strong>Lava vahetus</strong><span className="q-editor-mobile-actions">{actionButtons(item, row, dirty)}</span></div>
                <div className="q-editor-mobile-transition-fields"><label>Kestus{transitionInput(item, row)}</label><div><span>Algus <time>{formatScheduledTime(eventStart, schedule[index]?.start ?? 0)}</time></span><span>Lõpp <time>{formatScheduledTime(eventStart, schedule[index]?.end ?? 0)}</time></span></div></div>
              </article> : <article ref={node => registerRow(item.id, 'mobile', node)} data-editor-item={item.id} className={`q-editor-mobile-card ${dirty ? 'is-dirty' : ''} ${drag?.id === item.id ? 'is-dragging' : ''} ${drag?.targetId === item.id ? 'is-drop-target' : ''}`}>
                <header className="q-editor-mobile-card-head"><span className="q-row-index"><span>{String(number).padStart(2, '0')}</span></span>{dragHandle(item)}<span className="q-editor-mobile-actions">{actionButtons(item, row, dirty)}</span></header>
                <div className="q-editor-mobile-fields">
                  <label className="is-wide">Esinemine{performanceInput(item, row, 'title', 'Esinemise pealkiri')}</label>
                  <label className="is-wide">Laval{performanceInput(item, row, 'performer', 'Kes laval')}</label>
                  <label>Kestus{performanceInput(item, row, 'duration', 'Esinemise kestus')}</label>
                  <label>Värv<input className="q-color-input" type="color" aria-label={`Värv: ${item.title}`} value={isValidColor(row.color) ? row.color : DEFAULT_COLORS[index % DEFAULT_COLORS.length]} onChange={event => updateDraft(item, 'color', event.target.value)}/></label>
                  <div className="q-editor-mobile-times"><span>Algus <time>{formatScheduledTime(eventStart, schedule[index]?.start ?? 0)}</time></span><span>Lõpp <time>{formatScheduledTime(eventStart, schedule[index]?.end ?? 0)}</time></span></div>
                </div>
                {notePanel(item)}
              </article>}
              {!transition && canInsertTransitionAfter(index) && <div className="q-editor-mobile-gap">{addTransitionButton(index)}</div>}
            </Fragment>
          })}
          {pastedRows.map(row => <article className="q-editor-mobile-card q-pasted-row is-dirty" key={row.tempId}>
            <header className="q-editor-mobile-card-head"><strong>Uus esinemine</strong><button className="q-icon-button q-icon-button--danger" type="button" title="Eemalda uus rida" aria-label="Eemalda uus rida" onClick={() => setPastedRows(current => current.filter(value => value.tempId !== row.tempId))}><Trash2 size={15}/></button></header>
            <div className="q-editor-mobile-fields">
              <label className="is-wide">Esinemine<input maxLength={120} value={row.title} onChange={event => updatePastedRow(row.tempId, 'title', event.target.value)} className={!row.title.trim() ? 'is-invalid' : undefined}/></label>
              <label className="is-wide">Laval<input maxLength={120} value={row.performer} onChange={event => updatePastedRow(row.tempId, 'performer', event.target.value)}/></label>
              <label>Kestus<input maxLength={8} inputMode="numeric" value={row.duration} onChange={event => updatePastedRow(row.tempId, 'duration', event.target.value)} className={!isValidQueueDuration(row.duration) ? 'is-invalid' : undefined}/></label>
              <label>Värv<input className="q-color-input" type="color" value={row.color} aria-label="Värv" onChange={event => updatePastedRow(row.tempId, 'color', event.target.value)}/></label>
            </div>
          </article>)}
          {adding && <article className="q-editor-mobile-card q-editor-mobile-new">
            <header className="q-editor-mobile-card-head"><strong>Uus esinemine</strong><button className="q-icon-button" type="button" title="Tühista" aria-label="Tühista" onClick={() => setAdding(false)}><X size={15}/></button></header>
            <div className="q-editor-mobile-fields">
              <label className="is-wide">Esinemine<input aria-label="Esinemise pealkiri" data-paste-new="true" data-paste-field="title" placeholder="Pealkiri" maxLength={120} value={newDraft.title} onChange={event => setNewDraft(current => ({ ...current, title: event.target.value }))}/></label>
              <label className="is-wide">Laval<input aria-label="Kes laval" placeholder="Nimi või rühm" maxLength={120} value={newDraft.performer} onChange={event => setNewDraft(current => ({ ...current, performer: event.target.value }))}/></label>
              <label>Kestus<input aria-label="Kestus" inputMode="numeric" className={!isValidQueueDuration(newDraft.duration) ? 'is-invalid' : ''} value={newDraft.duration} onChange={event => setNewDraft(current => ({ ...current, duration: event.target.value }))}/></label>
              <label>Värv<input className="q-color-input" type="color" aria-label="Värv" value={newDraft.color} onChange={event => setNewDraft(current => ({ ...current, color: event.target.value }))}/></label>
            </div>
            <button className="q-button q-button--primary q-editor-mobile-add" type="button" disabled={!newDraft.title.trim() || !isValidQueueDuration(newDraft.duration) || busy || items.length + pastedRows.length >= MAX_QUEUE_ITEMS} onClick={saveNewPerformance}><Check size={15}/>Lisa esinemine</button>
          </article>}
        </div>
        {!items.length && !pastedRows.length && !adding && <div className="q-empty">Järjekord on tühi. Lisa esimene esinemine.</div>}
        {items.length > 0 && !visibleItems.length && !adding && !pastedRows.length && <div className="q-empty">Otsingule vastavaid esinemisi ei leitud.</div>}
      </div>}
    </>}
  </section>
}

function EventSettingsEditor({ event, onSave }) {
  const [draft, setDraft] = useState(null)
  const [saving, setSaving] = useState(false)
  const current = useMemo(() => ({ title: event?.title || '', venue: event?.venue || '', date: event?.date || '', start: event?.start || '' }), [event?.id, event?.title, event?.venue, event?.date, event?.start])
  useEffect(() => setDraft(current), [current])
  const value = draft || current
  const dirty = value.title !== current.title || value.venue !== current.venue || value.date !== current.date || value.start !== current.start
  return <section className="q-event-settings"><div className="q-settings-fields">
    <label>Ürituse nimi<input value={value.title} onChange={e => setDraft({ ...value, title: e.target.value })} maxLength={100}/></label>
    <label>Koht<input value={value.venue} onChange={e => setDraft({ ...value, venue: e.target.value })} maxLength={120}/></label>
    <label>Kuupäev<input type="date" value={value.date} onChange={e => setDraft({ ...value, date: e.target.value })}/></label>
    <label>Algusaeg<input type="time" value={value.start} onChange={e => setDraft({ ...value, start: e.target.value })}/></label>
  </div><button className="q-button q-button--quiet" disabled={!event || !dirty || saving} onClick={async () => { setSaving(true); try { if (await onSave(value)) setDraft(value) } finally { setSaving(false) } }}><Save size={15}/>{saving ? 'Salvestan…' : 'Salvesta'}</button></section>
}

export function SettingsPage({ events, selectedEventId, member, isAdmin = false, directoryMembers, directoryError, networkOnline, bugReportBusy, logoutBusy = false, archivingEventId = '', roleCatalog = ['Host'], roleCatalogReady = false, roleCatalogError = '', roleCatalogBusy = false, roleBusyUid = '', onSelectEvent, onCreateEvent, onArchiveEvent, onSaveRoleCatalog, onSetMemberRoles, onLogoutOtherUsers, onSignOut, onSaveProfile, onSendBugReport }) {
  const [fullName, setFullName] = useState(member?.fullName || '')
  const [bugReport, setBugReport] = useState('')
  const [bugReportSent, setBugReportSent] = useState(false)
  const [savingProfile, setSavingProfile] = useState(false)
  const [showArchive, setShowArchive] = useState(false)
  const [roleDraft, setRoleDraft] = useState('')
  const [savingRoleDraft, setSavingRoleDraft] = useState(false)
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    setFullName(member?.fullName || '')
  }, [member?.fullName])
  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(interval)
  }, [])
  const profileChanged = fullName.trim() !== (member?.fullName || '')
  const sorted = [...events].sort((a, b) => (timestampToMillis(a.startAt) ?? getStartMillis(a) ?? 0) - (timestampToMillis(b.startAt) ?? getStartMillis(b) ?? 0))
  const archivedCount = sorted.filter(event => event.archived === true).length
  const visibleEvents = sorted.filter(event => isAdmin && showArchive ? event.archived === true : event.archived !== true && (isAdmin || event.deleting !== true))
  const roster = new Map(directoryMembers.map(person => [person.uid, person]))
  if (member?.uid && !roster.has(member.uid)) roster.set(member.uid, { uid: member.uid, fullName: member.fullName, admin: member.admin === true })
  const sortedMembers = [...roster.values()].sort((a, b) => String(a.fullName || '').localeCompare(String(b.fullName || ''), 'et'))
  const submitNewRole = async event => {
    event.preventDefault()
    const role = roleDraft.trim()
    if (!role || role.length > 32 || role.toLocaleLowerCase('et') === 'admin' || roleCatalog.some(existing => existing.toLocaleLowerCase('et') === role.toLocaleLowerCase('et')) || roleCatalog.length >= 20 || roleCatalogBusy) return
    setSavingRoleDraft(true)
    try { if (await onSaveRoleCatalog?.([...roleCatalog, role])) setRoleDraft('') }
    finally { setSavingRoleDraft(false) }
  }
  const removeRole = role => {
    const inUse = sortedMembers.some(person => Array.isArray(person.roles) && person.roles.includes(role))
    if (inUse || roleCatalogBusy) return
    void onSaveRoleCatalog?.(roleCatalog.filter(existing => existing !== role))
  }
  const toggleMemberRole = (person, role, enabled) => {
    const currentRoles = Array.isArray(person.roles) ? person.roles : []
    const nextRoles = enabled ? [...new Set([...currentRoles, role])] : currentRoles.filter(value => value !== role)
    void onSetMemberRoles?.(person.uid, nextRoles)
  }
  const submitBugReport = async event => {
    event.preventDefault()
    const description = bugReport.trim()
    if (!description || description.length > 2000 || bugReportBusy || !networkOnline) return
    setBugReportSent(false)
    if (await onSendBugReport(description)) {
      setBugReport('')
      setBugReportSent(true)
    }
  }
  return <section className="q-settings-page">
    <div className="q-settings-page-head"><h1>Sätted</h1></div>
    <section className="q-settings-section">
      <header className="q-settings-section-head">
        <h2>{isAdmin && showArchive ? 'Arhiiv' : 'Sündmused'}</h2>
        <div className="q-settings-section-actions">
          {isAdmin && <button className="q-button q-button--quiet" type="button" aria-pressed={showArchive} onClick={() => setShowArchive(value => !value)}><Archive size={15}/>{showArchive ? 'Aktiivsed' : `Arhiiv (${archivedCount})`}</button>}
          {isAdmin && !showArchive && <button className="q-button q-button--primary" onClick={onCreateEvent}><Plus size={16}/>Loo üritus</button>}
        </div>
      </header>
      <div className="q-workspace-list">
        {visibleEvents.map(event => <div key={event.id} className={`q-workspace-row ${selectedEventId === event.id ? 'is-selected' : ''} ${event.archived === true ? 'is-archived' : ''}`}>
          {event.archived === true
            ? <div className="q-workspace-item q-workspace-item--archived"><strong>{event.title}</strong><span className="q-workspace-archived-tag">Arhiivis</span><span className="q-workspace-meta"><span><CalendarDays size={14}/>{formatEventDate(event)}</span>{event.venue && <span><MapPin size={14}/>{event.venue}</span>}<span><Clock3 size={14}/>{formatEventStart(event)}</span></span></div>
            : <button className={`q-workspace-item ${selectedEventId === event.id ? 'is-selected' : ''}`} onClick={() => onSelectEvent(event.id)}>
              <strong>{event.title}</strong>
              <span className="q-workspace-meta">
                <span><CalendarDays size={14}/>{formatEventDate(event)}</span>
                {event.venue && <span><MapPin size={14}/>{event.venue}</span>}
                <span><Clock3 size={14}/>{formatEventStart(event)}</span>
              </span>
            </button>}
          {isAdmin && <button className="q-icon-button q-event-archive" type="button" title={event.archived === true ? `Taasta ${event.title}` : `Arhiveeri ${event.title}`} aria-label={event.archived === true ? `Taasta ${event.title} arhiivist` : `Arhiveeri ${event.title}`} disabled={Boolean(archivingEventId)} onClick={() => {
            if (event.archived === true || window.confirm(`Arhiveeri „${event.title}”? Kava, märkmed ja vestlus säilivad ning sündmuse saab hiljem taastada.`)) onArchiveEvent?.(event, event.archived !== true)
          }}>{archivingEventId === event.id ? '…' : event.archived === true ? <ArchiveRestore size={16}/> : <Archive size={16}/>}</button>}
        </div>)}
        {!visibleEvents.length && <p className="q-empty">{showArchive ? 'Arhiiv on tühi.' : 'Üritusi pole.'}</p>}
      </div>
    </section>
    <section className="q-settings-section">
      <header className="q-settings-section-head"><h2>Liikmed</h2></header>
      {directoryError && <p className="q-alert" role="alert">{directoryError}</p>}
      <div className="q-member-list">{sortedMembers.map(person => {
        const presence = getMemberPresence(person, now)
        const assignedRoles = Array.isArray(person.roles) ? person.roles : []
        return <article className="q-member-row" key={person.uid}>
          <div className="q-member-main">
            <div className="q-member-identity"><strong>{person.fullName || 'Nimetu liige'}</strong>{person.admin === true && <span className="q-admin-badge">Admin</span>}</div>
            <span className={`q-member-status-dot is-${presence.state}`} aria-hidden="true"/>
            <span className={`q-member-presence is-${presence.state}`}>{presence.label}</span>
          </div>
          {(assignedRoles.length > 0 || isAdmin) && <div className="q-member-roles">
            {assignedRoles.map(role => <span className={`q-member-role ${role === 'Host' ? 'is-host' : ''}`} key={role}>{role}</span>)}
            {isAdmin && <details className="q-role-assignment">
              <summary>{assignedRoles.length ? 'Rollid' : 'Lisa roll'}</summary>
              <div className="q-role-assignment-options">{roleCatalog.map(role => <label key={role}><input type="checkbox" checked={assignedRoles.includes(role)} disabled={!roleCatalogReady || Boolean(roleCatalogError) || !networkOnline || roleBusyUid === person.uid || roleCatalogBusy} onChange={event => toggleMemberRole(person, role, event.target.checked)}/>{role}</label>)}
                {!roleCatalogReady && <span className="q-muted">Laen rolle…</span>}
                {roleCatalogReady && !roleCatalog.length && <span className="q-muted">Lisa esmalt roll Admini jaotises.</span>}
              </div>
            </details>}
          </div>}
        </article>
      })}{!directoryError && !sortedMembers.length && <p className="q-empty">Liikmete loendit pole veel.</p>}</div>
    </section>
    <section className="q-settings-section">
      <header className="q-settings-section-head"><h2>Konto</h2></header>
      <div className="q-account-settings">
        <div className="q-account-identity"><span className="q-account-avatar" style={{ color: DEFAULT_MEMBER_COLOR }}>{initials(fullName)}</span><div><strong>{member?.fullName}</strong><small>{member?.email}</small></div></div>
        <div className="q-profile-fields">
          <label>Nimi<input value={fullName} onChange={event => setFullName(event.target.value)} maxLength={120} autoComplete="name"/></label>
        </div>
        <div className="q-account-actions"><button className="q-button q-button--quiet" onClick={onSignOut}><LogOut size={15}/>Logi välja</button><button className="q-button q-button--primary" disabled={!profileChanged || !isValidFullName(fullName) || fullName.trim().length > 120 || savingProfile} onClick={async () => { setSavingProfile(true); try { await onSaveProfile({ fullName }) } finally { setSavingProfile(false) } }}>{savingProfile ? 'Salvestan…' : 'Salvesta'}</button></div>
      </div>
    </section>
    <section className="q-settings-section">
      <header className="q-settings-section-head"><h2>Rakendus</h2></header>
      <p className="q-app-version">CueDeck <code>v{APP_VERSION}</code></p>
    </section>
    <section className="q-settings-section">
      <header className="q-settings-section-head"><h2>Bug report</h2></header>
      <form className="q-bug-report" onSubmit={submitBugReport}>
        <label htmlFor="q-bug-report-body">Kirjelda probleemi<textarea id="q-bug-report-body" value={bugReport} onChange={event => { setBugReport(event.target.value); setBugReportSent(false) }} maxLength={2000} rows={4} placeholder="Mis juhtus ja kuidas seda korrata? Ära lisa paroole ega muud tundlikku infot." required/></label>
        <div className="q-bug-report-footer"><span>{bugReport.length}/2000</span><button className="q-button q-button--primary" type="submit" disabled={!bugReport.trim() || bugReportBusy || !networkOnline}><Send size={15}/>{bugReportBusy ? 'Saadan…' : 'Saada report'}</button></div>
        {!networkOnline && <p className="q-alert" role="status">Bug reporti saatmiseks on vaja internetiühendust.</p>}
        {bugReportSent && <p className="q-success" role="status">Bug report saadetud.</p>}
      </form>
    </section>
    {isAdmin && <section className="q-settings-section q-admin-section">
      <header className="q-settings-section-head"><h2>Admin</h2></header>
      <div className="q-role-manager">
        <div className="q-role-manager-head"><strong>Rollid</strong><span>Host avab ajatelje juhtimise.</span></div>
        {roleCatalogError && <p className="q-alert" role="alert">{roleCatalogError}</p>}
        <div className="q-role-list">{roleCatalog.map(role => {
          const inUse = sortedMembers.some(person => Array.isArray(person.roles) && person.roles.includes(role))
          return <span className="q-role-catalog-chip" key={role}>{role}<button type="button" title={inUse ? 'Eemalda roll liikmetelt enne rolli kustutamist' : `Kustuta roll ${role}`} aria-label={`Kustuta roll ${role}`} disabled={!roleCatalogReady || Boolean(roleCatalogError) || inUse || roleCatalogBusy || savingRoleDraft} onClick={() => removeRole(role)}><X size={13}/></button></span>
        })}</div>
        <form className="q-role-add" onSubmit={submitNewRole}>
          <input value={roleDraft} onChange={event => setRoleDraft(event.target.value)} maxLength={32} placeholder="Uue rolli nimi" aria-label="Uue rolli nimi"/>
          <button className="q-button q-button--quiet" type="submit" disabled={!roleCatalogReady || Boolean(roleCatalogError) || !roleDraft.trim() || roleDraft.length > 32 || roleCatalog.length >= 20 || roleCatalogBusy || savingRoleDraft}><Plus size={15}/>{savingRoleDraft || roleCatalogBusy ? 'Salvestan…' : 'Lisa roll'}</button>
        </form>
      </div>
      <div className="q-admin-action">
        <div><strong>Logi teised välja</strong><p>Logib teised kasutajad CueDeckist välja. Sinu konto jääb sisse; ühenduseta seadmed rakendavad käsu järgmisel ühendusel.</p></div>
        <button className="q-button q-button--danger" type="button" disabled={!networkOnline || logoutBusy} onClick={onLogoutOtherUsers}><LogOut size={15}/>{logoutBusy ? 'Saadan käsku…' : 'Logi kõik teised välja'}</button>
      </div>
      {!networkOnline && <p className="q-alert" role="status">Käsu saatmiseks on vaja internetiühendust.</p>}
    </section>}
  </section>
}

function getMemberPresence(member, now) {
  const lastSeen = timestampToMillis(member.lastSeenAt)
  if (lastSeen === null) return { state: 'unknown', label: 'Viimane aktiivsus teadmata' }
  const age = Math.max(0, now - lastSeen)
  if (age <= 3 * 60_000) return { state: 'online', label: 'Võrgus' }
  if (age <= 24 * 60 * 60_000) {
    const minutes = Math.max(1, Math.floor(age / 60_000))
    const hours = Math.max(1, Math.floor(age / 3_600_000))
    const label = age < 60 * 60_000
      ? `${minutes} ${minutes === 1 ? 'minut' : 'minutit'} tagasi`
      : `${hours} ${hours === 1 ? 'tund' : 'tundi'} tagasi`
    return { state: 'recent', label: `Viimati võrgus ${label}` }
  }
  const formatParts = milliseconds => new Intl.DateTimeFormat('et-EE', { day: 'numeric', month: 'short', year: 'numeric', timeZone: EVENT_TIME_ZONE }).formatToParts(new Date(milliseconds))
  const lastParts = formatParts(lastSeen)
  const currentParts = formatParts(now)
  const part = (parts, type) => parts.find(value => value.type === type)?.value || ''
  const month = part(lastParts, 'month').replace(/\.$/, '')
  const year = part(lastParts, 'year') !== part(currentParts, 'year') ? ` ${part(lastParts, 'year')}` : ''
  const formatted = `${part(lastParts, 'day')}. ${month}.${year}`
  return { state: 'offline', label: `Viimati võrgus ${formatted}` }
}

export function CreateEventDialog({ onClose, onCreate, busy, error }) {
  const [date, setDate] = useState(() => currentDateInZone())
  const [start, setStart] = useState('18:00')
  return <Modal onClose={onClose} title="Loo üritus"><form className="q-form" onSubmit={e => { e.preventDefault(); const data = new FormData(e.currentTarget); onCreate({ title: String(data.get('title')).trim(), venue: String(data.get('venue')).trim(), date, start }) }}>
    <label>Ürituse nimi<input name="title" required maxLength={100} autoFocus/></label><label>Koht<input name="venue" maxLength={120} placeholder="Aula või saal"/></label>
    <div className="q-form-grid"><label>Kuupäev<input type="date" value={date} onChange={e => setDate(e.target.value)} required/></label><label>Algusaeg<input type="time" value={start} onChange={e => setStart(e.target.value)} required/></label></div>
    {error && <p className="q-alert" role="alert">{error}</p>}<div className="q-modal-actions"><button type="button" className="q-button q-button--quiet" onClick={onClose}>Tühista</button><button className="q-button q-button--primary" disabled={busy}><Plus size={15}/>{busy ? 'Loon…' : 'Loo üritus'}</button></div>
  </form></Modal>
}

export function NoteDialog({ item, note, onClose, onSave, busy, error }) {
  const [department, setDepartment] = useState(note?.department || 'ALL')
  const [body, setBody] = useState(note?.body || '')
  return <Modal onClose={onClose} title={note ? 'Muuda märkust' : item?.title || 'Lisa märkus'}><form className="q-form" onSubmit={e => { e.preventDefault(); const value = body.trim(); if (value) onSave({ body: value, department }) }}>
    <label>Märkus<textarea name="body" rows={4} required maxLength={800} autoFocus placeholder="Tehniline info selle esinemise kohta" value={body} onChange={e => setBody(e.target.value)}/></label>
    <label>Osakond<select value={department} onChange={e => setDepartment(e.target.value)}>{NOTE_DEPARTMENTS.map(value => <option key={value} value={value}>{DEPARTMENT_LABELS[value]}</option>)}</select></label>
    {error && <p className="q-alert" role="alert">{error}</p>}<div className="q-modal-actions"><button type="button" className="q-button q-button--quiet" onClick={onClose}>Tühista</button><button className="q-button q-button--primary" disabled={busy || !body.trim()}><Check size={15}/>{busy ? 'Salvestan…' : 'Salvesta märkus'}</button></div>
  </form></Modal>
}

function ChatPanel({ eventId, messages, messagesReady, directoryMembers, currentName, onSend, error, networkOnline }) {
  const [text, setText] = useState('')
  const [important, setImportant] = useState(false)
  const [sending, setSending] = useState(false)
  const [arrivingIds, setArrivingIds] = useState(() => new Set())
  const knownIds = useRef(new Set())
  const initializedRef = useRef(false)
  const activeEventId = useRef(eventId)
  const animationTimer = useRef(null)
  const feedRef = useRef(null)
  const directoryById = useMemo(() => Object.fromEntries(directoryMembers.map(person => [person.uid, person])), [directoryMembers])
  useEffect(() => { if (feedRef.current) feedRef.current.scrollTop = feedRef.current.scrollHeight }, [messages.length])
  useEffect(() => {
    if (activeEventId.current !== eventId) {
      activeEventId.current = eventId
      knownIds.current = new Set()
      initializedRef.current = false
      setArrivingIds(new Set())
      return
    }
    if (!messagesReady) return
    if (!initializedRef.current) {
      messages.forEach(message => knownIds.current.add(message.id))
      initializedRef.current = true
      return
    }
    const arriving = messages.filter(message => !knownIds.current.has(message.id)).map(message => message.id)
    messages.forEach(message => knownIds.current.add(message.id))
    if (!arriving.length) return
    setArrivingIds(current => new Set([...current, ...arriving]))
    window.clearTimeout(animationTimer.current)
    animationTimer.current = window.setTimeout(() => setArrivingIds(new Set()), 260)
  }, [eventId, messages, messagesReady])
  useEffect(() => () => window.clearTimeout(animationTimer.current), [])
  const submitMessage = async event => {
    event.preventDefault()
    const body = text.trim()
    if (!body || sending || !networkOnline) return
    const wasImportant = important
    setText('')
    setSending(true)
    try {
      const sent = await onSend(body, wasImportant)
      if (sent) setImportant(false)
      else setText(current => current || body)
    } catch {
      setText(current => current || body)
    } finally {
      setSending(false)
    }
  }
  return <div className="q-chat">{error && <p className="q-chat-error" role="alert">{error}</p>}<div className="q-chat-feed" ref={feedRef} aria-live="polite">
    {messages.map((message, index) => {
      const previous = messages[index - 1]
      const authorId = message.authorId || message.author || ''
      const previousAuthorId = previous?.authorId || previous?.author || ''
      const grouped = Boolean(authorId && authorId === previousAuthorId)
      const authorName = directoryById[message.authorId]?.fullName || message.author || currentName || 'CueDeck'
      return <article key={message.id} className={`q-chat-message ${grouped ? 'is-grouped' : ''} ${arrivingIds.has(message.id) ? 'is-new' : ''} ${message.important === true ? 'is-important' : ''}`}>
        <div className={`q-chat-meta ${grouped ? 'is-grouped' : ''}`}>
          {!grouped && <strong style={{ color: DEFAULT_MEMBER_COLOR }}>{authorName}</strong>}
          <time>{formatMessageTime(message.createdAt)}</time>
          {message.important === true && <span className="q-chat-important-label"><Flag size={12} aria-hidden="true"/>TÄHTIS</span>}
        </div>
        <p>{message.body}</p>
      </article>
    })}
    {!messages.length && <div className="q-chat-empty">Vestlust pole veel alustatud.</div>}
  </div><form className="q-chat-compose" onSubmit={submitMessage}>
    <input value={text} onChange={e => setText(e.target.value)} maxLength={1200} placeholder={sending ? 'Saadan…' : networkOnline ? 'Kirjuta sõnum…' : 'Ootan internetiühendust…'} aria-label="Sõnum" disabled={!networkOnline || sending}/>
    <button className={`q-chat-important-toggle ${important ? 'is-active' : ''}`} type="button" aria-pressed={important} disabled={!networkOnline || sending} onClick={() => setImportant(value => !value)} title={important ? 'Eemalda tähtsuse märge' : 'Märgi tähtsaks'}><Flag size={15}/><span>Tähtis</span></button>
    <button className="q-chat-send" aria-label="Saada sõnum" disabled={!networkOnline || sending || !text.trim()}><Send size={17}/></button>
  </form></div>
}

function Modal({ title, onClose, children }) {
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return <div className="q-modal-backdrop" onPointerDown={e => e.target === e.currentTarget && onClose()}><section className="q-modal" role="dialog" aria-modal="true" aria-label={title}><header><h2>{title}</h2><button className="q-icon-button" onClick={onClose} aria-label="Sulge"><X size={18}/></button></header>{children}</section></div>
}

function getSegmentSchedule(items, drafts) {
  let cursor = 0
  return items.map(item => {
    const start = cursor
    cursor += parseDuration(drafts[item.id]?.duration ?? item.duration) ?? 0
    return { start, end: cursor }
  })
}

function getSplitLimits(height) {
  const compact = window.matchMedia('(max-width: 640px)').matches
  const divider = compact ? 12 : 14
  const productionMin = compact ? 260 : 210
  const chatMin = compact ? 160 : 140
  const min = Math.max(compact ? 40 : 48, productionMin / Math.max(1, height) * 100)
  const max = Math.max(0, Math.min(84, (height - chatMin - divider) / Math.max(1, height) * 100))
  const lower = Math.min(min, max)
  return { min: lower, max: Math.max(lower, max) }
}

function getStartMillis(event) {
  if (!event?.date || !event?.start) return null
  return dateTimeInZone(event.date, event.start)?.getTime() ?? null
}

function formatScheduledTime(eventStart, seconds) {
  if (eventStart === null || eventStart === undefined || !Number.isFinite(eventStart)) return '—'
  return new Intl.DateTimeFormat('et-EE', { timeZone: EVENT_TIME_ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(eventStart + seconds * 1000))
}

function formatEventDate(event) {
  const value = timestampToMillis(event?.startAt) ?? getStartMillis(event)
  if (value === null) return event?.date || '—'
  return new Intl.DateTimeFormat('et-EE', { timeZone: EVENT_TIME_ZONE, day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(value))
}

function formatEventStart(event) {
  const value = timestampToMillis(event?.startAt) ?? getStartMillis(event)
  return value === null ? event?.start || '' : new Intl.DateTimeFormat('et-EE', { timeZone: EVENT_TIME_ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(value))
}

function formatMessageTime(value) {
  const time = timestampToMillis(value)
  return time === null ? '' : new Intl.DateTimeFormat('et-EE', { timeZone: EVENT_TIME_ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(time))
}

function initials(value = '') {
  return String(value).trim().split(/\s+/).slice(0, 2).map(part => part[0] || '').join('').toUpperCase() || 'Q'
}
