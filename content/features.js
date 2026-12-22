import { minigames } from "./minigames";

// Use Discord emoji markup anywhere in the text: <:name:id> or <a:name:id> (animated).
// Add `admin: true` to an item to show an "Admin" badge.
export const features = [
  {
    title: "<:beans:1551903629969985546> Catching beans",
    blurb: "The bot has a 10% chance to spawn a bean as a reaction on a message, and you have to be quick enough to catch it before anyone else does.",
    items: [
      { name: "/beans", text: "Check how many beans you or someone else has." },
      { name: "/beantop", text: "Server bean leaderboard, with pages." },
      { name: "/givebeans", text: "Give beans to a member.", admin: true },
      { name: "/setbeanchance", text: "Set the chance that a bean spawns.", admin: true },
      { name: "/setbeantimeout", text: "Set how long a bean can be caught before it disappears.", admin: true },
      { name: "/blacklist-channel-add", text: "Stop beans from spawning in a channel.", admin: true },
      { name: "/blacklist-channel-remove", text: "Let beans spawn in a channel again.", admin: true },
      { name: "/blacklist-channels", text: "List the channels where beans don't spawn.", admin: true },
    ],
  },
  {
    title: "<:earn_beans:1551910179388260474> Bean economy",
    blurb: "You earn beans by catching them when the bot reacts to a message, plus the commands below. Watch out: trolls can add fake beans and we can't stop them, so make sure you catch the real one.",
    items: [
      { name: "/tutorial", text: "Learn the economy and get 50 free beans." },
      { name: "/daily", text: "Claim beans every day. Keep a streak going for flame badges." },
      { name: "/weekly", text: "A bigger reward once a week." },
      { name: "/work", text: "Steady beans on a 30-minute cooldown." },
      { name: "/beg", text: "Small reward, but sometimes nobody gives you anything." },
      { name: "Bean Drops", text: "A random amount of beans dropped in the set channel.", new: true },
    ],
  },
  {
    title: "<:shop:1551908753484419142> Shop and items",
    blurb: "Server boosters get 20% off. Weekend sales (Fri to Sun) take 15% off everything, and there's a featured deal every day. See the Catalog page for every item.",
    items: [
      { name: "/shop", text: "Browse the items for sale." },
      { name: "/buy", text: "Buy one or more items." },
      { name: "/inventory", text: "See the items you own." },
      { name: "/use", text: "Use an item from your inventory." },
    ],
  },
  {
    title: "<:rob:1551909538725371904> Risky business",
    blurb: "High reward, real consequences.",
    items: [
      { name: "/steal", text: "Take 10 to 30% of someone's beans. Fail and you pay a fine. You and the victim both need at least 150 beans. 30-minute cooldown. The victim gets a DM." },
      { name: "/rob", text: "Rob the bank for a big payout, with a 40% chance of success. 2-hour cooldown." },
      { name: "/gamble", text: "Double or nothing on a 50/50. 2-hour cooldown." },
    ],
  },
  {
    title: "<:ready:1551909512900911125> Seasons",
    blurb: "Every month starts a new season. Only beans you earn during the season count.",
    items: [
      { name: "/season", text: "Current standings and time left." },
      { name: "/seasonhistory", text: "Winners of past seasons." },
      { name: "Rewards", text: "The top 5 win a bean bonus when the season ends." },
    ],
  },
  {
    title: "<:levelup_IDS:1390045729795473589> Leveling system",
    blurb: "Chat and you earn XP. Keep levelling up to reach the highest rank. You can also earn XP while in a voice channel, but it's capped to a set amount of time so it stays fair and nobody can farm XP by sitting in a VC.",
    items: [
      { name: "/rank", text: "See your level and XP." },
      { name: "/leaderboard", text: "The XP leaderboard." },
      { name: "/setbackground", text: "Set a custom rank card background from a link to an image or GIF. GIFs make an animated card.", new: true },
      { name: "/nameplates", text: "Set a custom rank card background from a set of Among Us nameplates.", new: true },
      { name: "/resetbackground", text: "Remove your custom rank card background. Admins can also reset another member's.", new: true },
      { name: "/setxp", text: "Set a member's XP.", admin: true },
      { name: "/givexp", text: "Give XP to a member.", admin: true },
      { name: "/editlevel", text: "Change a member's level.", admin: true },
      { name: "/setvcxp", text: "Configure the XP earned in voice channels.", admin: true },
      { name: "/setlevelupchannel", text: "Choose where level-up messages are sent.", admin: true },
    ],
  },
  {
    title: "<:au_report:1261750942987190272> Lobby monitoring",
    blurb: "Add forums to a monitoring system. The posts in those forums are watched, and lobbies close automatically when they go inactive or the host forgets to close the thread. You set how long the bot waits before posting a warning, and how much more inactivity passes before it closes the thread.",
    items: [
      { name: "/lobbies", text: "See the lobbies that are being monitored." },
      { name: "/addlobby", text: "Add a forum to the monitoring system.", admin: true },
      { name: "/removelobby", text: "Stop monitoring a forum.", admin: true },
      { name: "/listlobbychannels", text: "List the forums that are monitored.", admin: true },
      { name: "/setlobbywarn", text: "Set how long before the bot posts an inactivity warning.", admin: true },
      { name: "/lobbyclosedelay", text: "Set how long after the warning the thread is closed.", admin: true },
    ],
  },
  {
    title: "📣 LFG (Looking For Game)",
    blurb: "Run these inside a forum post to ping a role in the server's ping channel, showing the thread with its Communication and Mod tags. You need one of the required roles. By default each command has a 1-hour cooldown and the ping is deleted after 6 hours. These can also be set up from the Admin dashboard.",
    items: [
      { name: "/clientmod", text: "Ping for a client mod lobby.", new: true },
      { name: "/modded", text: "Ping for a modded lobby.", new: true },
      { name: "/vanilla", text: "Ping for a vanilla lobby.", new: true },
      { name: "/advertise", text: "Advertise your thread.", new: true },
      { name: "/pingsetup channel", text: "Choose where pings are sent.", admin: true, new: true },
      { name: "/pingsetup role", text: "Add or remove the roles to ping and the roles required to use each command.", admin: true, new: true },
      { name: "/pingsetup tag", text: "Mark forum tags as Communication or Mod tags.", admin: true, new: true },
      { name: "/pingsetup timing", text: "Set the cooldown and how long before a ping is deleted.", admin: true, new: true },
      { name: "/pingsetup view", text: "Check the current ping settings and see anything that's missing.", admin: true, new: true },
    ],
  },
  {
    title: "<:tickets:1575455352558981150> Tickets",
    blurb: "Need help from staff? Send the bot a DM and pick a category from the dropdown. A private thread opens in the server's ticket forum, staff reply there, and their messages are sent back to you in your DMs. Servers start with tickets locked, so an admin has to set them up and unlock them first.",
    items: [
      { name: "Open a ticket", text: "Send the bot a DM, then choose a category. If you're in more than one server with tickets, you pick the server first.", new: true },
      { name: "Claim and close", text: "Staff use the buttons on the ticket to claim it and close it. Closing sends you a message and saves a transcript to the log channel.", new: true },
      { name: "Internal notes", text: "Staff can start a message with // to leave a note that isn't sent to the user." },
      { name: "/tickets setforum", text: "Choose the forum channel where tickets are opened.", admin: true, new: true },
      { name: "/tickets setlogchannel", text: "Choose where ticket logs and transcripts are sent.", admin: true, new: true },
      { name: "/tickets addrole", text: "Add a role that is pinged when a ticket opens. These roles also count as ticket staff.", admin: true, new: true },
      { name: "/tickets removerole", text: "Stop pinging a role when tickets open.", admin: true, new: true },
      { name: "/tickets lock", text: "Stop new tickets from being opened. Tickets that are already open keep working.", admin: true, new: true },
      { name: "/tickets unlock", text: "Let members open tickets again.", admin: true, new: true },
      { name: "/tickets status", text: "See the forum, log channel, ping roles and whether tickets are locked.", admin: true, new: true },
    ],
  },
  {
    title: "<:updates:1575479510042935336> Changelog",
    blurb: "Every time the bot gets an update, the changelog from the website is posted in your server as an embed. Pick a channel, and optionally a role to ping above each update.",
    items: [
      { name: "/setchangelogchannel", text: "Choose where bot changelogs are posted.", admin: true },
      { name: "/setchangelogrole", text: "Choose a role to ping with each changelog. Leave it empty to stop pinging.", admin: true, new: true },
    ],
  },
  {
    title: "🎮 Minigames",
    blurb: "Games to play in your server. The duel games are explained on the Minigames page.",
    items: [
      // The duel games come straight from content/minigames.js, so this list never gets out of date.
      ...minigames.map((g) => ({ name: g.command, text: `${g.name}: ${g.summary}`, new: true })),
      { name: "/anagrams-start", text: "Start the anagrams minigame." },
      { name: "/anagrams-end", text: "End the anagrams minigame" },
      { name: "/anagrams-leaderboard", text: "Look at the leaderboard to see the top players for anagrams." },
      { name: "/anagrams-stats", text: "Check member stats for anagrams." },
    ],
  },
  {
    title: "<:hehe_sip:1429054759335235605> Fun",
    blurb: "Commands just for fun. Please don't abuse them.",
    items: [
      { name: "/admire", text: "Admire a member." },
      { name: "/choose", text: "Give the bot options to choose from, for you, if you want to." },
      { name: "/coinflip", text: "Head or Tails?" },
      { name: "/exit", text: "Announce you're exiting chat." },
      { name: "/enter", text: "Announce you're entering chat." },
      { name: "/rate", text: "Let the bot rate something for you (completely random ratings)." },
      { name: "/trivia", text: "The server owner and bot developer is able to set trivias for anyone to answer.", admin: true, new: true },
    ],
  },
];
