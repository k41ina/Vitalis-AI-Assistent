# Vitalis AI-chatbox (talking, Dutch + English)

A talking chatbox for Vitalis residents. The assistant **speaks every instruction out loud** and explains
everyday tasks **step by step**, and you control it with **voice commands**:

- **Steunkousen aantrekken / Putting on compression socks** – 6 steps
- **De medicijndispenser / The medicine dispenser** – 4 steps

This is the voice-over part of the Vitalis memory-wall prototype, taken out on its own as a chatbox.
Switch between **Nederlands** and **English** with the button at the top: the voice, the voice commands
and all texts change with it.

## How it works

1. Tap **"Tik hier om te beginnen" / "Tap here to start"**. The assistant explains out loud how it works
   (browsers only allow sound after a tap).
2. Ask a question by tapping the red **🎤 microphone** and speaking, by typing, or by tapping a topic.
3. The assistant shows step 1 and reads it aloud, then asks *"Is het gelukt?" / "Did it work?"*.
4. Voice commands after each step:

   | Dutch | English | What happens |
   |---|---|---|
   | "ja", "gelukt", "klaar", "verder" | "yes", "done", "next", "okay" | next step |
   | "nog een keer", "herhaal", "nee" | "again", "repeat", "no" | hear the step again |

   The **Gelukt / Done** and **Nog een keer / Again** buttons do the same.
5. **❓ Hoe werkt het? / How does it work?** replays the spoken explanation. **🔊 Stem / Voice** mutes it.

Voice input and output use the browser's own speech features (Web Speech API). Use **Chrome or Edge**;
their Dutch and English voices are the best. Without speech recognition the buttons still work.

## ⚠️ No API key yet – AI chat only works when connected to Claude

We **don't have an API key yet**. That means:

- The **prepared, spoken instructions** (compression socks, medicine dispenser) work now.
- **Free questions** (anything else) need Claude. That can **only be tested once the chatbox is connected to
  Claude** with an API key. Until then the chatbox says it doesn't know and points to a carer.
- The page shows a yellow notice and the status **"Claude: niet verbonden" / "Claude: not connected"**.

All texts are **example texts** and still have to be checked by Vitalis care staff.

## Run it

Needs [Node.js](https://nodejs.org) 18 or newer.

```bash
cd ai-chatbox
npm install
npm start
```

Open http://localhost:3000.

### Connecting Claude (once we have a key)

The key stays on the server (`server.js`), never in the browser code. Set it as an environment variable
before `npm start`:

```powershell
$env:ANTHROPIC_API_KEY = "<your key>"
npm start
```

The status then shows **"Claude: verbonden" / "Claude: connected"** and free questions go to Claude
(model `claude-opus-5-5`), which answers in the chosen language with short, simple sentences and no
medical advice – see the instructions at the top of `server.js`. **Never commit the key to git.**

## Files

| File | What it does |
|---|---|
| `index.html` | The chat page |
| `chatbox.js` | Speaking (text-to-speech), voice commands (speech recognition), chat, step-by-step guide, language switch |
| `content.js` | All texts and steps in Dutch and English – change texts here |
| `chatbox.css` | Styling (big buttons and text for older users) |
| `server.js` | Serves the page; connects to Claude when an API key is set |
