# claude-mods

Mods for Claude Code and the Claude desktop app. Each folder is one mod.

## branches

Branch a side conversation off any of Claude's replies, without touching the main chat.

- A **⎇** under each of Claude's replies starts a branch.
- The branch opens in a panel beside the chat. It sees the conversation up to that reply; the main chat never sees the branch.
- Once a reply has branches, the ⎇ becomes a small pill with the count (**⎇ 2**). Clicking it lists that reply's branches in the panel, with a **New branch** button.
- **Send summary to main chat** writes a short summary of the branch (with a small, fast model) and puts it in your message box as a draft. Nothing is sent until you send it.
- Branches are saved per chat and are still there after a restart.
- `/branches` opens the panel with every branch in the chat.

Branch replies use your own Claude Code session's sign-in and count toward its usage. They reuse the main chat's prompt cache where they can, so branching from a recent reply is cheap. Branches answer in text only: they run no tools.

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install branches --marketplace sawaisingh/claude-mods
```

From a shell:

```bash
claude plugin install branches --marketplace sawaisingh/claude-mods
```

In the desktop app: click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `sawaisingh/claude-mods`, then **Add plugin**.

The mod loads in each chat started after it's installed.
