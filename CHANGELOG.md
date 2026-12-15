# Queue changelog

Releases are tracked with the semantic version in `package.json`. Each published release gets a new entry here.

## 1.1.0 — 2026-11-09

- Added a Firestore-controlled Admin role for the configured owner UID.
- Restricted event creation and deletion to Admin; event deletion includes its items, notes, and chat.
- Added an Admin section in Settings with a Queue-wide sign-out command.
- Added the app version to Settings.
- Removed member chat-color controls.
- Made the timeline start at zero and hid stage-change segments from the current-performance panel.
- Updated member last-seen wording and date formatting.
