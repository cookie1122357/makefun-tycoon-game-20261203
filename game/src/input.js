// Harbor Noodle Tycoon — mouse + keyboard input. Clicks are resolved
// against the renderer's hit zones, so a button works exactly where it is
// drawn; keys are shortcuts for the same actions.
import { BUILD_ORDER, MAX_PRICE, MIN_PRICE } from './config.js';
import { buildOnSlot, nextDay, setPrice, startDay, upgradeSlot } from './state.js';
import { hitZones } from './render.js';

export function findZone(x, y) {
  for (let i = hitZones.length - 1; i >= 0; i--) {
    const z = hitZones[i];
    if (x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h) return z;
  }
  return null;
}

function flash(state, message, now) {
  state.message = message;
  state.messageUntil = now + 3;
}

// `now` is the game's clock in seconds (for the message timeout).
export function handleClick(state, x, y, now) {
  const zoneId = findZone(x, y)?.id;
  if (!zoneId) {
    state.selectedSlot = -1;
    return;
  }
  if (zoneId === 'title-start') {
    state.screen = 'play';
    return;
  }
  if (zoneId === 'play-again') {
    // The main loop rebuilds a fresh state; this just signals the wish.
    state.screen = 'title';
    state.restartRequested = true;
    return;
  }
  if (zoneId === 'start-day') {
    const err = startDay(state);
    if (err) flash(state, err, now);
    return;
  }
  if (zoneId === 'speed') {
    state.speed = state.speed === 1 ? 3 : 1;
    return;
  }
  if (zoneId === 'price-down') {
    setPrice(state, state.price - 1);
    return;
  }
  if (zoneId === 'price-up') {
    setPrice(state, state.price + 1);
    return;
  }
  if (zoneId === 'close-menu') {
    state.selectedSlot = -1;
    return;
  }
  if (zoneId === 'next-day') {
    if (state.day >= 7) {
      state.screen = 'gameover';
    } else {
      nextDay(state);
    }
    return;
  }
  if (zoneId.startsWith('slot-')) {
    const index = Number(zoneId.slice(5));
    if (state.dayRunning) {
      flash(state, 'The day is running — build between days.', now);
      return;
    }
    const plot = state.plots[index];
    if (plot.built) {
      const err = upgradeSlot(state, index);
      if (err) flash(state, err, now);
    } else {
      state.selectedSlot = index;
    }
    return;
  }
  if (zoneId.startsWith('upgrade-')) {
    const index = Number(zoneId.slice(8));
    const err = upgradeSlot(state, index);
    if (err) flash(state, err, now);
    return;
  }
  if (zoneId.startsWith('build-')) {
    const buildingId = zoneId.slice(6);
    const err = buildOnSlot(state, state.selectedSlot, buildingId);
    if (err) flash(state, err, now);
    return;
  }
}

export function handleKey(state, key, now) {
  const k = key.toLowerCase();
  if (state.screen === 'title' && (k === ' ' || k === 'enter')) {
    state.screen = 'play';
    return;
  }
  if (state.screen === 'profit' && (k === ' ' || k === 'enter')) {
    if (state.day >= 7) state.screen = 'gameover';
    else nextDay(state);
    return;
  }
  if (state.screen !== 'play') return;
  if (k === 'escape') {
    state.selectedSlot = -1;
    return;
  }
  if (k === ' ') {
    const err = startDay(state);
    if (err) flash(state, err, now);
    return;
  }
  if (k === 'p') {
    setPrice(state, Math.max(MIN_PRICE, state.price - 1));
    return;
  }
  if (k === 'o') {
    setPrice(state, Math.min(MAX_PRICE, state.price + 1));
    return;
  }
  const digit = Number(k);
  if (digit >= 1 && digit <= BUILD_ORDER.length && state.selectedSlot >= 0) {
    const err = buildOnSlot(state, state.selectedSlot, BUILD_ORDER[digit - 1]);
    if (err) flash(state, err, now);
  }
}
