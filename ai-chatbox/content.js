// Alle teksten van de chatbox. Aanpassen kan hier, zonder de rest van de code te raken.
// VOORBEELDTEKSTEN — moeten nog door Vitalis-zorgmedewerkers worden gecontroleerd.
window.CONTENT = {
  // Wat de assistent zegt als hij uitlegt hoe hij werkt (knop "Hoe werkt het?" en bij de start).
  howItWorks:
    "Hallo! Ik ben de Vitalis assistent. Ik leg u uit hoe ik werk. " +
    "U kunt mij een vraag stellen. Tik op de rode knop met de microfoon en zeg uw vraag hardop. " +
    "U kunt ook typen, of op een onderwerp tikken. " +
    "Ik leg het dan stap voor stap uit, met een filmpje erbij. " +
    "Na elke stap vraag ik of het gelukt is. Zeg dan ja, of tik op gelukt. Dan gaan we verder. " +
    "Wilt u een stap nog een keer horen? Zeg dan: nog een keer. " +
    "Weet ik het antwoord niet? Vraag het dan gerust aan een verzorgende.",

  // Uitleg dat de AI nog niet verbonden is (wordt getoond én uitgesproken als er geen API-sleutel is).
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
        { img: "images/steps/kousen-1.png", video: "videos/kousen-1.mp4", text: "Trek uw steunkousen 's ochtends aan. Dan zijn uw benen nog niet dik." },
        { img: "images/steps/kousen-2.png", video: "videos/kousen-2.mp4", text: "Doe als het kan rubberen handschoenen aan. Dan heeft u meer grip op de kous." },
        { img: "images/steps/kousen-3.png", video: "videos/kousen-3.mp4", text: "Steek uw hand in de kous en pak de hiel vast. Draai de kous binnenstebuiten, tot aan de hiel." },
        { img: "images/steps/kousen-4.png", video: "videos/kousen-4.mp4", text: "Schuif uw voet erin, tot de hiel van de kous precies op uw hiel zit." },
        { img: "images/steps/kousen-5.png", video: "videos/kousen-5.mp4", text: "Trek de kous rustig omhoog, stukje voor stukje. Strijk plooien glad met uw handen." },
        { img: "images/steps/kousen-6.png", video: "videos/kousen-6.mp4", text: "De bovenkant zit ongeveer twee vingers onder uw knieholte. Doet het pijn of knelt het? Vraag een verzorgende." }
      ]},
    { id: "dispenser", label: "De medicijndispenser", icon: "💊",
      intro: "Zo werkt uw medicijndispenser. Ik leg het u stap voor stap uit.",
      done: "Goed gedaan! U heeft uw medicijnen genomen. Fijne dag verder.",
      lastQuestion: "Is het gelukt? Zeg ja, of tik op gelukt.",
      keywords: ["medicijn", "medicijnen", "pil", "pillen", "dispenser", "tablet", "tabletten", "medicatie", "apparaat", "piept"],
      steps: [
        { img: "images/steps/dispenser-1.png", video: "videos/dispenser-1.mp4", text: "Als het tijd is voor uw medicijnen, piept de dispenser en gaat er een lampje branden." },
        { img: "images/steps/dispenser-2.png", video: "videos/dispenser-2.mp4", text: "Druk op de grote knop. De dispenser geeft dan het zakje of bakje met uw medicijnen." },
        { img: "images/steps/dispenser-3.png", video: "videos/dispenser-3.mp4", text: "Haal de medicijnen eruit en neem ze in met een glas water." },
        { img: "images/steps/dispenser-4.png", video: "videos/dispenser-4.mp4", text: "Klaar! Het piepen stopt. Vergeet u het? Dan krijgt een verzorgende vanzelf een seintje." }
      ]}
  ]
};
