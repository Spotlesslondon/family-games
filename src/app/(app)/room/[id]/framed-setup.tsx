"use client";

// Framed stage 3, part 2: set-up and How to play (CEO seat brief, claude/framed-ux-brief-v1.md,
// sections 1 and 2). Quick start is the default: pick a theme, press Start. "Change the rules"
// opens every setting, with a seesaw that tilts as you change them.

import { useEffect, useState } from "react";
import { postAsMember } from "@/lib/client/session";
import { GUARDS_TO_SAVE, balanceLabel, balanceOf, checkSettings, defaultSettings, settingChips, type CardKey, type MurderPublic, type MurderSettings } from "@/games/murder/shape";
import { THEMES, art, cap, themeOf, type ThemeKey, type ThemeWords } from "@/games/murder/themes";
import { Emblem } from "./frame-art";
import type { Person } from "./mr-white-play";

const BLUE = "#2F6BFF";
const YELLOW = "#FFD23F";
const PINK = "#FF5C93";

/** Set-up state for the host. Until the host changes a rule, the preset follows the number of
 * players in the room, so someone joining late never leaves stale settings behind. */
export function useFramedSetup(roomId: string, players: number, active: boolean) {
  const [theme, setTheme] = useState<ThemeKey>("manor");
  const [custom, setCustom] = useState<MurderSettings | null>(null);
  const [played, setPlayed] = useState(false);
  const [howToPicked, setHowTo] = useState<boolean | null>(null);
  useEffect(() => {
    if (!active) return;
    let live = true;
    postAsMember("/api/rooms/played", { roomId, game: "murder" })
      .then((r) => (r.ok ? r.json() : null))
      .then((b: { played?: boolean } | null) => {
        if (live && b) setPlayed(b.played === true);
      })
      .catch(() => {}); // Unknown: keep the simple rules and How to play. That is the safe side.
    return () => {
      live = false;
    };
  }, [roomId, active]);
  const first = !played;
  const howTo = first || (howToPicked ?? false);
  const settings: MurderSettings = { ...(custom ?? defaultSettings(players, first)), theme };
  return { theme, setTheme, custom, setCustom, first, howTo, setHowTo, settings, check: checkSettings(players, settings), options: { ...settings, howTo } };
}

export type FramedSetup = ReturnType<typeof useFramedSetup>;

function Seesaw({ tilt, wide = false }: { tilt: number; wide?: boolean }) {
  // Above 0 suits the baddies: their (pink) end is heavier and goes down.
  const angle = Math.round(-tilt * 6);
  return (
    <svg width={wide ? 104 : 72} height={wide ? 62 : 43} viewBox="0 0 72 43" aria-hidden className="shrink-0">
      <path d="M36 22 L26 38 H46 Z" fill={YELLOW} stroke="#111" strokeWidth="3.5" strokeLinejoin="round" />
      <g className="framed-seesaw" style={{ transform: `rotate(${angle}deg)`, transformOrigin: "36px 21px" }}>
        <path d="M8 21 H64" stroke="#111" strokeWidth="5" strokeLinecap="round" />
        <circle cx="13" cy="13.5" r="5.5" fill={PINK} stroke="#111" strokeWidth="3" />
        <circle cx="59" cy="13.5" r="5.5" fill={BLUE} stroke="#111" strokeWidth="3" />
      </g>
    </svg>
  );
}

function ThemePicker({ theme, onPick }: { theme: ThemeKey; onPick: (k: ThemeKey) => void }) {
  return (
    <div className="grid grid-cols-2 gap-3" role="group" aria-label="Pick a theme">
      {(Object.keys(THEMES) as ThemeKey[]).map((k) => {
        const on = theme === k;
        return (
          <button
            key={k}
            type="button"
            aria-pressed={on}
            onClick={() => onPick(k)}
            className="relative flex min-h-[72px] items-center gap-2 rounded-[6px] border-4 border-ink bg-surface p-2.5 text-left shadow-[4px_4px_0_#111]"
            style={{ outline: on ? `5px solid ${BLUE}` : "0px solid transparent", outlineOffset: 3 }}
          >
            <span className={on ? "framed-bob" : ""}>
              <Emblem theme={k} size={36} />
            </span>
            <span className="font-display text-lg leading-tight">{THEMES[k].label}</span>
            {on && (
              <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden className="absolute -right-3 -top-3">
                <circle cx="15" cy="15" r="13" fill={BLUE} stroke="#111" strokeWidth="3" />
                <path d="M9 15.5 L13.5 20 L21.5 10.5" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
          </button>
        );
      })}
    </div>
  );
}

function Stepper({ label, value, players, settings, field, min, max, onChange }: { label: string; value: number; players: number; settings: MurderSettings; field: "murderers" | "targets" | "killsEach"; min: number; max: number; onChange: (v: MurderSettings) => void }) {
  const at = (n: number) => ({ ...settings, [field]: n });
  const down = value > min ? checkSettings(players, at(value - 1)) : { ok: false, reason: undefined };
  const up = value < max ? checkSettings(players, at(value + 1)) : { ok: false, reason: undefined };
  // From a setting that is already impossible (players left), any step is allowed, to get back out.
  const stuck = !checkSettings(players, settings).ok;
  const btn = "h-12 w-12 rounded-[6px] border-[3px] border-ink bg-surface font-display text-2xl leading-none shadow-[2px_2px_0_#111] disabled:opacity-35 disabled:shadow-none";
  return (
    <div className="flex flex-col gap-1">
      <div className="flex min-h-12 items-center justify-between gap-2">
        <span className="text-lg font-bold">{label}</span>
        <span className="flex items-center gap-2">
          <button type="button" aria-label={`${label}: fewer`} disabled={value <= min || (!down.ok && !stuck)} onClick={() => onChange(at(value - 1))} className={btn}>
            -
          </button>
          <span className="w-8 text-center font-display text-2xl" aria-live="polite">
            {value}
          </span>
          <button type="button" aria-label={`${label}: more`} disabled={value >= max || (!up.ok && !stuck)} onClick={() => onChange(at(value + 1))} className={btn}>
            +
          </button>
        </span>
      </div>
      {!up.ok && up.reason && !stuck && <p className="text-right text-sm font-bold text-muted">{up.reason}</p>}
    </div>
  );
}

function Rules({ settings, players, onChange, w }: { settings: MurderSettings; players: number; onChange: (v: MurderSettings) => void; w: ThemeWords }) {
  const toggle = (k: CardKey, label: string, line: string) => {
    const on = settings.cards[k];
    return (
      <button key={k} type="button" role="switch" aria-checked={on} onClick={() => onChange({ ...settings, cards: { ...settings.cards, [k]: !on } })} className="flex min-h-14 items-center justify-between gap-3 text-left">
        <span className="flex flex-col">
          <span className="text-lg font-bold leading-tight">{label}</span>
          <span className="text-sm leading-snug">{line}</span>
        </span>
        <span className={`w-14 shrink-0 rounded-[6px] border-[3px] border-ink py-1 text-center font-bold ${on ? "bg-go shadow-[2px_2px_0_#111]" : "bg-surface-2"}`}>{on ? "On" : "Off"}</span>
      </button>
    );
  };
  const common = { players, settings, onChange };
  return (
    <div className="flex flex-col gap-3">
      <Stepper {...common} label={cap(w.bads)} field="murderers" value={settings.murderers} min={1} max={4} />
      <Stepper {...common} label="Players to frame" field="targets" value={settings.targets} min={1} max={6} />
      {toggle("kill", w.kill, `Take ${art(cap(w.good))} out of the game at night.`)}
      {settings.cards.kill && <Stepper {...common} label={`${cap(w.killMany)} each`} field="killsEach" value={settings.killsEach} min={1} max={3} />}
      {toggle("silence", w.silence, "One player can't talk for a day. They still vote.")}
      {toggle("blackmail", w.blackmail, "Force one player's vote. Everyone knows a vote is forced, but not whose.")}
      {toggle("guard", w.guardChip, `If ${GUARDS_TO_SAVE} ${cap(w.goods)} pick the same player at night, that player is safe.`)}
      {toggle("pardon", w.pardon, "From day 2, one elected player can save someone from the vote. Once.")}
      {toggle("showdown", w.showdown, "From day 2, one elected player can make a vote just them against one other. Once.")}
    </div>
  );
}

/** The host's set-up card in the lobby. The big Start button sits right under it, in the lobby. */
export function FramedSetupPanel({ setup, players }: { setup: FramedSetup; players: number }) {
  const [open, setOpen] = useState(false);
  const { theme, setTheme, custom, setCustom, first, howTo, setHowTo, settings, check } = setup;
  const w = themeOf(theme);
  const tilt = balanceOf(players, settings);
  const enough = players >= 5 && players <= 12;
  return (
    <div className="flex flex-col gap-3" role="group" aria-label="Framed set-up">
      <h2 className="font-display text-5xl leading-none">Framed</h2>
      <p className="text-lg font-bold leading-snug">The baddies know who to frame. Everyone else has to work out who&apos;s lying.</p>
      <p className="text-sm font-bold">5 to 12 players. Ages 7 and up.</p>
      <ThemePicker theme={theme} onPick={setTheme} />
      <p className="text-lg font-bold">{w.setting}</p>
      <div className="card flex flex-col gap-3 p-3.5">
        <span className="font-display text-2xl leading-tight">{custom ? "Your rules" : enough ? `Quick start for ${players}` : "Quick start"}</span>
        {enough ? (
          <>
            <div className="flex flex-wrap gap-2">
              {settingChips(settings).map((c) => (
                <span key={c} className="rounded-[6px] border-[3px] border-ink bg-go px-2.5 py-1 text-[15px] font-extrabold">
                  {c}
                </span>
              ))}
            </div>
            <div className="flex items-center gap-3">
              <Seesaw tilt={tilt} wide={open} />
              <span className="text-lg font-extrabold leading-tight" role="status">
                {check.ok ? balanceLabel(tilt, theme) : check.reason}
              </span>
            </div>
            {!custom && first && <p className="text-[15px] leading-snug">{players > 6 ? `First game: simple rules. ${w.blackmail} and the ${w.pardon} join next time.` : "First game: simple rules."}</p>}
            {open && <Rules settings={settings} players={players} onChange={setCustom} w={w} />}
            <div className="flex flex-wrap items-center gap-x-5">
              <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="min-h-11 font-extrabold underline">
                {open ? "Close the rules" : "Change the rules"}
              </button>
              {custom && (
                <button
                  type="button"
                  onClick={() => {
                    setCustom(null);
                    setOpen(false);
                  }}
                  className="min-h-11 font-extrabold underline"
                >
                  Back to Quick start
                </button>
              )}
            </div>
          </>
        ) : (
          <p className="text-lg">{players < 5 ? `Needs 5 players. ${5 - players} more to go.` : "Up to 12 players."}</p>
        )}
        {!first && (
          <button type="button" role="switch" aria-checked={howTo} onClick={() => setHowTo(!howTo)} className="flex min-h-12 items-center justify-between gap-3 text-left">
            <span className="font-bold">Show How to play first</span>
            <span className={`w-14 shrink-0 rounded-[6px] border-[3px] border-ink py-1 text-center font-bold ${howTo ? "bg-go shadow-[2px_2px_0_#111]" : "bg-surface-2"}`}>{howTo ? "On" : "Off"}</span>
          </button>
        )}
      </div>
    </div>
  );
}

const line = { fill: "none", stroke: "#111", strokeWidth: 4, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** Four small drawings, one per line. */
function HowToArt({ i }: { i: number }) {
  const common = { width: 64, height: 64, viewBox: "0 0 64 64", "aria-hidden": true, className: "shrink-0" } as const;
  if (i === 0)
    // Two masks: they know each other.
    return (
      <svg {...common}>
        <path d="M6 20 H34 V32 C34 44 6 44 6 32 Z" {...line} style={{ fill: PINK }} />
        <path d="M30 30 H58 V42 C58 54 30 54 30 42 Z" {...line} style={{ fill: YELLOW }} />
        <path d="M14 28 h3 M24 28 h3 M38 38 h3 M48 38 h3" {...line} strokeWidth={5} />
      </svg>
    );
  if (i === 1)
    // A picture frame with a face in it.
    return (
      <svg {...common}>
        <rect x="8" y="8" width="48" height="48" rx="3" {...line} style={{ fill: YELLOW }} />
        <rect x="16" y="16" width="32" height="32" rx="2" {...line} style={{ fill: "#fff" }} />
        <path d="M26 28 v2 M38 28 v2 M26 41 q6 -6 12 0" {...line} />
      </svg>
    );
  if (i === 2)
    // A phone under the moon.
    return (
      <svg {...common}>
        <rect x="8" y="14" width="28" height="44" rx="4" {...line} style={{ fill: "#111" }} />
        <rect x="14" y="21" width="16" height="26" rx="1" style={{ fill: "#FFF1CF" }} />
        <path d="M50 8 a12 12 0 1 0 8 20 a10 10 0 0 1 -8 -20 z" {...line} style={{ fill: YELLOW }} />
      </svg>
    );
  // A hand pointing: you.
  return (
    <svg {...common}>
      <circle cx="17" cy="32" r="11" {...line} style={{ fill: BLUE }} />
      <path d="M13 29 v2 M21 29 v2 M13 37 h8" {...line} strokeWidth={3.5} style={{ stroke: "#fff" }} />
      <path d="M58 26 H38 M46 17 L36 26 L46 35" {...line} strokeWidth={5} />
      <path d="M58 44 H40" {...line} strokeWidth={5} />
    </svg>
  );
}

export function howToLines(s: MurderPublic): string[] {
  const w = themeOf(s.settings.theme);
  const one = s.settings.murderers === 1;
  const bad = cap(w.bad);
  const bads = cap(w.bads);
  return [
    one ? `One of you is secretly the ${bad}.` : `Some of you are secretly ${bads}. They know each other.`,
    `They've been told who to frame. If ${w.house} votes ${s.settings.targets === 1 ? "that player" : "those players"} out, the ${one ? `${bad} wins` : `${bads} win`}.`,
    "At night, everyone keeps their phone up and makes a choice. Morning tells you what happened.",
    `By day, talk, then vote someone out. Catch ${one ? `the ${bad}` : `every ${bad}`} to win.`,
  ];
}

/** How to play, on every phone, before the roles are dealt. */
export function HowToPlay({ s, isHost, host, busy, onDeal, errorLine }: { s: MurderPublic; isHost: boolean; host?: Person; busy: boolean; onDeal: () => void; errorLine: React.ReactNode }) {
  return (
    <section className="flex flex-1 flex-col gap-4">
      <h2 className="font-display text-4xl leading-none">How to play</h2>
      <ol className="flex flex-col gap-3">
        {howToLines(s).map((text, i) => (
          <li key={i} className="card framed-slide-in flex items-center gap-3 px-3.5 py-3" style={{ animationDelay: `${i * 0.15}s` }}>
            <HowToArt i={i} />
            <span className="text-lg font-bold leading-snug">{text}</span>
          </li>
        ))}
      </ol>
      {errorLine}
      <div className="mt-auto">
        {isHost ? (
          <button type="button" disabled={busy} onClick={onDeal} className="btn btn-primary h-[68px] w-full font-display text-[26px]">
            Deal the roles
          </button>
        ) : (
          <p className="text-center text-lg font-bold">Waiting for {host?.name ?? "the host"} to deal</p>
        )}
      </div>
    </section>
  );
}
