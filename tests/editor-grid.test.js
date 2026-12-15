import test from 'node:test'
import assert from 'node:assert/strict'
import { mapEditorClipboard, parseEditorClipboard } from '../src/editorGrid.js'

const queue = [
  { id: 'act-1', title: 'Opening', performer: 'Team A', duration: '01:00', type: 'performance' },
  { id: 'change-1', title: 'Lava vahetus', duration: '00:30', type: 'scene-change' },
  { id: 'act-2', title: 'Finale', performer: 'Team B', duration: '02:00', type: 'performance' },
]

test('parses Excel clipboard rows, Windows line endings and an optional header', () => {
  assert.deepEqual(parseEditorClipboard('Esinemine\tLaval\tKestus\r\nOpening\tTeam A\t01:00\r\n'), [
    ['Opening', 'Team A', '01:00'],
  ])
  assert.deepEqual(parseEditorClipboard('Opening\tTeam A\t01:00\r\nFinale\tTeam B\t02:00'), [
    ['Opening', 'Team A', '01:00'],
    ['Finale', 'Team B', '02:00'],
  ])
  assert.deepEqual(parseEditorClipboard('#\tEsinemine\tLaval\tKestus\r\n01\tOpening\tTeam A\t01:00'), [
    ['Opening', 'Team A', '01:00'],
  ])
  assert.deepEqual(parseEditorClipboard('single cell'), [])
})

test('pastes across performances while skipping optional scene changes', () => {
  const result = mapEditorClipboard({
    items: queue,
    drafts: {},
    startItemId: 'act-1',
    startField: 'title',
    rows: [
      ['Opening act', 'Team A', '01:30'],
      ['Closing act', 'Team B', '02:30'],
      ['Encore', 'Team C', '00:45'],
    ],
    maxItems: 400,
    colors: ['#111111', '#222222', '#333333'],
  })

  assert.equal(result.drafts['act-1'].title, 'Opening act')
  assert.equal(result.drafts['act-1'].performer, 'Team A')
  assert.equal(result.drafts['act-2'].title, 'Closing act')
  assert.equal(result.drafts['act-2'].duration, '02:30')
  assert.equal(result.additions.length, 1)
  assert.deepEqual(result.additions[0], {
    title: 'Encore', performer: 'Team C', duration: '00:45', color: '#111111', type: 'performance',
  })
  assert.equal(result.applied, 2)
  assert.equal(result.ignored, 0)
})

test('maps single-column paste from the selected field and respects queue capacity', () => {
  const result = mapEditorClipboard({
    items: queue,
    drafts: { 'act-2': { ...queue[2], title: 'Existing draft' } },
    startItemId: 'act-1',
    startField: 'performer',
    rows: [['New team'], ['Last team']],
  })
  assert.equal(result.drafts['act-1'].performer, 'New team')
  assert.equal(result.drafts['act-2'].title, 'Existing draft')
  assert.equal(result.drafts['act-2'].performer, 'Last team')
  assert.equal(result.additions.length, 0)

  const full = mapEditorClipboard({
    items: queue,
    drafts: {},
    startItemId: 'act-2',
    startField: 'title',
    rows: [['Finale'], ['Overflow']],
    maxItems: queue.length + 1,
  })
  assert.equal(full.additions.length, 1)
  assert.equal(full.ignored, 0)

  const atCapacity = mapEditorClipboard({
    items: queue,
    drafts: {},
    startItemId: 'act-2',
    startField: 'title',
    rows: [['Finale'], ['Overflow']],
    maxItems: queue.length,
  })
  assert.equal(atCapacity.additions.length, 0)
  assert.equal(atCapacity.ignored, 1)
})
