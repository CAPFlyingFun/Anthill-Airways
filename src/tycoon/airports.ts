// ============================================================================
// airports.ts — 🗺️ YOUR AIRPORTS (v1.03, Phase 9 of the plan: "A second airport")
//
// Joshua's plan: "a whole new airfield somewhere else in the garden… unlocked by a Royal Charter or a crown cost…
// each airport its own save slot at first; flights between the two later. Open question: one airport at a time
// (simpler, lighter on the phone) or both running?" — ONE AT A TIME: the one you're at runs; the other waits
// (paused, as you left it) until you fly back.
//
// An airport's own: its cash, its tiles, buildings, aircraft, destinations, upgrades, staff, planes and rating
// (everything a Royal Charter hands over), kept in save.airports[id] while you're away. YOURS, everywhere: your
// level, your 👑 crowns and perks, your trophies and records, the lifetime counts, the day's goals, the sky, the
// quests and your settings. Opening the pond costs crowns (it's opened once, for good). Switching saves the game
// and loads it again at the other airport. Every number here is GAME TUNING.
// ============================================================================
import type { SaveData, TycoonSave } from '../core/save';
import { AT, TYCOON_SAVE_V } from './data';
import { SEED, runEarned } from './charter';

export interface AirportDef {
  id: string;
  icon: string;
  name: string;
  /** What's different there, in a line. */
  blurb: string;
  /** 👑 to open it (once). */
  crowns: number;
  /** Its weather and fares: rain this many times as often; every ticket this much more. */
  rain: number;
  fare: number;
}

export const AIRPORTS: AirportDef[] = [
  { id: 'anthill', icon: '🐜', name: 'Anthill Airfield', blurb: 'The colony\'s first airfield, by the nest', crowns: 0, rain: 1, fare: 0 },
  { id: 'pond', icon: '🪷', name: 'Lily Pond Airfield', blurb: 'Rains twice as often · tickets +15%', crowns: 3, rain: 2, fare: 0.15 },
];

export const airportId = (save: SaveData) => save.airport ?? 'anthill';
export const airportOf = (save: SaveData) => AIRPORTS.find((a) => a.id === airportId(save)) ?? AIRPORTS[0];
export const airportOpen = (save: SaveData, id: string) => id === 'anthill' || (save.airportsOpen ?? []).includes(id);

/** What's yours wherever you fly (the rest of a TycoonSave is the airport's own). */
const SHARED = ['flights', 'passengers', 'seq', 'bagsLoaded', 'landings', 'day', 'tally', 'quest', 'sky', 'people', 'mixed', 'crowns', 'crownsAll', 'charters', 'perks', 'ach', 'rec'] as const;

/** An airport's own tiles and part-payments ('ty-' ids; the 'ty-v..' marks only say which news has been told). */
const own = (k: string) => k.startsWith('ty-') && !/^ty-v\d+$/.test(k);

/** Open an airport (pays its crowns). False if it can't be. */
export function openAirport(save: SaveData, id: string) {
  const def = AIRPORTS.find((a) => a.id === id);
  const st = save.tycoon;
  if (!def || !st || airportOpen(save, id) || (st.crowns ?? 0) < def.crowns) return false;
  st.crowns = (st.crowns ?? 0) - def.crowns;
  (save.airportsOpen ??= []).push(id);
  return true;
}

/**
 * ✈️ Fly to airport `id`: this one is put away as it is, and that one is taken out (or a new one founded there). Only
 * the save is changed: load the game again straight after.
 */
export function flyTo(save: SaveData, id: string) {
  const st = save.tycoon;
  const here = airportId(save);
  if (!st || id === here || !airportOpen(save, id)) return false;
  const slots = (save.airports ??= {});
  // this airport, put away
  slots[here] = {
    tycoon: st,
    cash: save.cash,
    rate: save.rate,
    unlocked: save.unlocked.filter(own),
    paid: Object.fromEntries(Object.entries(save.paid).filter(([k]) => own(k))),
    run: runEarned(st),
  };
  const shared: Partial<TycoonSave> = {};
  for (const k of SHARED) (shared as Record<string, unknown>)[k] = st[k];
  save.unlocked = save.unlocked.filter((k) => !own(k));
  for (const k of Object.keys(save.paid)) if (own(k)) delete save.paid[k];
  const slot = slots[id];
  const earned = st.tally?.earned ?? 0;
  if (slot) {
    // (what it had earned toward its own next charter is kept: a charter there pays for that airport alone)
    save.tycoon = { ...slot.tycoon, ...shared, runBase: earned - slot.run };
    save.cash = slot.cash;
    save.rate = slot.rate;
    save.unlocked.push(...slot.unlocked);
    Object.assign(save.paid, slot.paid);
    delete slots[id];
  } else {
    // a new airfield, founded as a Royal Charter founds one (with your seed money)
    save.tycoon = { v: TYCOON_SAVE_V, fuel: [0, 0], flowers: [4, 0], x: AT.start.x, z: AT.start.z, ...shared, runBase: earned } as TycoonSave;
    save.cash = SEED[Math.min(SEED.length - 1, st.perks?.seed ?? 0)];
    save.rate = 0;
  }
  // (today's 🍪 snacks goal needs a café: an airport without one drops it, as a charter does)
  const t = save.tycoon!;
  if (t.day?.g.snacks && !save.unlocked.includes('ty-cafe')) {
    delete t.day.g.snacks;
    delete t.day.c.snacks;
  }
  save.airport = id;
  return true;
}
