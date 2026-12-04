# Typing Buddy

A native macOS desktop companion built around the original pixel-art penguin.

## Native app

The native application lives in `Sources/TypingBuddy` and uses Swift, SwiftUI and AppKit. The original penguin artwork is embedded unchanged in the app source so the Swift package can build without altering the source PNG.

### Build and run

Requires macOS 13 or later and Xcode Command Line Tools.

```bash
swift build
swift run
```

The first native milestone provides:
- A transparent floating penguin window.
- Click the penguin to open the typing statistics dashboard.
- Statistics cards, a graph area, session details and privacy messaging.
- The dashboard explicitly shows that keyboard monitoring is not connected yet. It does not invent typing data.

## Development status

- [x] Native AppKit floating companion foundation
- [x] Click-to-open statistics dashboard shell
- [ ] System-wide typing monitor and live WPM
- [ ] Persisted session history and populated graph
- [ ] Companion animation integration
- [ ] Preferences, launch at login and packaging

## Browser artwork preview

The root `index.html` remains an independent browser preview for iterating on character artwork and animation. It is not the native app.

Run it with:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Privacy

The planned keyboard monitor will calculate aggregate timing and character counts locally. It must not record or store typed content. System-wide monitoring will require the appropriate macOS permission and will be optional.
