// Themes for Ashworth Hall (Joshua, 22 Nov 08:17: "Make the setting changeable
// just for fun"). Same rules, different words and colour. Copy is a tech lead
// draft for the CEO seat to rewrite. Original settings only: no borrowed
// characters, schools or franchises.

export type ThemeKey = "manor" | "wizards" | "fbi" | "warriors";

export interface ThemeWords {
  key: ThemeKey;
  /** Shown in the settings picker. */
  label: string;
  title: string;
  tagline: string;
  /** Under the theme cards at set-up. */
  setting: string;
  /** "1 murder", "2 murders": the kill as a thing you have some of. */
  killOne: string;
  killMany: string;
  /** Guarding as a chip at set-up. */
  guardChip: string;
  /** The end replay: "The Murderers" + "murdered Rook". */
  did: { kill: (who: string) => string; silence: (who: string) => string; blackmail: (who: string, voteFor: string) => string };
  bad: string;
  bads: string;
  good: string;
  goods: string;
  /** "the house", "the tower": who votes. */
  house: string;
  nightTitle: string;
  morningTitle: string;
  /** Card names. */
  kill: string;
  silence: string;
  blackmail: string;
  pardon: string;
  showdown: string;
  /** The guests' night choice: who they protect. */
  guard: string;
  guardQuestion: string;
  /** "Someone tried to kill X. The guards stopped it." */
  saved: (who: string, you: boolean) => string;
  /** "X was found dead in the library." */
  killed: (who: string, you: boolean) => string;
  silenced: (who: string, you: boolean) => string;
  blackmailed: string;
  /** Said to the forced voter, before "Today you must vote for X." */
  forced: string;
  /** "sent away", "banished". */
  sendAway: string;
  /** The spotlight line when the house votes someone out (Framed brief, 24 Dec). */
  votedOut: (who: string, you: boolean) => string;
  voteQuestion: string;
  quietNight: string;
  /** Colours: the secret card for a bad player, and the page accent. */
  badColour: string;
  accent: string;
}

export const THEMES: Record<ThemeKey, ThemeWords> = {
  manor: {
    key: "manor",
    label: "Murder mystery",
    title: "Murder at Ashworth Hall",
    tagline: "Commit the murder. Frame a friend.",
    setting: "A dinner party at Ashworth Hall",
    killOne: "murder",
    killMany: "murders",
    guardChip: "Guarding",
    did: { kill: (x) => `murdered ${x}`, silence: (x) => `silenced ${x}`, blackmail: (x, v) => `blackmailed ${x} to vote for ${v}` },
    bad: "murderer",
    bads: "murderers",
    good: "guest",
    goods: "guests",
    house: "the house",
    nightTitle: "Night falls",
    morningTitle: "Morning",
    kill: "Murder",
    silence: "Silence",
    blackmail: "Blackmail",
    pardon: "Pardon",
    showdown: "Showdown",
    guard: "Guard",
    guardQuestion: "Who will you guard tonight?",
    saved: (w, you) => `Someone came for ${w} in the night. The guards saved ${you ? "you" : "them"}.`,
    // Joshua approved this death line, 24 Dec 23:26. Off screen, no body, no weapon.
    killed: (w) => `${w} didn't come down to breakfast.`,
    silenced: (w, you) => (you ? "You have lost your voice today." : `${w} has lost their voice today.`),
    blackmailed: "One vote today is being blackmailed.",
    forced: "You've been blackmailed.",
    sendAway: "sent away",
    votedOut: (w, you) => (you ? "You have to leave Ashworth Hall." : `${w} has to leave Ashworth Hall.`),
    voteQuestion: "Who should be sent away?",
    quietNight: "A quiet night. Nothing happened. Why?",
    badColour: "#7a1010",
    accent: "#f6efe0",
  },
  wizards: {
    key: "wizards",
    label: "Wizards",
    title: "Dark Magic at Hollow Spire",
    tagline: "Cast the curse. Frame an apprentice.",
    setting: "A school for young wizards",
    killOne: "stone spell",
    killMany: "stone spells",
    guardChip: "Protect",
    did: { kill: (x) => `turned ${x} to stone`, silence: (x) => `put a hush spell on ${x}`, blackmail: (x, v) => `put a mind spell on ${x} to vote for ${v}` },
    bad: "dark wizard",
    bads: "dark wizards",
    good: "apprentice",
    goods: "apprentices",
    house: "the tower",
    nightTitle: "The moon rises",
    morningTitle: "Dawn at the Spire",
    kill: "Turn to stone",
    silence: "Hush spell",
    blackmail: "Mind spell",
    pardon: "Counter-spell",
    showdown: "Wizard's duel",
    guard: "Protect",
    guardQuestion: "Who will you protect tonight?",
    saved: (w, you) => `A spell was cast at ${w} in the night. The protection held${you ? " for you" : ""}.`,
    killed: (w, you) => `${w} ${you ? "have" : "has"} been turned to stone!`,
    silenced: (w, you) => `${w} ${you ? "are" : "is"} under a hush spell today.`,
    blackmailed: "One vote today is under a mind spell.",
    forced: "You're under a mind spell.",
    sendAway: "expelled",
    votedOut: (w, you) => `${w} ${you ? "are" : "is"} expelled!`,
    voteQuestion: "Who should be banished?",
    quietNight: "The night passed without a spell. What are they saving it for?",
    badColour: "#3b1c6e",
    accent: "#ece6fb",
  },
  fbi: {
    key: "fbi",
    label: "FBI",
    title: "Mole Hunt",
    tagline: "Leak the files. Frame an agent.",
    setting: "An FBI field office",
    killOne: "suspension",
    killMany: "suspensions",
    guardChip: "Cover",
    did: { kill: (x) => `got ${x} suspended`, silence: (x) => `put ${x} on radio silence`, blackmail: (x, v) => `leaned on ${x} to vote for ${v}` },
    bad: "mole",
    bads: "moles",
    good: "agent",
    goods: "agents",
    house: "the bureau",
    nightTitle: "Lights out at headquarters",
    morningTitle: "Morning briefing",
    kill: "Suspend",
    silence: "Radio silence",
    blackmail: "Leverage",
    pardon: "Immunity",
    showdown: "Face-off",
    guard: "Cover",
    guardQuestion: "Who will you cover tonight?",
    saved: (w, you) => `Someone went after ${w} in the night. ${you ? "Your" : "Their"} cover held.`,
    killed: (w, you) => `${w} ${you ? "have" : "has"} been suspended.`,
    silenced: (w, you) => `${w} ${you ? "are" : "is"} on radio silence today.`,
    blackmailed: "Someone's being leaned on. One vote today is forced.",
    forced: "You're being leaned on.",
    sendAway: "fired",
    votedOut: (w, you) => `${w} ${you ? "are" : "is"} fired!`,
    voteQuestion: "Who should be suspended?",
    quietNight: "A quiet night at the bureau. Too quiet.",
    badColour: "#12324f",
    accent: "#e4edf5",
  },
  warriors: {
    key: "warriors",
    label: "Warriors",
    title: "Traitors of the Clan",
    tagline: "Strike in the dark. Frame a warrior.",
    setting: "A warrior camp in the hills",
    killOne: "capture",
    killMany: "captures",
    guardChip: "Defend",
    did: { kill: (x) => `captured ${x}`, silence: (x) => `made ${x} take a vow of silence`, blackmail: (x, v) => `bribed ${x} to vote for ${v}` },
    bad: "turncoat",
    bads: "turncoats",
    good: "warrior",
    goods: "warriors",
    house: "the clan",
    nightTitle: "The fires burn low",
    morningTitle: "Sunrise over the camp",
    kill: "Capture",
    silence: "Vow of silence",
    blackmail: "Bribe",
    pardon: "Shield",
    showdown: "Duel",
    guard: "Defend",
    guardQuestion: "Who will you defend tonight?",
    saved: (w, you) => `Someone came for ${w} in the night. The defence held${you ? " for you" : ""}.`,
    killed: (w, you) => `${w} ${you ? "were" : "was"} captured in the night.`,
    silenced: (w, you) => `${w} ${you ? "have" : "has"} taken a vow of silence today.`,
    blackmailed: "Someone's been bribed. One vote today is forced.",
    forced: "You've been bribed.",
    sendAway: "banished from camp",
    votedOut: (w, you) => `${w} ${you ? "are" : "is"} banished from camp!`,
    voteQuestion: "Who should be exiled?",
    quietNight: "The camp slept in peace. Why did the turncoats hold back?",
    badColour: "#6b2a0a",
    accent: "#f7eadb",
  },
};

export const themeOf = (key: unknown): ThemeWords => THEMES[(typeof key === "string" && key in THEMES ? key : "manor") as ThemeKey];
export const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** "a guest", "an apprentice". */
export const art = (noun: string) => (/^[aeiou]/i.test(noun) ? "an " : "a ") + noun;
