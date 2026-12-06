# Typing Buddy

A native macOS desktop companion built around the original pixel-art penguin.

## Native macOS app

The native application lives in `Sources/TypingBuddy` and uses Swift, SwiftUI and AppKit. The original penguin artwork is embedded unchanged. Requires macOS 13 or later and Xcode Command Line Tools.

```bash
swift build
swift run
```

### Included in the current native build

- Transparent, floating, draggable penguin window that stays available across Spaces and full-screen apps.
- Menu bar controls to open the dashboard, show/hide the penguin, pause monitoring and quit.
- Persistent lifetime statistics: key presses, letter frequency, spaces, backspaces, estimated words, active time, sessions, current/average/peak WPM and daily history.
- Local-only aggregate statistics. Typed text and key sequences are never stored.
- Optional global keyboard activity monitoring. The app requests macOS Input Monitoring permission and explains where to enable it. Monitoring can be paused.
- Penguin moods, sleep behaviour, context-menu interactions, WPM visibility and size/opacity controls.
- Behaviour profiles: Normal, Focus, Sleep, Hidden and Play.
- Daily word goal, milestone achievements, coins and an in-app accessory shop.
- Settings saved locally, launch-at-login toggle, JSON backup export/import and statistics reset.
- Multi-Space window behaviour and saved floating-window position.

### Data and privacy

Statistics and settings are stored in:

`~/Library/Application Support/TypingBuddy/`

The monitor uses global key-down events to count categories and timing. It does not read or retain typed strings. Key categories depend on the macOS keyboard event codes, so the letter breakdown is based on the common US keyboard mapping. macOS Input Monitoring permission is required. The app does not send typing data to a server.

Lifetime records begin when monitoring is enabled. The app cannot reconstruct activity from before that point.

## Browser artwork preview

The root `index.html` remains an independent browser preview for iterating on character artwork and animation. It is not the native app and its local browser statistics are separate from the native app's database.

Run it with:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Current implementation boundaries

The native monitor and dashboard are now connected, but the native app still needs a macOS build-and-runtime pass on a real Mac with Input Monitoring permission. The browser preview contains the detailed supplied eye-frame and animated WebP work; those specific assets have not yet been wired into the native Swift window. Cursor-following eye animation, richer room/environment progression, hourly activity breakdowns, streak/calendar visualisation, and advanced animation controls remain follow-on work rather than being represented as complete.


## Native desktop companion TODO

- [ ] Detect visible macOS windows, track their screen bounds, and let the penguin jump onto and land on window edges. This must be implemented in the native AppKit companion using macOS window information/accessibility APIs. The browser preview cannot inspect other applications' windows.
