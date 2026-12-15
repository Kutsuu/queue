import { isSceneChangeItem, MAX_QUEUE_ITEMS } from './timeline.js'

const EDITABLE_FIELDS = ['title', 'performer', 'duration']

export function parseEditorClipboard(value) {
  if (typeof value !== 'string' || (!value.includes('\t') && !/[\r\n]/.test(value))) return []
  const lines = value.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n')
  if (lines[lines.length - 1] === '') lines.pop()
  const rows = lines.map(line => line.split('\t'))
  const first = rows[0]?.map(cell => cell.trim().toLocaleLowerCase('et')) || []
  const aliases = [
    ['esinemine', 'title', 'pealkiri'],
    ['laval', 'performer', 'esineja'],
    ['kestus', 'duration'],
  ]
  const columnIndexes = aliases.map(names => first.findIndex(cell => names.includes(cell)))
  const hasHeader = columnIndexes[0] >= 0 && columnIndexes.filter(index => index >= 0).length >= 2
  return hasHeader
    ? rows.slice(1).map(row => columnIndexes.map(index => index >= 0 ? row[index] ?? '' : ''))
    : rows
}

export function mapEditorClipboard({ items, drafts, startItemId, startField, rows, maxItems = MAX_QUEUE_ITEMS, colors = [] }) {
  const startFieldIndex = EDITABLE_FIELDS.indexOf(startField)
  const performances = items.filter(item => !isSceneChangeItem(item))
  const startRowIndex = performances.findIndex(item => item.id === startItemId)
  if (startFieldIndex < 0 || startRowIndex < 0) return { drafts, additions: [], applied: 0, ignored: rows.length }

  const nextDrafts = { ...drafts }
  const additions = []
  let targetIndex = startRowIndex
  let applied = 0
  let ignored = 0

  for (const cells of rows) {
    if (!cells.some(cell => String(cell ?? '').trim())) {
      targetIndex += 1
      continue
    }
    const values = cells.slice(0, EDITABLE_FIELDS.length - startFieldIndex)
    if (targetIndex < performances.length) {
      const item = performances[targetIndex]
      const next = { ...(nextDrafts[item.id] || item) }
      values.forEach((value, offset) => {
        next[EDITABLE_FIELDS[startFieldIndex + offset]] = String(value ?? '')
      })
      nextDrafts[item.id] = next
      applied += 1
    } else if (startFieldIndex === 0 && String(cells[0] ?? '').trim() && items.length + additions.length < maxItems) {
      additions.push({
        title: String(cells[0] ?? ''),
        performer: String(cells[1] ?? ''),
        duration: String(cells[2] ?? '').trim() || '03:00',
        color: colors[(items.length + additions.length) % Math.max(colors.length, 1)] || '#7645ff',
        type: 'performance',
      })
    } else {
      ignored += 1
    }
    targetIndex += 1
  }

  return { drafts: nextDrafts, additions, applied, ignored }
}
