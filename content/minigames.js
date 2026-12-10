// Content for the Minigames page (app/minigames/page.js). Edit text here, not in the page.
// Numbers match cogs/minigames.py – if you change INVITE_TIMEOUT, COMBO_GUESSES etc. there, update them here too.

export const minigamesIntro = {
  title: "Minigames",
  tagline: "Challenge a friend to a head-to-head duel without leaving Discord.",
  blurb:
    "Three turn-based, two-player games. Pick an opponent, set your secret in a private pop-up, and let the guessing begin. Nobody can peek: secrets stay hidden until the game ends.",
};

export const minigames = [
  {
    id: "higherlower",
    emoji: "🔢",
    name: "Higher or Lower",
    command: "/higherlower opponent:@user",
    summary: "You pick a secret number. Your opponent hunts it down.",
    steps: [
      "Run the command and choose who to challenge.",
      "In the private pop-up, set the lowest number, the highest number and your secret number.",
      "Your opponent accepts, then guesses with the Make a guess button.",
      "After every guess the bot says whether it is HIGHER or LOWER than the secret number.",
    ],
    rules: [
      "Bigger ranges give more guesses (enough for a perfect binary search): 1–100 gives 7, 1–1,000 gives 10, 1–1,000,000 gives 20.",
      "Find the number and the guesser wins. Run out of guesses and you win.",
      "Out-of-range, non-numeric and repeated guesses never cost an attempt.",
    ],
    tip: "Start in the middle of the range and halve it each time.",
  },
  {
    id: "combination",
    emoji: "🔐",
    name: "Guess the Combination",
    command: "/combination opponent:@user",
    summary: "Both players hide a 4-digit code and race to crack the other's.",
    steps: [
      "Run the command and lock in your own secret 4-digit code in the private pop-up.",
      "Your opponent accepts and sets their own code.",
      "A random player goes first, then you take turns guessing each other's code.",
      "Every guess gets colour feedback for each digit.",
    ],
    rules: [
      "Each player gets 7 guesses. Leading zeros (like 0427) and repeated digits are allowed.",
      "First to crack the other's code wins immediately.",
      "If both players use all 7 guesses, it is a draw.",
    ],
    feedback: [
      { icon: "🟩", text: "Right digit, right spot" },
      { icon: "🟨", text: "The digit is in the code, but somewhere else" },
      { icon: "⬛", text: "The digit is not in the code" },
    ],
    tip: "Use your first guesses to learn which digits are in the code, then work out where they go.",
  },
  {
    id: "guesscolor",
    emoji: "🎨",
    name: "Guess the Colour",
    command: "/guesscolor opponent:@user",
    summary: "Pick a secret HEX colour and see if your friend can match it.",
    steps: [
      "Run the command and enter your secret colour as a HEX code, like #FF5733.",
      "Your opponent accepts and starts guessing HEX codes.",
      "Each guess shows a colour preview and a hot or cold closeness meter.",
      "Hints unlock as the guesses run low.",
    ],
    rules: [
      "The guesser gets 10 tries. A code must be a # followed by exactly 6 hex characters.",
      "Guess it exactly and the guesser wins. Run out of tries and you win.",
      "The secret colour is revealed with a big swatch when the game ends.",
    ],
    closeness: ["🔥 Burning hot", "♨️ Hot", "🌡️ Warm", "❄️ Cold", "🧊 Freezing"],
    hints: [
      { at: 8, text: "Whether the colour is warm, cool or neutral" },
      { at: 9, text: "Its colour family (red, blue, green, purple…)" },
      { at: 10, text: "Light or dark, vivid or muted, and how high its red, green and blue are" },
    ],
    tip: "Try a few very different colours first, then follow the hot and cold meter.",
  },
];

export const duelRules = [
  { title: "Invitations", text: "The challenged player gets Accept and Decline buttons. Only they can answer. The invite expires after 5 minutes and both players are notified. The challenger can cancel it at any time." },
  { title: "One game at a time", text: "You can't challenge yourself or a bot, and a player can only be in one minigame at once, so open invitations count." },
  { title: "Turns and winning", text: "The bot always shows whose turn it is and how many guesses are left. The moment someone wins, the game ends, the secrets are revealed and both players are pinged." },
  { title: "Forfeit and inactivity", text: "Either player can forfeit with a button. If nobody makes a move for 10 minutes, the game closes with no winner." },
  { title: "Privacy", text: "Secrets are typed into private pop-ups only you can see, and they are kept in memory only (never saved to disk or logs), so a bot restart ends running duels." },
];

export const minigamesFaq = [
  { q: "Can I play alone or with more than two people?", a: "No. Every minigame is a two-player duel." },
  { q: "My guess was rejected. Did I lose an attempt?", a: "No. Invalid, out-of-range and duplicate guesses never use an attempt." },
  { q: "The buttons stopped working.", a: "The game probably ended (win, forfeit or timeout), or the bot restarted. Start a new duel with the command." },
  { q: "The bot says it can't post the challenge.", a: "It needs Send Messages and Embed Links in that channel. Attach Files is optional and enables the colour swatch images." },
];
