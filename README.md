# claude-mods

Mods for [Claude Code](https://claude.com/claude-code) and the Claude desktop app: small add-ons that change how Claude looks or behaves. Each folder in this repository is one mod, and the repository is a Claude Code plugin marketplace, so every mod installs with one line.

![The branches mod: a side conversation in a panel beside the main chat](branches/docs/branch-conversation.png)

## Mods

| Mod | What it does |
| --- | --- |
| [branches](branches/) | Start a side conversation from any of Claude's replies, in a panel beside the chat, without touching the main chat. |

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
