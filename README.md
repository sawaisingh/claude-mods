# claude-mods

Mods for [Claude Code](https://claude.com/claude-code) and the Claude desktop app: small add-ons that change how Claude looks or behaves. Each folder in this repository is one mod, and the repository is a Claude Code plugin marketplace, so every mod installs with one line.

## Mods

| Mod | What it does |
| --- | --- |
| [branches](branches/) | Start a side conversation from any of Claude's replies, in a panel beside the chat, without touching the main chat. |

### branches

A side conversation in the panel beside the main chat. The reply it branches from has its count in orange:

![A branch open in the panel beside the main chat](branches/docs/branch-conversation.png)

Under each reply, ⎇ starts a branch; once a reply has branches it shows the count, like **⎇ 2**:

![Under each reply: ⎇ to start a branch, or ⎇ 2 once a reply has branches](branches/docs/branch-pill.png)

Clicking the count lists that reply's branches, newest first, with **⎇ New branch** to start another:

![A reply's branches listed in the panel, with New branch](branches/docs/reply-branches.png)

A new branch, ready for its first question:

![A new branch waiting for its first question](branches/docs/new-branch.png)

More in the [branches README](branches/).

## Install a mod

In the Claude desktop app: click **+** next to the prompt box, then **Plugins**, then **Add marketplace** with `sawaisingh/claude-mods`, then **Add plugin** and pick the mod.

At the prompt of a Claude Code terminal session:

```
/plugin install <mod> --marketplace sawaisingh/claude-mods
```

From a shell:

```bash
claude plugin install <mod> --marketplace sawaisingh/claude-mods
```

A mod loads in each chat started after it's installed.

## Update or remove

```bash
claude plugin marketplace update claude-mods
claude plugin update <mod>@claude-mods
```

```bash
claude plugin uninstall <mod>@claude-mods
```
