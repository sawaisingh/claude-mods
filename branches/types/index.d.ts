export type Turn = { role: 'user' | 'assistant'; text: string }

export type Tokens = { input: number; output: number; cacheRead: number; cacheWrite: number }

export type Branch = {
  id: string
  /** The on-screen row the Branch button sat on. */
  rowId: string
  /** The history ID the model call stops at. */
  anchorId: string
  anchorRole: 'user' | 'assistant'
  /** The whole message branched from, as Markdown. */
  anchorText: string
  turns: Turn[]
  tokens: Tokens
  createdAt: number
}

export type View = {
  openId: string | null
  isBusy: boolean
  isSummarizing: boolean
  /** The reply whose branches the list shows; null for every branch. */
  rowFilter: string | null
  streaming: string
  error: string | null
}

declare module 'claude-code' {
  interface PluginState {
    branches: { list: Shaped<Branch[]>; view: Shaped<View>; active: string | null }
  }
}
