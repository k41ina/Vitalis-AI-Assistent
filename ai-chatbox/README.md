# Vitalis AI-chatbox (with voice)

A chat window for Vitalis residents. The assistant **speaks every answer out loud** (Dutch voice) and explains
everyday tasks **step by step**, with a short video per step:

- **Steunkousen aantrekken** (putting on compression socks) – 6 steps
- **De medicijndispenser** (the medicine dispenser) – 4 steps

This is the voice-over part of the Vitalis memory-wall prototype, taken out on its own as a chatbox.

## How it works

1. Tap **"Tik hier om te beginnen"**. The assistant explains out loud how it works
   (browsers only allow sound after a tap).
2. Ask a question by tapping the red **🎤 microphone** and speaking, by typing, or by tapping a topic.
3. The assistant shows step 1 with a video and reads it aloud, then asks *"Is het gelukt?"*.
4. Say **"ja"** or tap **Gelukt** for the next step. Say **"nog een keer"** or tap **Nog een keer** to hear it again.
5. **❓ Hoe werkt het?** replays the spoken explanation at any time. **🔊 Stem aan/uit** mutes the voice.

Voice input and output use the browser's own speech features (Web Speech API). Use **Chrome or Edge**;
the Dutch voices there are the best. Without speech recognition the buttons still work.

## ⚠️ No API key yet – AI chat only works when connected to Claude

We **don't have an API key yet**. That means:

- The **prepared answers** (compression socks, medicine dispenser) work now, also without internet.
- **Free questions** ("Hoe laat is het eten?", anything else) need Claude. That can **only be tested once the
  chatbox is connected to Claude** with an API key. Until then the chatbox says it doesn't know and points to a carer.
- The page shows a yellow notice and the status **"Claude: niet verbonden"** as long as there is no key.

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

The status then shows **"Claude: verbonden"** and free questions go to Claude (model `claude-opus-5-5`,
short simple Dutch answers, no medical advice – see the system prompt in `server.js`).
**Never commit the key to git.**

## Files

| File | What it does |
|---|---|
| `index.html` | The chat page |
| `chatbox.js` | Voice (speak + listen), chat, step-by-step guide with "ja"/"nog een keer" confirmation |
| `content.js` | All texts and steps – change texts here |
| `chatbox.css` | Styling (big buttons and text for older users) |
| `server.js` | Serves the page; connects to Claude when an API key is set |
| `images/steps/`, `videos/` | Picture and AI video for every step |
