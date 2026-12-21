# branches

Start a side conversation from any of Claude's replies, in a panel beside the chat. Ask "what if…?" or dig into a detail without derailing the main conversation, then bring back a short summary when you're done.

![A branch open in the panel beside the main chat](docs/branch-conversation.png)

The reply the panel's branch comes from has its count in orange in the main chat (**⎇ 3** above).

## What it does

- **⎇ under each reply.** Every reply from Claude gets a small ⎇. Click it to start a branch from that point.
- **A panel beside the chat.** The branch opens in a side panel. It sees the conversation up to that reply; the main chat never sees the branch.
- **A count that stays visible.** Once a reply has branches, its ⎇ becomes a small pill with the count, such as **⎇ 2**. Click it to list that reply's branches, open one, or start another with **⎇ New branch**.
- **Send a summary back.** **Send summary to main chat** writes a few sentences about what you asked in the branch and what came out of it, and puts them in your message box as a draft. Nothing is sent until you send it.
- **Saved.** Branches are kept per chat and are still there after a restart.
- **All branches at once.** `/branches` opens the panel with every branch in the chat.

### Under each reply

⎇ starts a branch. Once a reply has branches, it shows the count instead, like **⎇ 2**.

![Under each reply: ⎇ to start a branch, or ⎇ 2 once a reply has branches](docs/branch-pill.png)

### All branches

Clicking a count lists that reply's branches, with **⎇ New branch** to start another. **All branches**, or `/branches`, lists every branch in the chat, newest first.

![Every branch in the chat listed in the panel](docs/all-branches.png)

### A new branch

A new branch opens empty, showing the reply it starts from. While the panel shows a reply's branches, that reply's **⎇ 2** turns orange in the chat. Closing the panel turns it back; hiding the app's side panel doesn't, since the app doesn't tell mods about that.

![A new branch waiting for its first question](docs/new-branch.png)

## Install

In the Claude desktop app: click **+** next to the prompt box, then **Plugins**, then **Add marketplace** with `sawaisingh/claude-mods`, then **Add plugin** and pick **branches**.

At the prompt of a Claude Code terminal session:

```
/plugin install branches --marketplace sawaisingh/claude-mods
```

From a shell:

```bash
claude plugin install branches --marketplace sawaisingh/claude-mods
```

The mod loads in each chat started after it's installed.

## Usage and cost

- Branch replies go through your own Claude Code session: the same sign-in, the same model, and they count toward the session's usage.
- A branch reuses the main chat's prompt cache where it can, so branching from a recent reply is cheap. The panel shows how many tokens a branch used and how many came from the cache. Branching from an older reply may not hit the cache and costs more.
- The summary for **Send summary to main chat** is written by a small, fast model from the branch alone.

## Good to know

- **Text only.** A branch answers in text. It doesn't run tools, edit files or run commands.
- **Replies in parts.** When Claude uses tools partway through a reply, the reply is drawn in several parts, and each part gets its own ⎇.
- **Per chat.** Each chat has its own branches. A new chat starts with none.
- **The app's look.** The panel's text box and buttons are drawn by the Claude app, so they follow its style.

## Development

```
branches/
├── .claude-plugin/plugin.json   the manifest
├── hooks/hooks.json             points at the module
├── hooks/register.tsx           the mod
├── types/index.d.ts             the state it keeps
├── docs/                       screenshots
└── tests/branches.test.tsx      its tests
```

Check and test it from this folder:

```bash
claude plugin validate .
claude plugin test .
```

To try a change without installing, start Claude Code with the folder:

```bash
claude --plugin-dir ./branches
```
