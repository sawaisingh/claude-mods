import { expect, test } from 'claude-code/testing'

const PANE = {
  plugin: 'branches',
  component: 'Pane',
  requestId: 'branches',
  props: {
    title: 'Branch',
    isFocused: false,
    bodyColumns: 60,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 40 },
    view: {},
  },
} as const

// Longer than the 200 characters earlier versions kept.
const REPLY = `Here is the plan.\n\n${'It has several steps. '.repeat(15)}\n\nThat is the end.`

const REPLY_ROW = {
  plugin: 'branches',
  component: 'AssistantMessage',
  requestId: 'msg_abc-t0',
  props: { text: REPLY, isFirstOfReply: true },
} as const

const SAVED = [
  {
    id: 'b1',
    rowId: 'msg_abc-t0',
    anchorId: 'a-1',
    anchorRole: 'assistant',
    // As an earlier version saved it: cut short.
    anchorText: 'Here is the plan. It has several…',
    turns: [
      { role: 'user', text: 'Why this one?' },
      { role: 'assistant', text: 'Because it is shorter.' },
    ],
    tokens: { input: 10, output: 5, cacheRead: 900, cacheWrite: 0 },
    createdAt: 1,
  },
]

// The test kit refuses $.session.messages({ last }) and $.model.complete({ from }),
// which the app accepts, so the Branch button's lookup and the branch's model
// call are checked in the app. Here a saved branch is loaded from the store.
test("a saved branch: badge, its turns, tokens, and send to the message box", async ($, on) => {
  const calls: { filled?: string } = {}

  // Stands for the engine's own drawing of the reply.
  on('ui.render', { component: 'AssistantMessage' }, ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>{e.props.text}</Text>
  })

  on('session.id', () => ({ value: 's1' }))
  on('store.get', () => ({ value: SAVED }))
  on('store.set', () => ({ value: undefined }))
  on('command.register', () => ({ value: { command: 'branches' } }))
  const paneCalls: string[] = []
  on('ui.open', () => {
    paneCalls.push('open')
    return { value: { isPlaced: true } }
  })
  on('ui.close', () => {
    paneCalls.push('close')
    return { value: undefined }
  })
  on('ui.panes', () => ({
    value: [{ id: 'branches', title: 'Branch', isShown: true, isFocused: false, isPlaced: true }],
  }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('model.complete', () => ({
    value: {
      isAnswered: true,
      text: 'In a side branch I asked why; shorter won.',
      model: 'haiku',
      usage: { input_tokens: 50, output_tokens: 12, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
    },
  }))
  on('prompt.fill', (_, e) => {
    calls.filled = (e as { text: string }).text
    return { isFilled: true, text: calls.filled }
  })

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  // The reply's row gets a Branch button and a badge for the saved branch.
  const row = await $.ui.mount({ ...REPLY_ROW, surface: 'desktop' })
  // A reply with branches shows one pill with the count; one without, the icon alone.
  expect(await row.find({ key: 'branches-new' })).toBeUndefined()
  expect((await row.find({ key: 'branches-open' }))?.text).toBe('⎇ 1')
  const bare = await $.ui.mount({ ...REPLY_ROW, requestId: 'msg_other-t0', surface: 'desktop' })
  expect((await bare.find({ key: 'branches-new' }))?.text).toBe('⎇')
  await bare.unmount()

  // From the chat, an open pane is closed and opened afresh, so it shows even
  // where the app's side panel was hidden.
  await row.press({ key: 'branches-open' })
  expect(paneCalls).toEqual(['close', 'open'])

  const pane = await $.ui.mount({ ...PANE, surface: 'desktop' })
  // The pill opens this reply's branches, with New branch; then one is opened.
  expect(await pane.find({ key: 'new-branch' })).toBeDefined()
  await pane.press({ key: 'open-b1' })
  expect(await pane.find({ type: 'Text', text: /Branched after Claude's reply/ })).toBeDefined()

  // The reply branched from shows whole, even on a branch saved cut short.
  expect((await pane.find({ key: 'anchor' }))?.text).toBe(REPLY)

  expect((await pane.find({ type: 'Markdown', text: /shorter/ }))?.text).toBe('Because it is shorter.')
  expect(await pane.find({ type: 'Text', text: /900 from/ })).toBeDefined()

  for (const surface of ['terminal', 'vscode', 'mobile'] as const) {
    const other = await $.ui.mount({ ...PANE, surface })
    expect(await other.find({ text: /Because it is shorter/ })).toBeDefined()
    await other.unmount()
    const otherRow = await $.ui.mount({ ...REPLY_ROW, surface })
    expect((await otherRow.find({ key: 'branches-open' }))?.text).toBe('⎇ 1')
    await otherRow.unmount()
  }

  await pane.press({ key: 'to-main' })
  expect(calls.filled).toBe('In a side branch I asked why; shorter won.')

  await pane.unmount()
  await row.unmount()
})

test('the empty panel says how to start', async $ => {
  const pane = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await pane.find({ type: 'Text', text: /No branches yet/ })).toBeDefined()
  await pane.unmount()
})
