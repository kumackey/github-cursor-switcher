# GitHub Terminal Switcher Design

## Overview

Replace "Cursor" button with "Terminal" button on GitHub PR "Files changed" tab.
Clicking opens Ghostty terminal at the repository root (with special handling for quipper/monorepo).

## Changes

### Native Host (Go): `cursor-opener.go` → `terminal-opener.go`

- Replace `open -a Cursor` with `open -a Ghostty`
- Add `owner` and `repo` fields to Message struct
- Add monorepo logic: if `owner == "quipper"` and `repo == "monorepo"`, open at first directory of filePath
- Rename log file to `terminal-opener.log`
- Open path is always a directory (repo root or monorepo subdirectory), not a file

### Types (`types.ts`)

- `OpenInCursorMessage` → `OpenInTerminalMessage`
- `action: 'openInCursor'` → `action: 'openInTerminal'`
- Add `owner` and `repo` fields

### Content Script (`content.ts`)

- Button text: `📝 Cursor` → `💻 Terminal`
- Function names: `createCursorButton` → `createTerminalButton`, etc.
- CSS class: `cursor-opener-btn` → `terminal-opener-btn`
- Send `owner` and `repo` in message

### Background Script (`background.ts`)

- Native host name: `com.github.cursor.opener` → `com.github.terminal.opener`
- Function name: `handleOpenInCursor` → `handleOpenInTerminal`

### Manifest (`manifest.json`)

- name: `GitHub Terminal Switcher`
- description: update to terminal

### Package (`package.json`)

- name: `github-terminal-switcher`
- Build script: `terminal-opener.go` → `terminal-opener`

## Monorepo Logic (Go)

```
if owner == "quipper" && repo == "monorepo" && filePath != "" {
    firstDir = first path component of filePath
    openPath = repoRoot + "/" + firstDir
} else {
    openPath = repoRoot
}
```

## Post-deploy

User must create new NativeMessagingHosts JSON:
`~/Library/Application Support/Google/Chrome/NativeMessagingHosts/com.github.terminal.opener.json`
