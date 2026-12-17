import test from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

globalThis.window = { innerHeight: 900, matchMedia: () => ({ matches: false }) }

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', optimizeDeps: { noDiscovery: true } })
const { CountdownView, ProductionView, QueueEditor, SettingsPage } = await vite.ssrLoadModule('/src/ProductionViews.jsx')

const items = [
  { id: 'act-1', title: 'Opening', performer: 'Stage team', duration: '01:00', type: 'performance', color: '#176c68' },
  { id: 'change-1', title: 'Stage change', duration: '00:30', type: 'scene-change' },
  { id: 'act-2', title: 'Next act', performer: 'Guest', duration: '02:00', type: 'performance' },
]

const timeline = {
  currentIndex: 0,
  itemId: 'act-1',
  positionMs: 15_000,
  positionSeconds: 15,
  effectiveStatus: 'playing',
  autoContinue: true,
  starts: [
    { start: 0, end: 60, duration: 60 },
    { start: 60, end: 90, duration: 30 },
    { start: 90, end: 210, duration: 120 },
  ],
}

test('Host production screen renders aligned controls, manual department filters and segment countdown', async () => {
  const markup = renderToStaticMarkup(createElement(ProductionView, {
    mode: 'host', event: { title: 'Test event' }, items, timeline, serverNow: Date.now(),
    selectedId: 'act-2', onSelect: () => {}, notesByItem: {}, noteFilters: ['HELI', 'VALGUS', 'VIDEO', 'MUU'],
    onToggleNoteFilter: () => {}, messages: [], messagesReady: true, directoryMembers: [], eventId: 'test',
    currentName: 'Test Member', onSendMessage: async () => true, chatError: '', onSkipBack: () => {},
    onSkipForward: () => {}, onTogglePlay: () => {}, onToggleAutoContinue: () => {}, onJumpSelected: () => {},
    busy: false, clockWarning: '', networkOnline: true,
  }))
  assert.match(markup, /class="q-play-button is-playing"/)
  assert.match(markup, />AUTOSKIP<\/button>/)
  assert.match(markup, /class="q-end-countdown"[^>]*>-00:45<\/output>/)
  assert.match(markup, /aria-label="Märkmete filter"/)
  assert.doesNotMatch(markup, /KÕIK/)
})

test('Timer and Settings render their new states without throwing', () => {
  const timerMarkup = renderToStaticMarkup(createElement(CountdownView, {
    items, timeline, offline: false, onExit: () => {},
  }))
  assert.match(timerMarkup, /class="q-countdown-screen"/)

  const settingsMarkup = renderToStaticMarkup(createElement(SettingsPage, {
    events: [], selectedEventId: '', member: { uid: 'member-1', fullName: 'Test Member', email: 'test@example.test' },
    directoryMembers: [
      { uid: 'member-1', fullName: 'Test Member' },
      { uid: 'admin-1', fullName: 'Long Admin Display Name', admin: true },
    ], directoryError: '', networkOnline: true,
    bugReportBusy: false, onSelectEvent: () => {}, onCreateEvent: () => {}, onSignOut: () => {},
    onSaveProfile: async () => true, onSendBugReport: async () => true,
  }))
  assert.match(settingsMarkup, /Viimane aktiivsus teadmata/)
  assert.match(settingsMarkup, /class="q-member-identity"><strong>Test Member<\/strong><\/div><span class="q-member-status-dot/)
  assert.match(settingsMarkup, /class="q-member-identity"><strong>Long Admin Display Name<\/strong><span class="q-admin-badge">Admin<\/span><\/div><span class="q-member-status-dot/)
  assert.match(settingsMarkup, /q-bug-report-body/)
})

test('Edit renders only the active desktop grid or touch-friendly list and keeps scene changes optional', () => {
  const props = {
    event: { id: 'event-1', title: 'Test event', start: '17:00', date: '2026-12-16' },
    items: [
      { id: 'act-1', title: 'Opening', performer: 'Team A', duration: '01:00', type: 'performance', color: '#176c68' },
      { id: 'act-2', title: 'Finale', performer: 'Team B', duration: '02:00', type: 'performance', color: '#7645ff' },
    ],
    notesByItem: {}, noteBusy: false, onAddNote: () => {}, onEditNote: () => {}, onDeleteNote: () => {},
    onSaveItem: async () => true, onSaveItems: async () => true, onDeleteItem: () => {}, onMoveItem: () => {},
    onAddItem: async () => true, onSaveEvent: async () => true,
  }
  globalThis.window.matchMedia = () => ({ matches: false })
  const desktopMarkup = renderToStaticMarkup(createElement(QueueEditor, props))
  assert.match(desktopMarkup, /class="q-editor-desktop"/)
  assert.match(desktopMarkup, /<table class="q-editor-table">/)
  assert.doesNotMatch(desktopMarkup, /class="q-editor-mobile"/)
  assert.match(desktopMarkup, /Kleebi Excelist veerud: Esinemine · Laval · Kestus/)
  assert.match(desktopMarkup, /Lisa 1 min Lava vahetus/)
  assert.match(desktopMarkup, /aria-label="Eemalda esinemine"/)

  globalThis.window.matchMedia = () => ({ matches: true })
  const compactMarkup = renderToStaticMarkup(createElement(QueueEditor, props))
  assert.match(compactMarkup, /class="q-editor-mobile"/)
  assert.match(compactMarkup, /class="q-editor-mobile-card /)
  assert.doesNotMatch(compactMarkup, /class="q-editor-desktop"/)
})

test.after(async () => {
  await vite.close()
})
