# CueDeck changelog

Releases are tracked with the semantic version in `package.json`. Each published release gets a new entry here.

## 1.3.0 — 2026-12-18

- Fixed important chat messages collapsing in the chat feed and grouped consecutive messages by author.
- Improved screen wake lock retries and iPad Home Screen web app metadata.
- Added a restorable Admin event archive.
- Added Firestore controlled Admin and Host roles, with timeline controls restricted to Admins and Hosts.
- Improved layout recalculation after tablet orientation changes and restyled the member list.

## 1.2.0 — 2026-12-18

- Rebranded the application from Queue to CueDeck across the interface and project documentation.
- Renamed the local Windows launcher and application icon assets.

## 1.1.0 — 2026-11-09

- Added a Firestore-controlled Admin role for the configured owner UID.
- Restricted event creation and deletion to Admin; event deletion includes its items, notes, and chat.
- Added an Admin section in Settings with an app-wide sign-out command.
- Added the app version to Settings.
- Removed member chat-color controls.
- Made the timeline start at zero and hid stage-change segments from the current-performance panel.
- Updated member last-seen wording and date formatting.
