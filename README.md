# Vitalis AI Assistant

A concept for Vitalis residential care, made especially for the elderly residents. It has two parts:

- **AI assistant:** helps residents with everyday tasks by giving simple visual instructions, and acts as a social companion. *(In progress, not in this branch yet.)*
- **NFC memory system** (this branch): family members share photos and videos from home through the Vitalis website, and residents see them on screens in the home by scanning their bracelet.

## How the memory system works

```
 Family member                         Firebase                         Retirement home
┌──────────────────┐   upload    ┌──────────────────┐   live data   ┌──────────────────────────┐
│ Website          │ ──────────▶ │ Firestore        │ ────────────▶ │ Memory screen            │
│ resident number  │             │ (memories+notes) │               │ waits for a bracelet,    │
│ + photo / video  │             │ Cloud Storage    │               │ shows photos and videos  │
│ + note           │             │ (photos)         │               │ full screen; tap = note  │
└──────────────────┘             └──────────────────┘               └────────────▲─────────────┘
                                                                                 │ USB
                                                                    ┌────────────┴─────────────┐
                                                                    │ Arduino Uno + RC522      │
                                                                    │ reads the 8-digit number │
                                                                    │ from the resident's tag  │
                                                                    └──────────────────────────┘
```

1. A family member opens the website, enters the resident's **8-digit resident number**, and uploads a photo or a video link with an optional note.
2. The memory is saved in Firebase under that resident number.
3. In the home, the resident holds their bracelet (an NFC tag holding their number) to the reader next to a screen.
4. The screen shows that resident's memories full screen. Tapping the screen shows the note from the family.

## Repository structure

```
README.md                  this file
nfc-system/
  index.html, app.js, styles.css       family upload website
  screen.html, screen.js, screen.css   memory screen for the home
  db.js                                database code shared by both pages
  firebase-config.js                   Firebase project config (public by design)
  firestore.rules, storage.rules       database security rules
  firebase.json                        Firebase CLI config (rules + hosting)
  arduino/nfc-reader/                  Arduino sketch for the RC522 bracelet reader
  serve.py                             local test server
  README.md                            full setup and technical details
```

## Quick start

Requires Python 3 and Google Chrome.

```bash
cd nfc-system
python3 serve.py
```

- Family website: http://localhost:5174
- Memory screen: http://localhost:5174/screen.html (try it without hardware: type `99999999` and press Enter)

To use a real bracelet reader, wire up the Arduino and upload the sketch as described in [nfc-system/README.md](nfc-system/README.md#bracelet-reader-arduino--rc522).

## Built with

- Plain HTML, CSS and JavaScript, no build step
- [Firebase](https://firebase.google.com): Firestore database and Cloud Storage
- Arduino Uno with an RC522 NFC reader, connected to Chrome through Web Serial

## Status

This is a concept prototype for a school project. It has no login yet, so it shouldn't be used with real residents' photos. See *Known limits* in [nfc-system/README.md](nfc-system/README.md#known-limits-fine-for-a-concept-not-for-real-residents).
