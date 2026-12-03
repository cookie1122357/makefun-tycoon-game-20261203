// Harbor Noodle Tycoon — the single game state object and the only way to
// spend money. Every build / upgrade / price change goes through here so
// cash can never go negative and the ledger always adds up.
import {
  BASE_BOWL_PRICE,
  BUILDINGS,
  MAX_LEVEL,
  MAX_PRICE,
  MIN_PRICE,
  PLOT_SLOTS,
  START_CASH,
} from './config.js';
import { rentForDay, totalWages } from './economy.js';

export function newGameState() {
  return {
    screen: 'title', // title | play | profit
    day: 1,
    cash: START_CASH,
    price: BASE_BOWL_PRICE,
    satisfaction: 80,
    plots: Array.from({ length: PLOT_SLOTS }, () => ({ built: null, level: 0 })),
    dayRunning: false,
    dayClock: 0, // seconds elapsed in the current day
    dayServed: 0,
    dayLostSeats: 0,
    dayLostQueue: 0,
    upgradeSpendToday: 0,
    ledger: null, // settleDay() result of the last finished day
    history: [], // past ledgers, newest last
    selectedSlot: -1, // build menu open on this slot, -1 = closed
    speed: 1, // 1x or 3x day clock
    message: '',
    messageUntil: 0,
    totalEarned: 0,
    totalCustomers: 0,
  };
}

export function builtCount(state) {
  return state.plots.filter((p) => p.built).length;
}

// The one atomic spend: check first, deduct only when affordable.
export function trySpend(state, cost) {
  if (!Number.isFinite(cost) || cost <= 0) return false;
  if (state.cash < cost) return false;
  state.cash = Math.round((state.cash - cost) * 100) / 100;
  return true;
}

export function buildOnSlot(state, slotIndex, buildingId) {
  const plot = state.plots[slotIndex];
  if (!plot || plot.built) return 'slot taken';
  const def = BUILDINGS[buildingId];
  if (!def) return 'unknown building';
  if (state.dayRunning) return 'finish the day first';
  if (!trySpend(state, def.buildCost)) return 'not enough cash';
  plot.built = buildingId;
  plot.level = 1;
  state.upgradeSpendToday += def.buildCost;
  state.selectedSlot = -1;
  return null;
}

export function upgradeSlot(state, slotIndex) {
  const plot = state.plots[slotIndex];
  if (!plot || !plot.built) return 'nothing to upgrade';
  if (plot.level >= MAX_LEVEL) return 'already max level';
  if (state.dayRunning) return 'finish the day first';
  const def = BUILDINGS[plot.built];
  const cost = def.upgradeCost[plot.level - 1];
  if (!trySpend(state, cost)) return 'not enough cash';
  plot.level += 1;
  state.upgradeSpendToday += cost;
  return null;
}

export function setPrice(state, price) {
  state.price = Math.min(MAX_PRICE, Math.max(MIN_PRICE, Math.round(price)));
}

export function canStartDay(state) {
  return state.plots.some((p) => p.built === 'stall') && state.plots.some((p) => p.built === 'seating');
}

export function startDay(state) {
  if (state.dayRunning) return 'day already running';
  if (!canStartDay(state)) return 'build a noodle stall and seating first';
  state.dayRunning = true;
  state.dayClock = 0;
  state.dayServed = 0;
  state.dayLostSeats = 0;
  state.dayLostQueue = 0;
  state.selectedSlot = -1;
  return null;
}

export function finishDay(state, ledger) {
  state.dayRunning = false;
  state.cash = Math.round((state.cash + ledger.net) * 100) / 100;
  state.satisfaction = ledger.satisfaction;
  state.totalEarned += ledger.revenue;
  state.totalCustomers += ledger.served;
  state.ledger = ledger;
  state.history.push(ledger);
  state.screen = 'profit';
}

export function nextDay(state) {
  state.day += 1;
  state.upgradeSpendToday = 0;
  state.screen = 'play';
  state.ledger = null;
}

export function todaysFixedCosts(state) {
  return { rent: rentForDay(state.day, state.plots), wages: totalWages(state.plots) };
}
