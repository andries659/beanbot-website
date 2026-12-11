// Anagrams for the Minigames page. It's added after the duel games in app/minigames/page.js.
// Optional fields: rules, tip, feedback, closeness, hints, commands.
export const anagrams = {
  id: "anagrams",
  emoji: "🔤",
  name: "Anagrams",
  summary: "A word minigame with its own leaderboard and member stats.",
  command: "/anagrams-start",
  steps: [
    "Start the minigame with /anagrams-start.",
    "End it with /anagrams-end when you're finished.",
    "Check /anagrams-leaderboard and /anagrams-stats to see how everyone did.",
  ],
  commands: [
    { name: "/anagrams-start", text: "Start the anagrams minigame." },
    { name: "/anagrams-end", text: "End the anagrams minigame." },
    { name: "/anagrams-leaderboard", text: "See the top players for anagrams." },
    { name: "/anagrams-stats", text: "Check a member's stats for anagrams." },
  ],
};
