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

## Run locally

```bash
python3 -m http.server 5174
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
| **USB NFC reader** (any screen/PC) | Use a reader in *keyboard mode* (also called "keyboard wedge"), set to output the tag's **text/NDEF content**, not its serial number. It types the number and presses Enter. |
| **Android tablet** | Chrome's built-in Web NFC. Tap the screen once after it starts to turn the scanner on (Chrome requires that). |
| **Testing** | Open `screen.html?resident=12345678`, or type 8 digits and press Enter. |

**Writing the bracelets:** with the free *NFC Tools* app on a phone, choose *Write → Add a record →
Text* and enter the 8-digit resident number. A URL that contains the number also works.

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
