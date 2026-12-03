// Harbor Noodle Tycoon — demand, pricing and the daily ledger.
// Pure functions over plain numbers: no DOM, no canvas, easy to unit-test
// from Node. The render layer only displays what these functions return.
import {
  BASE_INGREDIENT_COST,
  BUILDINGS,
  MAX_SATISFACTION,
  MIN_SATISFACTION,
  SEAT_TURNS_PER_DAY,
  WEATHERS,
  weatherForDay,
  weekdayForDay,
} from './config.js';

export function clamp(value, lo, hi) {
  if (!Number.isFinite(value)) return lo;
  return Math.min(hi, Math.max(lo, value));
}

// Sum one stat across every built plot. `pick` reads the per-level value
// out of a building definition (or returns 0 when the building has none).
export function sumBuiltStat(plots, pick) {
  let total = 0;
  for (const plot of plots) {
    if (!plot.built) continue;
    const def = BUILDINGS[plot.built];
    if (!def) continue;
    total += pick(def, plot.level) || 0;
  }
  return total;
}

export function totalSeats(plots) {
  return sumBuiltStat(plots, (def, level) => (def.seats ? def.seats[level - 1] : 0));
}

export function totalAttract(plots) {
  return sumBuiltStat(plots, (def, level) => (def.attract ? def.attract[level - 1] : 0));
}

export function totalPriceTolerance(plots) {
  return sumBuiltStat(plots, (def, level) => (def.priceTolerance ? def.priceTolerance[level - 1] : 0));
}

export function totalSatisfactionBonus(plots) {
  return sumBuiltStat(plots, (def, level) => (def.satisfaction ? def.satisfaction[level - 1] : 0));
}

export function totalWages(plots) {
  return sumBuiltStat(plots, (def, level) => (def.wage ? def.wage[level - 1] : 0));
}

export function kitchenCapacityMult(plots) {
  let mult = 1;
  for (const plot of plots) {
    if (plot.built === 'kitchen') mult *= BUILDINGS.kitchen.capacityMult[plot.level - 1];
  }
  return mult;
}

export function kitchenIngredientCut(plots) {
  let cut = 0;
  for (const plot of plots) {
    if (plot.built === 'kitchen') cut = Math.max(cut, BUILDINGS.kitchen.ingredientCut[plot.level - 1]);
  }
  return cut;
}

// Ingredient cost per bowl: the pantry sets the price, the kitchen trims it.
export function ingredientCostPerBowl(plots) {
  let cost = BASE_INGREDIENT_COST;
  for (const plot of plots) {
    if (plot.built === 'pantry') cost = Math.min(cost, BUILDINGS.pantry.ingredientCost[plot.level - 1]);
  }
  return cost * (1 - kitchenIngredientCut(plots));
}

// How many bowls the stalls can serve in one day.
export function stallCapacityPerDay(plots) {
  const raw = sumBuiltStat(plots, (def, level) => (def.capacity ? def.capacity[level - 1] : 0));
  return Math.floor(raw * kitchenCapacityMult(plots));
}

export function seatCapacityPerDay(plots) {
  return totalSeats(plots) * SEAT_TURNS_PER_DAY;
}

export function rentForDay(day, plots) {
  const built = plots.filter((p) => p.built).length;
  return 6 + 4 * built + 3 * Math.floor((day - 1) / 2);
}

// Expected foot traffic before price. `satisfaction` feeds back into the
// next day: happy customers bring friends.
export function expectedPassers(day, plots, satisfaction) {
  const base = Math.min(60, 16 + 4 * (day - 1));
  const weather = WEATHERS[weatherForDay(day)].mult;
  const week = weekdayForDay(day).mult;
  const attract = 1 + totalAttract(plots);
  const mood = 0.9 + satisfaction / 500;
  return Math.round(base * weather * week * attract * mood);
}

// Share of passers-by who sit down at the current bowl price.
export function conversionRate(price, plots) {
  const tolerance = totalPriceTolerance(plots);
  const seatLevel = Math.max(0, ...plots.filter((p) => p.built === 'seating').map((p) => p.level));
  return clamp(0.92 - 0.08 * (price - 4) + 0.04 * tolerance + 0.02 * (seatLevel - 1), 0.05, 0.95);
}

// Full demand forecast for a day: how many want a bowl, how many the
// market can actually serve, and how many walk away.
export function forecastDay(day, plots, price, satisfaction) {
  const passers = expectedPassers(day, plots, satisfaction);
  const want = Math.round(passers * conversionRate(price, plots));
  const served = Math.min(want, seatCapacityPerDay(plots), stallCapacityPerDay(plots));
  const lostSeats = Math.max(0, want - seatCapacityPerDay(plots));
  const lostQueue = Math.max(0, Math.min(want, seatCapacityPerDay(plots)) - stallCapacityPerDay(plots));
  return { passers, want, served, lost: want - served, lostSeats, lostQueue };
}

export function satisfactionFromOutcome(plots, want, lost, price) {
  const lostShare = want > 0 ? lost / want : 0;
  const overprice = Math.max(0, price - 7) * 3;
  return clamp(
    Math.round(100 - 60 * lostShare - overprice + totalSatisfactionBonus(plots)),
    MIN_SATISFACTION,
    MAX_SATISFACTION,
  );
}

// The profit screen: every line of the day's ledger, from one source of
// truth, so the screen can never disagree with the cash counter.
// `passers` / `want` are the day's RUNTIME counts (spawned / buyers), never
// the forecast: settlement is judged on what actually happened.
export function settleDay(day, plots, price, served, lostSeats, lostQueue, upgradeSpend, passers, want) {
  const revenue = served * price;
  const ingredientUnit = ingredientCostPerBowl(plots);
  const ingredients = served * ingredientUnit;
  const wages = totalWages(plots);
  const rent = rentForDay(day, plots);
  // NOTE: upgradeSpend is a memo line only. Building and upgrade costs are
  // deducted from cash the moment they are bought (trySpend), so subtracting
  // them here again would charge the player twice and bankrupt day 1.
  const net = revenue - ingredients - wages - rent;
  const lost = lostSeats + lostQueue;
  return {
    day,
    revenue,
    ingredients,
    wages,
    rent,
    upgradeSpend,
    net,
    served,
    passers,
    want,
    lost,
    lostSeats,
    lostQueue,
    satisfaction: satisfactionFromOutcome(plots, want, lost, price),
    ingredientUnit,
    weather: weatherForDay(day),
    weekday: weekdayForDay(day).name,
  };
}
