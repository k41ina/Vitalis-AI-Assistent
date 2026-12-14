// All texts of the chatbox, in Dutch (nl) and English (en). Change texts here without touching the rest of the code.
// EXAMPLE TEXTS — still to be checked by Vitalis care staff.
window.CONTENT = {
  nl: {
    speechLang: "nl-NL",
    ui: {
      sub: "Uw assistent", start: "Tik hier om te beginnen", how: "❓ Hoe werkt het?", voiceOn: "🔊 Stem aan", voiceOff: "🔇 Stem uit",
      connected: "Claude: verbonden", notConnected: "Claude: niet verbonden",
      notice: "<strong>Nog geen API-sleutel.</strong> Het AI-gesprek kunnen we alleen testen als de chatbox met Claude is verbonden. Tot die tijd geeft de assistent alleen de voorbereide antwoorden (steunkousen en medicijndispenser).",
      placeholder: "Typ hier uw vraag…", send: "Stuur", listening: "Ik luister…", again: "Nog een keer", ok: "Gelukt ›", okLast: "Gelukt, klaar",
      note: "Voorbeeldtekst — wordt nog gecontroleerd door Vitalis.", thinking: "Even denken…", repeat: "Nog een keer voorlezen", mic: "Spreek uw vraag in",
      step: "Stap", stepQuestion: "Is het gelukt? Zeg ja, of tik op gelukt. Dan gaan we verder.",
      noMic: "Spreken werkt niet in deze browser. Typ uw vraag, of tik op een onderwerp.",
      heardNothing: "Ik heb niets gehoord. Tik nog een keer op de microfoon.",
      notConnectedYet: "Het AI-gesprek werkt pas als de chatbox met Claude is verbonden."
    },
    // Voice commands after each step
    yes: /\b(ja|jawel|gelukt|klaar|volgende|verder|oke|okay|ok|goed|zit goed)\b/,
    repeat: /\b(nee|nog een keer|nog eens|herhaal|opnieuw|wat|pardon|niet gelukt)\b/,
    howQuestion: /hoe werkt (het|dit|jij|u)/i,

    // What the assistant says when it explains how it works ("Hoe werkt het?" button and at the start).
    howItWorks:
      "Hallo! Ik ben de Vitalis assistent. Ik leg u uit hoe ik werk. " +
      "U kunt mij een vraag stellen. Tik op de rode knop met de microfoon en zeg uw vraag hardop. " +
      "U kunt ook typen, of op een onderwerp tikken. " +
      "Ik leg het dan stap voor stap uit, en ik lees elke stap voor. " +
      "Na elke stap vraag ik of het gelukt is. Zeg dan ja, of tik op gelukt. Dan gaan we verder. " +
      "Wilt u een stap nog een keer horen? Zeg dan: nog een keer. " +
      "Weet ik het antwoord niet? Vraag het dan gerust aan een verzorgende.",
    noApiKey:
      "Let op: wij hebben nog geen API-sleutel. Daarom werkt het slimme AI-gesprek nog niet. " +
      "Dat kunnen we alleen testen als de chatbox met Claude is verbonden. " +
      "Nu geef ik alleen de voorbereide antwoorden over steunkousen en de medicijndispenser.",
    unknown: "Daar weet ik het antwoord nog niet op. Vraag het gerust aan een verzorgende.",

    topics: [
      { id: "kousen", label: "Steunkousen aantrekken", icon: "🧦",
        intro: "Zo trekt u uw steunkousen aan. Ik leg het u stap voor stap uit.",
        done: "Goed gedaan! Uw steunkousen zitten goed. Fijne dag verder.",
        lastQuestion: "Zit de kous goed? Zeg ja, of tik op gelukt.",
        keywords: ["kous", "kousen", "steunkous", "steunkousen", "compressie", "sok", "sokken", "been", "benen", "aantrekken"],
        steps: [
          "Trek uw steunkousen 's ochtends aan. Dan zijn uw benen nog niet dik.",
          "Doe als het kan rubberen handschoenen aan. Dan heeft u meer grip op de kous.",
          "Steek uw hand in de kous en pak de hiel vast. Draai de kous binnenstebuiten, tot aan de hiel.",
          "Schuif uw voet erin, tot de hiel van de kous precies op uw hiel zit.",
          "Trek de kous rustig omhoog, stukje voor stukje. Strijk plooien glad met uw handen.",
          "De bovenkant zit ongeveer twee vingers onder uw knieholte. Doet het pijn of knelt het? Vraag een verzorgende."
        ]},
      { id: "dispenser", label: "De medicijndispenser", icon: "💊",
        intro: "Zo werkt uw medicijndispenser. Ik leg het u stap voor stap uit.",
        done: "Goed gedaan! U heeft uw medicijnen genomen. Fijne dag verder.",
        lastQuestion: "Is het gelukt? Zeg ja, of tik op gelukt.",
        keywords: ["medicijn", "medicijnen", "pil", "pillen", "dispenser", "tablet", "tabletten", "medicatie", "apparaat", "piept"],
        steps: [
          "Als het tijd is voor uw medicijnen, piept de dispenser en gaat er een lampje branden.",
          "Druk op de grote knop. De dispenser geeft dan het zakje of bakje met uw medicijnen.",
          "Haal de medicijnen eruit en neem ze in met een glas water.",
          "Klaar! Het piepen stopt. Vergeet u het? Dan krijgt een verzorgende vanzelf een seintje."
        ]}
    ]
  },

  en: {
    speechLang: "en-GB",
    ui: {
      sub: "Your assistant", start: "Tap here to start", how: "❓ How does it work?", voiceOn: "🔊 Voice on", voiceOff: "🔇 Voice off",
      connected: "Claude: connected", notConnected: "Claude: not connected",
      notice: "<strong>No API key yet.</strong> We can only test the AI conversation once the chatbox is connected to Claude. Until then the assistant only gives the prepared answers (compression socks and medicine dispenser).",
      placeholder: "Type your question here…", send: "Send", listening: "I'm listening…", again: "Again", ok: "Done ›", okLast: "Done, finished",
      note: "Example text — still to be checked by Vitalis.", thinking: "Let me think…", repeat: "Read aloud again", mic: "Say your question",
      step: "Step", stepQuestion: "Did it work? Say yes, or tap done. Then we go on.",
      noMic: "Speaking does not work in this browser. Type your question, or tap a topic.",
      heardNothing: "I didn't hear anything. Tap the microphone again.",
      notConnectedYet: "The AI conversation only works once the chatbox is connected to Claude."
    },
    yes: /\b(yes|yeah|yep|done|ready|next|okay|ok|good|go on|it worked)\b/,
    repeat: /\b(no|again|repeat|one more time|once more|what|sorry|pardon|didn't work)\b/,
    howQuestion: /how (does|do) (it|this|you) work/i,

    howItWorks:
      "Hello! I am the Vitalis assistant. Let me explain how I work. " +
      "You can ask me a question. Tap the red button with the microphone and say your question out loud. " +
      "You can also type, or tap a topic. " +
      "I will then explain it step by step, and I read every step out loud. " +
      "After each step I ask if it worked. Then say yes, or tap done. Then we go on. " +
      "Do you want to hear a step again? Then say: again. " +
      "If I don't know the answer, please ask a carer.",
    noApiKey:
      "Please note: we do not have an API key yet. That is why the smart AI conversation does not work yet. " +
      "We can only test it once the chatbox is connected to Claude. " +
      "For now I only give the prepared answers about compression socks and the medicine dispenser.",
    unknown: "I don't know the answer to that yet. Please ask a carer.",

    topics: [
      { id: "kousen", label: "Putting on compression socks", icon: "🧦",
        intro: "This is how you put on your compression socks. I will explain it step by step.",
        done: "Well done! Your compression socks are on properly. Have a nice day.",
        lastQuestion: "Does the sock fit well? Say yes, or tap done.",
        keywords: ["sock", "socks", "stocking", "stockings", "compression", "leg", "legs", "put on"],
        steps: [
          "Put on your compression socks in the morning. Then your legs are not swollen yet.",
          "If you can, put on rubber gloves. That gives you more grip on the sock.",
          "Put your hand into the sock and hold the heel. Turn the sock inside out, down to the heel.",
          "Slide your foot in, until the heel of the sock sits exactly on your heel.",
          "Pull the sock up slowly, bit by bit. Smooth out any folds with your hands.",
          "The top sits about two fingers below the back of your knee. Does it hurt or pinch? Ask a carer."
        ]},
      { id: "dispenser", label: "The medicine dispenser", icon: "💊",
        intro: "This is how your medicine dispenser works. I will explain it step by step.",
        done: "Well done! You have taken your medicine. Have a nice day.",
        lastQuestion: "Did it work? Say yes, or tap done.",
        keywords: ["medicine", "medicines", "medication", "pill", "pills", "dispenser", "tablet", "tablets", "device", "beep", "beeping"],
        steps: [
          "When it is time for your medicine, the dispenser beeps and a light turns on.",
          "Press the big button. The dispenser then gives you the bag or tray with your medicine.",
          "Take the medicine out and take it with a glass of water.",
          "Done! The beeping stops. If you forget, a carer automatically gets a message."
        ]}
    ]
  }
};
