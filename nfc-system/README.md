# Vitalis Memories

Family members share photos and video links (with a note) for a resident, identified by an
8-digit resident number. Screens in the home, connected to NFC readers, show those memories
full screen when a resident's bracelet is scanned; tapping shows the note.

Plain HTML/CSS/JS with no build step. Firebase (Firestore + Cloud Storage) is loaded from the CDN.

| File | What it is |
| --- | --- |
| `index.html`, `app.js`, `styles.css` | Family upload website |
| `screen.html`, `screen.js`, `screen.css` | Memory screen for the home |
| `db.js` | All database code, shared by both |
| `firebase-config.js` | Firebase project config (public by design) |
| `firestore.rules`, `storage.rules` | Security rules (validation, 8-digit numbers, images ≤ 10 MB) |
| `arduino/nfc-reader/` | Arduino sketch for the RC522 bracelet reader |
| `serve.py` | Local test server (no caching, so edits show on reload) |

## Run locally

```bash
python3 serve.py
```

- Family website: http://localhost:5174
- Memory screen: http://localhost:5174/screen.html

If `firebase-config.js` is set back to `YOUR_...` placeholders, both run in **demo mode** and use
the browser's localStorage instead of Firebase.

## The memory screen

**Idle:** a large clock and "Hold your bracelet near the scanner".

**After a scan:** the resident's photos and videos play full screen, newest first. Photos stay up
for 10 seconds; videos play to the end; then it moves to the next one and loops. New uploads appear
without reloading.

**Tap:** shows the note and the date it was shared, and pauses the slideshow. Tap again to close.

**Back to idle:** after 5 minutes without a tap or scan, or straight away when another bracelet
is scanned (it switches to that resident).

### How a bracelet scan reaches the screen

| Setup | How it works |
| --- | --- |
| **Arduino + RC522** (what this project uses) | See [Bracelet reader](#bracelet-reader-arduino--rc522) below. Connects to Chrome or Edge on a computer through Web Serial. |
| **Ready-made USB NFC reader** | Use a reader in *keyboard mode* (also called "keyboard wedge"), set to output the tag's **text/NDEF content**, not its serial number. It types the number and presses Enter. |
| **Android tablet** | Chrome's built-in Web NFC. Tap the screen once after it starts to turn the scanner on (Chrome requires that). |
| **Testing** | Open `screen.html?resident=12345678`, or type 8 digits and press Enter. |

**Writing the bracelets with a phone** (NTAG213/215/216 stickers only): with the free *NFC Tools*
app, choose *Write → Add a record → Text* and enter the 8-digit resident number. A URL that
contains the number also works. Phones can't write the MIFARE Classic cards and fobs that come with
RC522 kits; use the Arduino for those (see below).

## Bracelet reader (Arduino + RC522)

An Arduino Uno with an RC522 (RFID-RC522 / HW-126) reads the resident number from a tag and sends
it to the memory screen over USB.

### Wiring

The RC522 can't be plugged straight into the Uno's headers; connect it with 7 female-to-male
jumper wires. **Use 3.3V, not 5V or VIN**, or the reader can be damaged.

| RC522 | Uno |
| --- | --- |
| SDA | 10 |
| SCK | 13 |
| MOSI | 11 |
| MISO | 12 |
| IRQ | not connected |
| GND | GND |
| RST | 9 |
| 3.3V | 3.3V |

### Upload the sketch

With the [Arduino IDE](https://www.arduino.cc/en/software): install the **MFRC522** library
(Tools → Manage Libraries), open `arduino/nfc-reader/nfc-reader.ino`, choose *Arduino Uno* and
upload. Or with the command line:

```bash
brew install arduino-cli
arduino-cli core install arduino:avr
arduino-cli lib install MFRC522
arduino-cli compile -b arduino:avr:uno arduino/nfc-reader
arduino-cli upload -b arduino:avr:uno -p /dev/cu.usbmodem1101 arduino/nfc-reader
```

Run `arduino-cli board list` to find your port if it isn't `/dev/cu.usbmodem1101`.

### Connect it to the screen

1. Open `screen.html` in **Google Chrome** or **Edge** on the computer the Arduino is plugged into.
   Safari, Firefox and phones don't support USB serial.
2. Click **Connect scanner** (bottom right of the start screen) and choose the Arduino / Genuino Uno.
3. Chrome remembers it: from then on the page connects by itself whenever it opens or the Arduino
   is plugged back in.

Only one program can use the Arduino at a time, so close the Arduino Serial Monitor first.

### Writing a tag with the Arduino

Works with the white card and blue key fob from RC522 kits (MIFARE Classic, written to block 4)
and with NTAG stickers (written as an NFC Text record, so phones can read them too).

1. Close the screen page so the port is free.
2. Open the Serial Monitor (Arduino IDE, 115200 baud) or run
   `arduino-cli monitor -p /dev/cu.usbmodem1101 --config baudrate=115200`.
3. Send `WRITE:12345678` (the resident number), then hold the tag on the reader until you see
   `WRITTEN:12345678`. Send `CANCEL` to stop waiting.

### Serial messages

The sketch sends one line per event at 115200 baud:

| Line | Meaning |
| --- | --- |
| `READY v=0x92` | Reader found at startup |
| `MISSING:...` | RC522 not responding: check the wiring |
| `RESIDENT:12345678` | A tag with a resident number was scanned |
| `UNKNOWN:04A1B2C3` | A tag without a resident number (its UID) |
| `WAITING:...` / `WRITTEN:...` / `ERROR:...` | Tag writing |

The same tag isn't reported twice within 3 seconds.

### Options and keys

Add to the URL, e.g. `screen.html?photoSeconds=15&idleSeconds=600`:

| Option | Default | |
| --- | --- | --- |
| `photoSeconds` | 10 | How long each photo stays up |
| `idleSeconds` | 300 | Return to the start screen after this long without a tap or scan |
| `resident` | | Show this resident straight away (testing) |

Keys for staff/testing: **← →** step through memories, **Esc** returns to the start screen.

### Running it as a kiosk

Start Chrome full screen, with sound allowed to autoplay:

```bash
google-chrome --kiosk --autoplay-policy=no-user-gesture-required "https://<your-site>/screen.html"
```

(On a Mac: `/Applications/Google\ Chrome.app/Contents/MacOS/Google\ Chrome` with the same flags.)
Without the autoplay flag, videos start muted until someone has touched the screen once.

All resident-facing text is in the `TEXT` object at the top of `screen.js`, for translating to Dutch.

## Connect Firebase

1. Create a project at https://console.firebase.google.com.
2. **Build → Firestore Database → Create database** (production mode, location `europe-west4`).
3. **Build → Storage → Get started.** Needs the **Blaze (pay-as-you-go)** plan. The free allowance
   (5 GB stored) only applies to a *no-cost* US location such as `US-CENTRAL1`; fine for test data.
   Real residents' photos should be stored in an EU location for GDPR.
4. **Project settings → General → Your apps → Web (`</>`)**, then copy the config into
   `firebase-config.js`.
5. Publish the rules: paste `firestore.rules` into **Firestore → Rules** and `storage.rules` into
   **Storage → Rules**, then click **Publish**. Or with the CLI:

   ```bash
   npm install -g firebase-tools
   firebase login
   firebase use --add
   firebase deploy --only firestore:rules,storage
   firebase deploy --only hosting  # optional: puts both pages online at <project>.web.app
   ```

## Data model

```
residents/{residentNumber}/memories/{memoryId}
  type:          "photo" | "video"
  url:           download URL of the photo, or the video link
  storagePath:   photo only
  videoProvider: "youtube" | "vimeo" | "file"   (video only)
  videoId:       youtube/vimeo only
  note:          string ("" if none)
  createdAt:     server timestamp
```

Photos are resized in the browser to max 1920 px JPEG before upload.

## Known limits (fine for a concept, not for real residents)

- **No login.** Anyone who knows or guesses an 8-digit number can add or view that resident's
  memories. For a real rollout, add Firebase Auth for family members and give screens their own
  account, then tighten the rules.
- Nothing can be edited or deleted from the website. Remove items in the Firebase console.
- Each screen works on its own. The side screens from the user flow could be added as screens
  that follow the main one.
