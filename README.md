# Typing Buddy

An editable browser-based design preview for the Typing Buddy desktop companion. This is **not the macOS app**. It lets us iterate on the penguin's appearance and interactions before building the native version.

## Add your penguin

Copy your original PNG into:

`assets/penguin.png`

Keep the original image dimensions and transparency. The preview uses pixelated image rendering so the artwork stays crisp when scaled. The repository does not replace or modify your source artwork.

## Run locally

From the project directory:

```bash
python3 -m http.server 8000
```

Open http://localhost:8000.

No build step or npm dependencies are required.

## Current prototype

- Floating penguin and WPM composition
- Adjustable character scale and WPM
- Toggleable WPM display and idle animation
- Drag-to-position preview
- Simple click, wave, happy and sleep reactions
- Typing test area to experiment with WPM presentation

The typing test only measures text entered into its own box. It does not monitor typing in other applications. System-wide typing measurement belongs in the later native macOS app and will require the appropriate macOS permission.

## Structure

- `index.html` — preview layout
- `styles.css` — visual styling and animation
- `script.js` — preview interactions
- `assets/penguin.png` — your original penguin artwork (add this file)

## Direction

Keep the companion quiet by default. The character should be expressive when interacted with, not constantly animated or demanding attention.