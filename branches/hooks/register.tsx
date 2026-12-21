import { atom, read, update } from 'claude-code'
import type {
  EngineInterface,
  ModelCompleteResult,
  Register,
  RenderInput,
} from 'claude-code'

import type { Branch, Turn, View } from '../types'

const PANE = 'branches'

// Your bubbles on the desktop app: see-through black over the panel's white,
// the same #f3f3f3 the main chat's bubbles are. The border takes the same
// colour, for rounded corners with no visible edge.
const BUBBLE_BG = '#0000000c'
// Sent ahead of a branch's first question (never shown or stored), so the
// model answers the question instead of carrying on with the main chat's task.
const FRAME =
  '[Side branch: the person opened a side panel to ask about the conversation up to this point. ' +
  'Answer only their question below, in text. You have no tools here, and nothing you write ' +
  "reaches the main chat. Don't continue or resume any task from the main conversation.]\n\n"

const EMPTY_VIEW: View = {
  openId: null,
  isBusy: false,
  isSummarizing: false,
  rowFilter: null,
  streaming: '',
  error: null,
}

// Change a shape tag when that value's fields change: it declines what an
// earlier version stored.
const list = atom({ plugin: 'branches', key: 'list' } as const, [] as Branch[], { shape: 'list-1' })
const view = atom({ plugin: 'branches', key: 'view' } as const, EMPTY_VIEW, { shape: 'view-4' })
// The reply whose branches the panel shows now: its control gets a ring.
// Apart from `view`, so a streaming reply doesn't redraw every message.
const active = atom({ plugin: 'branches', key: 'active' } as const, null as string | null)

async function syncActive($: EngineInterface) {
  const v = await read($, view)
  const rowId = v.openId
    ? ((await read($, list)).find(b => b.id === v.openId)?.rowId ?? null)
    : v.rowFilter
  if ((await read($, active)) !== rowId) await update($, active, () => rowId)
}

// The running branch call, so Stop can cut it. Module memory: a reload drops it.
let stop: AbortController | null = null
// True while showPane closes and reopens the panel, which isn't the person closing it.
let isReopening = false
// Temporary: every close the mod hears, for /branches-debug.
const closesHeard: string[] = []
// Temporary: each change in how the panel is drawn (its seat), for /branches-debug.
const seatsSeen: string[] = []

const squash = (text: string) => text.replace(/\s+/g, ' ').trim()
const snippet = (text: string, max = 90) => {
  const one = squash(text)
  return one.length > max ? `${one.slice(0, max - 1)}…` : one
}

async function storeKey($: EngineInterface) {
  return `session:${await $.session.id()}`
}

async function save($: EngineInterface) {
  await $.store.set(await storeKey($), await read($, list))
}

/**
 * The history ID for an on-screen row. Your own messages show with their
 * history ID already. Claude's replies show with a different one, so the
 * reply is found in the history by its text, the newest match winning.
 */
async function findAnchor(
  $: EngineInterface,
  rowId: string,
  role: 'user' | 'assistant',
  text: string,
): Promise<string | null> {
  const rows = await $.session.messages({ last: 400 })
  if (!Array.isArray(rows)) return null

  if (rows.some(r => r.uuid === rowId)) return rowId

  const needle = squash(text).slice(0, 300)
  if (!needle) return null
  for (let i = rows.length - 1; i >= 0; i--) {
    const r = rows[i]
    if (r && r.role === role && r.uuid && r.text && squash(r.text).includes(needle)) return r.uuid
  }
  return null
}

async function startBranch(
  $: EngineInterface,
  rowId: string,
  role: 'user' | 'assistant',
  text: string,
) {
  const anchorId = await findAnchor($, rowId, role, text)
  if (!anchorId) {
    $.ui.toast("Couldn't find that message in the chat history, so it can't be branched.")
    return
  }

  await addBranch($, { rowId, anchorId, anchorRole: role, anchorText: snippet(text, 200) })
}

type Anchor = Pick<Branch, 'rowId' | 'anchorId' | 'anchorRole' | 'anchorText'>

async function addBranch($: EngineInterface, anchor: Anchor) {
  const branch: Branch = {
    id: `b${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    ...anchor,
    turns: [],
    tokens: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    createdAt: Date.now(),
  }
  await update($, list, all => [...all, branch])
  await update($, view, v => ({ ...EMPTY_VIEW, openId: branch.id, rowFilter: v.rowFilter }))
  await syncActive($)
  await save($)
  await showPane($, 'Branch')
}

/** A new branch from the same reply as an existing one: its anchor is known. */
async function branchAgain($: EngineInterface, rowId: string) {
  const from = (await read($, list)).find(b => b.rowId === rowId)
  if (!from) return
  const { anchorId, anchorRole, anchorText } = from
  await addBranch($, { rowId, anchorId, anchorRole, anchorText })
}

/** The panel listing one reply's branches, from that reply's control. */
async function openReply($: EngineInterface, rowId: string) {
  await update($, view, () => ({ ...EMPTY_VIEW, rowFilter: rowId }))
  await syncActive($)
  await showPane($, 'Branches')
}

/**
 * Brings the panel into view from the chat. Where the person hid the app's
 * side panel, the pane is still open but out of sight, and opening it again
 * only retitles it (the app may still report it as shown). So an open pane is
 * closed and opened afresh, which seats it as its first open did.
 */
async function showPane($: EngineInterface, title: string) {
  isReopening = true
  try {
    if ((await $.ui.panes()).some(p => p.id === PANE)) await $.ui.close({ id: PANE })
    await $.ui.open({ id: PANE, title, focus: true })
  } finally {
    isReopening = false
  }
}

/** Every branch in the chat, with no reply filter. */
async function openAll($: EngineInterface) {
  await update($, view, () => ({ ...EMPTY_VIEW }))
  await syncActive($)
  await $.ui.open({ id: PANE, title: 'Branches' })
}

/** `reveal`: the press came from the chat, so bring the panel into view. */
async function openBranch($: EngineInterface, id: string | null, reveal = false) {
  await update($, view, v => ({ ...EMPTY_VIEW, openId: id, rowFilter: v.rowFilter }))
  await syncActive($)
  const title = id ? 'Branch' : 'Branches'
  if (reveal) await showPane($, title)
  else await $.ui.open({ id: PANE, title })
}

async function deleteBranch($: EngineInterface, id: string) {
  await update($, list, all => all.filter(b => b.id !== id))
  await update($, view, v => (v.openId === id ? { ...EMPTY_VIEW } : v))
  await syncActive($)
  await save($)
}

async function ask($: EngineInterface, id: string, question: string) {
  const text = question.trim()
  if (!text || (await read($, view)).isBusy) return

  const branch = (await read($, list)).find(b => b.id === id)
  if (!branch) return

  const turns: Turn[] = [...branch.turns, { role: 'user', text }]
  await update($, list, all => all.map(b => (b.id === id ? { ...b, turns } : b)))
  await update($, view, v => ({ ...v, isBusy: true, streaming: '', error: null }))

  // One turn goes as plain text; a longer branch as its back-and-forth.
  const prompt =
    turns.length === 1
      ? `${FRAME}${text}`
      : turns.map((t, i) => ({
          role: t.role,
          content: [{ type: 'text', text: i === 0 ? `${FRAME}${t.text}` : t.text }],
        }))

  stop = new AbortController()
  let error: string | null = null
  try {
    // No `model`: the main chat's model and system prompt, so its cache can serve the history.
    const request = { from: { upTo: branch.anchorId }, prompt, maxTokens: 8192 }
    let r: ModelCompleteResult
    try {
      const reply = $.model.stream(request, { signal: stop.signal })
      for await (const piece of reply) {
        await update($, view, v => ({ ...v, streaming: v.streaming + piece.text }))
      }
      r = await reply.result
    } catch (err) {
      // Where streaming isn't offered (the test kit), the reply arrives whole.
      if (!(err instanceof TypeError && /stream/.test(String(err)))) throw err
      r = await $.model.complete(request, { signal: stop.signal })
    }
    const used = r.usage
    if (r.isAnswered) {
      turns.push({ role: 'assistant', text: r.text })
    } else {
      error =
        r.reason === 'aborted'
          ? 'Stopped.'
          : r.reason === 'api-error'
            ? `The model call failed (${r.status ?? 'no status'}).`
            : 'The model sent back no text.'
    }
    await update($, list, all =>
      all.map(b =>
        b.id === id
          ? {
              ...b,
              turns: [...turns],
              tokens: used
                ? {
                    input: b.tokens.input + used.input_tokens,
                    output: b.tokens.output + used.output_tokens,
                    cacheRead: b.tokens.cacheRead + used.cache_read_input_tokens,
                    cacheWrite: b.tokens.cacheWrite + used.cache_creation_input_tokens,
                  }
                : b.tokens,
            }
          : b,
      ),
    )
  } catch (err) {
    error = `The model call was refused: ${String(err)}`
  } finally {
    stop = null
    await update($, view, v => ({ ...v, isBusy: false, streaming: '', error }))
    await save($)
  }
}

/**
 * Puts a short summary of the branch in the main chat's message box, as a
 * draft written in the person's voice. A small, fast model writes it from the
 * branch alone; where it can't, the branch's last reply goes in instead.
 */
async function sendToMainChat($: EngineInterface, id: string) {
  const branch = (await read($, list)).find(b => b.id === id)
  if (!branch || (await read($, view)).isSummarizing) return
  const lastReply = [...branch.turns].reverse().find(t => t.role === 'assistant')
  if (!lastReply) return

  await update($, view, v => ({ ...v, isSummarizing: true }))
  let text = lastReply.text
  let note: string | null = null
  try {
    const transcript = branch.turns
      .map(t => `${t.role === 'user' ? 'Me' : 'Claude'}: ${t.text}`)
      .join('\n\n')
    const r = await $.model.complete({
      model: 'haiku',
      prompt:
        'I had a side conversation with Claude that branched off this reply in my main chat:\n\n' +
        `"${branch.anchorText}"\n\nThe side conversation:\n\n${transcript}\n\n` +
        'Write a short message I can paste into the main chat to bring it up to date: what I ' +
        'asked in the side conversation and what came out of it, in my voice (first person), ' +
        'starting with "In a side branch". At most four sentences, plain text, no preamble.',
    })
    if (r.isAnswered && r.text.trim()) text = r.text.trim()
    else note = "Couldn't summarize the branch, so its last reply was added instead."
  } catch {
    note = "Couldn't summarize the branch, so its last reply was added instead."
  } finally {
    await update($, view, v => ({ ...v, isSummarizing: false }))
  }

  // The draft appearing in the box is the confirmation; only problems get a pop-up.
  const filled = await $.prompt.fill({ text, mode: 'append' })
  if (!filled.isFilled)
    $.ui.toast(
      filled.refusal === 'dialog'
        ? 'Close the open dialog first, then try again.'
        : "Couldn't add it to the message box.",
    )
  else if (note) $.ui.toast(note)
}

/** The Branch button and badge under each message. */
async function rowControls(
  $: EngineInterface,
  e: RenderInput<'UserMessage' | 'AssistantMessage'>,
  role: 'user' | 'assistant',
) {
  const { Box, Button, Text } = $.ui.resolve(e)
  const rowId = e.requestId
  const text = e.props.text
  const mine = (await read($, list)).filter(b => b.rowId === rowId)
  const isActive = (await read($, active)) === rowId

  // Under your message (drawn on the right) the controls sit right; under
  // Claude's reply (drawn on the left) they sit left.
  return (
    <Box
      gap="sm"
      marginTop="xs"
      justifyContent={role === 'user' ? 'flex-end' : 'flex-start'}
    >
      {mine.length === 0 ? (
        <Button
          key="branches-new"
          plain
          dimColor
          label="⎇"
          onPress={() => startBranch($, rowId, role, text)}
        />
      ) : (
        // One pill: the reply's branches, and New branch, in the panel. While
        // the panel shows this reply's branches, its label turns orange: the
        // pill keeps its size, so nothing around it moves.
        <Button
          key="branches-open"
          variant="secondary"
          onPress={() => openReply($, rowId)}
        >
          <Text {...(isActive ? { color: 'claude' } : {})}>{`⎇ ${mine.length}`}</Text>
        </Button>
      )}
    </Box>
  )
}

function ago(at: number) {
  const minutes = Math.round((Date.now() - at) / 60000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} h ago`
  const days = Math.round(hours / 24)
  return days === 1 ? 'yesterday' : `${days} days ago`
}

const fmt = (n: number) => (n >= 10000 ? `${Math.round(n / 1000)}k` : String(n))

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'branches',
      description: 'Open the branches panel for this chat',
    })
    // Temporary: what the mod hears when the panel closes.
    await $.command.register({
      name: 'branches-debug',
      description: 'Show what the branches mod knows about its panel',
    })
    const stored = await $.store.get(await storeKey($))
    if (Array.isArray(stored)) await update($, list, () => stored as Branch[])

    return next(e)
  })

  // Closing the panel clears the highlight; the mod's own close and reopen,
  // to bring a hidden panel back, does not.
  on('ui.close', async ($, e, next) => {
    closesHeard.push(`${new Date().toISOString().slice(11, 19)} ${e.id} ${e.origin.kind}${isReopening ? ' (reopen)' : ''}`)
    const closed = await next(e)
    if (e.id === PANE && !isReopening) await update($, active, () => null)
    return closed
  })

  on('command.run', { command: 'branches-debug' }, async $ => {
    const panes = await $.ui.panes()
    return {
      text: [
        `Panes the app reports: ${JSON.stringify(panes)}`,
        `Highlighted reply: ${(await read($, active)) ?? 'none'}`,
        `Closes heard: ${closesHeard.length ? closesHeard.join(', ') : 'none'}`,
        `Panel drawn as: ${seatsSeen.length ? seatsSeen.join(', ') : 'never'}`,
      ].join('\n'),
    }
  })

  on('command.run', { command: 'branches' }, async $ => {
    await update($, view, () => ({ ...EMPTY_VIEW }))
    await syncActive($)
    await showPane($, 'Branches')
    return { text: 'Branches panel opened.' }
  })

  // Branch only from Claude's replies: the app already has its own fork on your messages.
  on('ui.render', { component: 'AssistantMessage' }, async ($, e, next) => {
    const row = await next(e)
    if (e.props.isSummary || !e.props.text.trim()) return row
    const { Box } = $.ui.resolve(e)

    return (
      <Box flexDirection="column">
        {row}
        {await rowControls($, e, 'assistant')}
      </Box>
    )
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const seat = `${e.surface}/${e.props.placement}`
    if (!seatsSeen.length || !seatsSeen[seatsSeen.length - 1]!.endsWith(seat))
      seatsSeen.push(`${new Date().toISOString().slice(11, 19)} ${seat}`)
    const { Box, Button, Text, Markdown, Input } = $.ui.resolve(e)
    const all = await read($, list)
    const v = await read($, view)
    const branch = all.find(b => b.id === v.openId)

    if (e.props.placement === 'widget') {
      return <Text dimColor>{branch ? `Branch: ${snippet(branch.anchorText, 30)}` : `${all.length} branches`}</Text>
    }

    if (!branch) {
      const forReply = v.rowFilter ? all.filter(b => b.rowId === v.rowFilter) : []
      const isReply = forReply.length > 0
      const shown = isReply ? forReply : all
      const rowId = v.rowFilter
      return (
        <Box flexDirection="column" gap="md">
          {isReply && rowId && (
            <Box gap="sm" justifyContent="space-between">
              <Button key="all" label="All branches" onPress={() => openAll($)} />
              <Button
                key="new-branch"
                variant="primary"
                label="⎇ New branch"
                onPress={() => branchAgain($, rowId)}
              />
            </Box>
          )}
          {shown.length === 0 && (
            <Text dimColor>No branches yet. Press ⎇ under any of Claude's replies to start one.</Text>
          )}
          {shown.length > 0 && (
            <Text dimColor size="caption">
              {isReply
                ? `${shown.length === 1 ? '1 branch' : `${shown.length} branches`} from this reply · newest first`
                : `${shown.length === 1 ? '1 branch' : `${shown.length} branches`} in this chat · newest first`}
            </Text>
          )}
          {shown
            .slice()
            .reverse()
            .map(b => {
              const exchanges = Math.ceil(b.turns.length / 2)
              const lastQuestion = [...b.turns].reverse().find(x => x.role === 'user')
              return (
                <Box
                  key={`card-${b.id}`}
                  flexDirection="column"
                  gap="sm"
                  padding="md"
                  borderStyle="round"
                  borderColor="promptBorder"
                >
                  <Box flexDirection="column" gap="xs">
                      <Text dimColor size="caption">
                        {b.anchorRole === 'user' ? 'From your message' : "From Claude's reply"}
                      </Text>
                      <Text weight="medium">{snippet(b.anchorText, 140)}</Text>
                      {lastQuestion && (
                        <Text dimColor italic>
                          You asked: {snippet(lastQuestion.text, 80)}
                        </Text>
                      )}
                  </Box>
                  <Box gap="sm" justifyContent="space-between" alignItems="center">
                    <Text dimColor size="caption">
                      {exchanges === 0
                        ? 'No questions yet'
                        : exchanges === 1
                          ? '1 exchange'
                          : `${exchanges} exchanges`}{' '}
                      · {ago(b.createdAt)}
                    </Text>
                    <Box gap="sm">
                      <Button
                        key={`del-${b.id}`}
                        plain
                        dimColor
                        label="Delete"
                        onPress={() => deleteBranch($, b.id)}
                      />
                      <Button
                        key={`open-${b.id}`}
                        variant="primary"
                        label="Open"
                        onPress={() => openBranch($, b.id)}
                      />
                    </Box>
                  </Box>
                </Box>
              )
            })}
        </Box>
      )
    }

    const lastReply = [...branch.turns].reverse().find(t => t.role === 'assistant')
    const t = branch.tokens

    return (
      <Box flexDirection="column" gap="md">
        <Box gap="sm" justifyContent="space-between">
          <Button
            key="back"
            label={v.rowFilter ? '← Back' : 'All branches'}
            onPress={() => openBranch($, null)}
          />
          <Button key="delete" label="Delete" onPress={() => deleteBranch($, branch.id)} />
        </Box>

        <Box flexDirection="column" gap="xs">
          <Text dimColor size="caption">
            {branch.anchorRole === 'user'
              ? 'Branched after your message:'
              : "Branched after Claude's reply:"}
          </Text>
          <Text>{branch.anchorText}</Text>
        </Box>

        {branch.turns.length === 0 && !v.isBusy && (
          <Text dimColor>
            Ask something below. The branch sees the chat up to that message; the main chat
            doesn't see the branch.
          </Text>
        )}

        {branch.turns.map((turn, i) =>
          turn.role === 'user' ? (
            // Your messages: right-aligned bubbles, as in the main chat.
            <Box key={`turn-${i}`} justifyContent="flex-end" marginLeft="lg">
              <Box
                paddingX="md"
                paddingY="sm"
                {...(e.surface === 'desktop'
                  ? { backgroundColor: BUBBLE_BG, borderStyle: 'round', borderColor: BUBBLE_BG }
                  : { backgroundColor: 'promptBorder' })}
              >
                <Text size="body">{turn.text}</Text>
              </Box>
            </Box>
          ) : (
            // Claude's replies: left-aligned, no bubble, as in the main chat.
            <Box key={`turn-${i}`} flexDirection="column">
              <Markdown key={`md-${i}`} text={turn.text} />
            </Box>
          ),
        )}

        {v.isBusy && (
          <Box flexDirection="column">
            {v.streaming ? (
              <Markdown key="streaming" text={v.streaming} />
            ) : (
              <Text dimColor>Thinking…</Text>
            )}
          </Box>
        )}

        {v.error && <Text color="error">{v.error}</Text>}

        <Input
          // A new key after each question gives an empty field. The field keeps
          // its own text while typing, so a keystroke redraws nothing.
          key={`ask-${branch.id}-${branch.turns.length}`}
          placeholder={v.isBusy ? 'Waiting for the reply…' : 'Ask in this branch'}
          submitLabel="Send"
          rows={3}
          onSubmit={value => void ask($, branch.id, value)}
        />

        <Box gap="sm" justifyContent="flex-end">
          {v.isBusy && <Button key="stop" label="Stop" onPress={() => stop?.abort()} />}
          {lastReply && !v.isBusy && (
            <Button
              key="to-main"
              variant="primary"
              label={v.isSummarizing ? 'Summarizing…' : 'Send summary to main chat'}
              onPress={() => sendToMainChat($, branch.id)}
            />
          )}
        </Box>

        {(t.input > 0 || t.output > 0) && (
          <Text dimColor size="caption">
            Tokens used: {fmt(t.input + t.cacheRead + t.cacheWrite)} in ({fmt(t.cacheRead)} from
            cache), {fmt(t.output)} out
          </Text>
        )}
      </Box>
    )
  })
}
