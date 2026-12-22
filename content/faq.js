import { site } from "./site";

// Answers support a little markup: `/command` for code, [text](link) for links,
// a blank line for a new paragraph, and lines starting with "- " for a list.
const support = `[support server](${site.supportUrl})`;
const email = `[${site.contactEmail}](mailto:${site.contactEmail})`;

export const faqGroups = [
  {
    id: "start",
    emoji: "🚀",
    title: "Getting started",
    items: [
      {
        q: "What is BeanBot?",
        a: "BeanBot is a Discord bot built around beans. It randomly spawns a bean on messages and you race to catch it. You can spend beans in the shop, steal from friends and climb a monthly season leaderboard.\n\nIt also has XP levels with rank cards, lobby monitoring for forum channels, a ticket system, role pings for lobbies and a few minigames.",
      },
      {
        q: "How do I add BeanBot to my server?",
        a: "Press Add to Discord on the [home page](/). You need the Manage Server permission in the server you're adding it to.",
      },
      {
        q: "I just added it. Where do I start?",
        a: "Run `/tutorial`. It explains the economy and gives you 50 free beans. Then try `/daily`, `/work` and `/shop`.\n\nAdmins can look through the setup commands on the [Features page](/features).",
      },
      {
        q: "Where can I find all the commands?",
        a: "On the [Features page](/features). You can search, jump to a category, hide the admin commands and click any command to copy it.",
      },
      {
        q: "Is BeanBot affiliated with Discord?",
        a: "No. BeanBot is not affiliated with Discord, and using it means following Discord's own Terms of Service and Community Guidelines too.",
      },
      {
        q: "Where do I get help?",
        a: `Join the ${support} or email ${email}. If the bot seems offline, check the [status page](/status) first.`,
      },
    ],
  },
  {
    id: "beans",
    emoji: "🫘",
    title: "Beans and earning",
    items: [
      {
        q: "How do beans spawn?",
        a: "The bot has a 10% chance to spawn a bean as a reaction on a message. You have to be quick enough to catch it before anyone else does.",
      },
      {
        q: "What if I'm too slow?",
        a: "A bean only stays catchable for a while before it disappears. Admins choose how long with `/setbeantimeout`.",
      },
      {
        q: "Can someone fake a bean?",
        a: "Yes. Trolls can add fake beans and we can't stop them, so make sure you catch the real one.",
      },
      {
        q: "How else can I earn beans?",
        a: "- `/daily` every day\n- `/weekly` for a bigger reward once a week\n- `/work` for steady beans\n- `/beg` for a small reward\n- Bean Drops, where a random amount of beans is dropped in the set channel\n- Opening crates from the shop",
      },
      {
        q: "Why did /beg give me nothing?",
        a: "It's a small reward, and sometimes nobody gives you anything. That's part of the fun. `/beg` has a 30-minute cooldown.",
      },
      {
        q: "What are the flames next to my daily streak?",
        a: "Claim `/daily` every day to keep a streak going. Streaks earn flame badges.",
      },
      {
        q: "How long are the cooldowns?",
        a: "- `/work`: 30 minutes\n- `/beg`: 30 minutes\n- `/steal`: 30 minutes\n- `/rob`: 2 hours\n- `/gamble`: 2 hours\n- Bombs: 10 minutes\n- `/daily` once a day and `/weekly` once a week",
      },
      {
        q: "How do I check how many beans I have?",
        a: "Use `/beans` for yourself or someone else. `/beantop` shows the server leaderboard, with pages.",
      },
    ],
  },
  {
    id: "shop",
    emoji: "🛒",
    title: "Shop and items",
    items: [
      {
        q: "How do shop discounts work?",
        a: "Server boosters get 20% off. Weekend sales (Friday to Sunday) take 15% off everything, and there's a featured deal every day.",
      },
      {
        q: "How do I buy and use items?",
        a: "Browse with `/shop` and buy with `/buy`. Check what you own with `/inventory` and use an item with `/use`.",
      },
      {
        q: "When does the shop restock?",
        a: "Item stock is set weekly now, not daily. There's still a featured deal every day.",
      },
      {
        q: "What does a Shield do?",
        a: "A Shield blocks one bomb or one robbery, then breaks.",
      },
      {
        q: "What do Sneaky Gloves do?",
        a: "They add 10% to your chance of success on `/steal`, and they have 3 uses.",
      },
      {
        q: "What are bombs?",
        a: "A bomb times out another member for a set number of minutes. Using bombs has a 10-minute cooldown, and a Shield will block one.",
      },
      {
        q: "What do crates and the XP booster do?",
        a: "Crates give you beans when you open them. The XP booster doubles your XP for a while.",
      },
    ],
  },
  {
    id: "risk",
    emoji: "🥷",
    title: "Stealing and risky stuff",
    items: [
      {
        q: "How does /steal work?",
        a: "`/steal` takes 10 to 30% of someone's beans. If it fails, you pay a fine. It has a 30-minute cooldown, and the victim gets a DM.",
      },
      {
        q: "How do I protect my beans?",
        a: "Buy a Shield from the shop. It blocks one robbery or one bomb, then breaks.",
      },
      {
        q: "What are /rob and /gamble?",
        a: "`/rob` robs the bank for a big payout, with a 40% chance of success and a 2-hour cooldown.\n\n`/gamble` is double or nothing on a 50/50, also with a 2-hour cooldown.",
      },
    ],
  },
  {
    id: "seasons",
    emoji: "🏆",
    title: "Seasons and leaderboards",
    items: [
      {
        q: "How do seasons work?",
        a: "Every month starts a new season, resetting on the 1st. Only beans you earn during the season count.",
      },
      {
        q: "Does spending beans hurt my season rank?",
        a: "No. Your score is the beans you earn, not your balance, so spending in the shop never hurts your rank.",
      },
      {
        q: "What do season winners get?",
        a: "The top 5 players win a bean bonus when the season ends, paid straight into their balance.",
      },
      {
        q: "Where can I see the standings?",
        a: "`/season` shows the current standings and the time left. `/seasonhistory` shows the winners of past seasons.",
      },
      {
        q: "What's the difference between /beantop and /leaderboard?",
        a: "`/beantop` is the server's bean leaderboard. `/leaderboard` is the XP leaderboard.",
      },
    ],
  },
  {
    id: "levels",
    emoji: "⭐",
    title: "Levels and rank cards",
    items: [
      {
        q: "How do I earn XP?",
        a: "Chat in the server and you earn XP. Keep levelling up to reach the highest rank. Check your progress with `/rank`.",
      },
      {
        q: "Can I earn XP in voice channels?",
        a: "Yes, but it's capped to a set amount of time so it stays fair and nobody can farm XP by sitting in a VC.",
      },
      {
        q: "How do I change my rank card background?",
        a: "- `/setbackground` uses a link to an image or GIF. A GIF makes an animated card.\n- `/nameplates` lets you pick from a set of Among Us nameplates.\n- `/resetbackground` removes your custom background.",
      },
      {
        q: "Can an admin reset someone else's background?",
        a: "Yes. Admins can use `/resetbackground` on another member too.",
      },
      {
        q: "Where do level-up messages go?",
        a: "Admins choose the channel with `/setlevelupchannel`.",
      },
    ],
  },
  {
    id: "tickets",
    emoji: "🎫",
    title: "Tickets",
    items: [
      {
        q: "How do I open a ticket?",
        a: "Send the bot a DM and pick a category from the dropdown. If you're in more than one server with tickets, you pick the server first.",
      },
      {
        q: "Why can't I open a ticket?",
        a: "Servers start with tickets locked, so an admin has to set them up and unlock them first. The changelog also notes that the new ticket system is locked until 2027.",
      },
      {
        q: "What happens after I open one?",
        a: "A private thread opens in the server's ticket forum. Staff reply there, and their messages are sent back to you in your DMs. When it's closed you get a message, and a transcript is saved to the log channel.",
      },
      {
        q: "Can staff leave private notes?",
        a: "Yes. Staff can start a message with `//` to leave a note that isn't sent to the user.",
      },
      {
        q: "How do admins set up tickets?",
        a: "- `/tickets setforum` picks the forum channel where tickets open\n- `/tickets setlogchannel` picks where logs and transcripts go\n- `/tickets addrole` adds a role that is pinged when a ticket opens. These roles also count as ticket staff\n- `/tickets unlock` lets members open tickets\n\nUse `/tickets status` to check everything, and `/tickets lock` to stop new tickets. Open tickets keep working.",
      },
    ],
  },
  {
    id: "admin",
    emoji: "🛠️",
    title: "Admin and setup",
    items: [
      {
        q: "Which commands are admin-only?",
        a: "Every command marked Admin on the [Features page](/features).",
      },
      {
        q: "How do I stop beans spawning in a channel?",
        a: "Use `/blacklist-channel-add`. `/blacklist-channel-remove` lets beans spawn there again, and `/blacklist-channels` lists the channels where they don't.",
      },
      {
        q: "Can I change how often beans spawn?",
        a: "Yes. `/setbeanchance` sets the chance that a bean spawns, and `/setbeantimeout` sets how long a bean can be caught before it disappears.",
      },
      {
        q: "How do I get bot updates in my server?",
        a: "Every update's changelog is posted in your server as an embed. Pick the channel with `/setchangelogchannel`, and optionally a role to ping with `/setchangelogrole`. Leave the role empty to stop pinging.",
      },
      {
        q: "What is lobby monitoring?",
        a: "You add forums to a monitoring system. The posts in them are watched, and lobbies close automatically when they go inactive or the host forgets to close the thread.\n\nSet it up with `/addlobby`, choose how long before a warning with `/setlobbywarn`, and how long after that the thread closes with `/lobbyclosedelay`. Anyone can see what's monitored with `/lobbies`.",
      },
      {
        q: "How do I give beans or XP to a member?",
        a: "- `/givebeans` gives beans\n- `/givexp` gives XP\n- `/setxp` sets someone's XP\n- `/editlevel` changes their level",
      },
    ],
  },
  {
    id: "pings",
    emoji: "📣",
    title: "Role pings",
    items: [
      {
        q: "What are the role ping commands?",
        a: "`/clientmod`, `/modded`, `/vanilla` and `/advertise` ping roles in the server's ping channel. The ping comes with an embed showing the thread you ran it in, its Communication Tag and its Mod Tag.",
      },
      {
        q: "Why can't I use a ping command?",
        a: "Check that:\n- you're running it inside a forum post\n- you have one of the roles required for that command\n- the post has both a Communication tag and a Mod tag\n- you're not on cooldown\n- an admin has set the ping channel, ping roles and required roles",
      },
      {
        q: "How often can I ping, and how long does the ping stay?",
        a: "By default each command has a 1-hour cooldown per member and the ping is deleted after 6 hours. Each server can change both.",
      },
      {
        q: "How do admins set up role pings?",
        a: "- `/pingsetup channel` sets where pings go\n- `/pingsetup role` adds the roles to ping and the roles required to use each command\n- `/pingsetup tag` marks forum tags as Communication or Mod tags\n- `/pingsetup timing` changes the cooldown and delete time\n- `/pingsetup view` shows the settings and anything missing\n\nYou need the Manage Server permission. Owners and Administrators can also use the Admin tab on the [dashboard](/dashboard). Ping roles must be mentionable, or the bot needs permission to mention all roles.",
      },
    ],
  },
  {
    id: "fun",
    emoji: "🎮",
    title: "Minigames and fun",
    items: [
      {
        q: "What are the minigames?",
        a: "Two-player Discord duels (Higher or Lower, Guess the Combination and Guess the Colour) plus Anagrams, a word minigame with its own leaderboard. The rules for each are on the [Minigames page](/minigames).",
      },
      {
        q: "What is anagrams?",
        a: "One of the minigames. Start it with `/anagrams-start` and end it with `/anagrams-end`. `/anagrams-leaderboard` shows the top players and `/anagrams-stats` shows a member's stats. It has its own card on the [Minigames page](/minigames).",
      },
      {
        q: "Are there other fun commands?",
        a: "`/admire`, `/choose`, `/coinflip`, `/enter`, `/exit` and `/rate` (the ratings are completely random). Please don't abuse them.",
      },
    ],
  },
  {
    id: "data",
    emoji: "🔒",
    title: "Data, rules and status",
    items: [
      {
        q: "Can I see my beans on the website?",
        a: "Yes. Log in with Discord on the [dashboard](/dashboard) to see your beans, level, inventory and the leaderboards for every server you share with BeanBot.",
      },
      {
        q: "Does the dashboard update by itself?",
        a: "Yes. While the page is open it refreshes every few seconds, so beans, ranks, cooldowns and leaderboards change as you play. Look for the Live badge. If it says Reconnecting, the bot is unreachable and the page keeps trying.",
      },
      {
        q: "Is there a dark mode?",
        a: "Yes. Use the sun/moon button in the top bar. Until you pick one, the site follows your device's setting.",
      },
      {
        q: "Can admins change settings on the website?",
        a: "Yes. Server owners and members with the Administrator permission see an Admin tab on their server's dashboard. They can change things like bean chance, XP, channels and role pings, and the bot uses the new values straight away. Everyone else never sees the tab, and the bot double-checks permissions on every change.",
      },
      {
        q: "What does logging in with Discord share?",
        a: "Only your name, your avatar and the list of servers you're in. We use that list once to find the servers you share with BeanBot, then throw the Discord login away. A cookie keeps you logged in for 7 days and logging out removes it. The website can't read your messages or do anything on your account.",
      },
      {
        q: "What data does BeanBot store?",
        a: "To work, it stores your Discord user ID, server ID, bean balance, inventory, XP, cooldowns and season score. We don't sell this data.",
      },
      {
        q: "Can I get my data deleted?",
        a: `Yes. Ask us at any time by emailing ${email} or in the ${support}.`,
      },
      {
        q: "Are beans worth real money?",
        a: "No. Beans, items, XP and season scores are virtual with no real-world value. They can't be bought, sold or traded for money or anything outside the bot, and we may change, reset or remove them at any time.",
      },
      {
        q: "What counts as cheating?",
        a: "Exploiting bugs, automating commands, or using alternate accounts to farm beans. We may remove beans or items gained unfairly and block accounts or servers that abuse the bot. Read the full [Terms](/terms).",
      },
      {
        q: "How do I report a bug or someone cheating?",
        a: `If you find a bug, report it in the ${support} or by email at ${email}.`,
      },
      {
        q: "Is the bot down right now?",
        a: "Check the [status page](/status). It shows whether the bot and Discord are running normally.",
      },
    ],
  },
];
