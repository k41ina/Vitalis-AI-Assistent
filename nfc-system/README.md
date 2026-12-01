# Vitalis Memories

Family members share photos and video links (with a note) for a resident, identified by an
8-digit resident number. Screens in the home, connected to NFC readers, show those memories
full screen when a resident's bracelet is scanned; tapping shows the note.

Plain HTML/CSS/JS with no build step. Firebase (Firestore + Cloud Storage) is loaded from the CDN.

| File | What it is |
| --- | --- |
| `index.html`, `app.js`, `styles.css` | Family upload website |
| `db.js` | All database code; the screens will reuse `watchMemories()` |
| `firebase-config.js` | Your Firebase project keys |
| `firestore.rules`, `storage.rules` | Security rules (validation, 8-digit numbers, images ≤ 10 MB) |

## Run locally

Until `firebase-config.js` is filled in, the site runs in **demo mode** and saves to the browser's
localStorage, so you can try it right away:

```bash
python3 -m http.server 5174
```

Then open http://localhost:5174.

## Connect Firebase

1. Create a project at https://console.firebase.google.com.
2. **Build → Firestore Database → Create database** (production mode, region `eur3` / Europe).
3. **Build → Storage → Get started.** Storage needs the **Blaze (pay-as-you-go)** plan. It has a
   free allowance (5 GB stored, 1 GB/day downloaded) that a prototype won't exceed, but you have to
   add a card. Set a budget alert at €1 if you want a safety net.
4. **Project settings → General → Add app → Web**, then copy the config into `firebase-config.js`.
5. Deploy the security rules (and optionally host the site):

   ```bash
   npm install -g firebase-tools
   firebase login
   firebase use --add            # pick your project
   firebase deploy --only firestore:rules,storage
   firebase deploy --only hosting  # optional: puts the site online at <project>.web.app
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
