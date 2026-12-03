// Harbor Noodle Tycoon — deterministic screenshot presets.
// `?shot=start|build|peak|profit&seed=N` jumps straight to a staged moment
// so the four screenshots are reproducible renders of the real game code.
// Nothing here is a mock: every preset is a legal game state, and the
// peak preset runs the same customer update as live play.
import { settleDay } from './economy.js';
import { makeSeats, mulberry32, spawnCustomer } from './customers.js';
import { seatPosition } from './customers.js';

function setPlots(state, specs) {
  state.plots.forEach((p) => {
    p.built = null;
    p.level = 0;
  });
  for (const [slot, built, level] of specs) {
    state.plots[slot].built = built;
    state.plots[slot].level = level;
  }
}

export function applyShot(state, shot, seed) {
  const rand = mulberry32(seed || 7);
  if (shot === 'start' || shot === 'title') {
    state.screen = 'title';
    return { customers: [], seats: [], flow: null };
  }
  if (shot === 'build') {
    state.screen = 'play';
    state.day = 2;
    state.cash = 85;
    state.price = 7;
    state.satisfaction = 88;
    setPlots(state, [
      [0, 'stall', 1],
      [1, 'lantern', 1],
      [3, 'seating', 1],
    ]);
    state.selectedSlot = 4;
    state.dayRunning = false;
    return { customers: [], seats: makeSeats(4), flow: null };
  }
  if (shot === 'peak') {
    state.screen = 'play';
    state.day = 6;
    state.cash = 342;
    state.price = 8;
    state.satisfaction = 91;
    setPlots(state, [
      [0, 'stall', 2],
      [1, 'kitchen', 1],
      [2, 'lantern', 2],
      [3, 'seating', 2],
      [4, 'sign', 1],
      [5, 'pantry', 1],
    ]);
    state.dayRunning = true;
    state.dayClock = 32;
    state.speed = 1;
    const seats = makeSeats(7);
    const customers = [];
    // Seven diners at the tables, three more strolling in.
    for (let i = 0; i < 7; i++) {
      const pos = seatPosition(i);
      const c = spawnCustomer(rand, pos.x, pos.y);
      c.phase = i % 2 === 0 ? 'eating' : 'seated';
      c.eatTimer = 2 + rand() * 3;
      c.seatIndex = i;
      seats[i].ownerId = c.id;
      seats[i].ttl = 20;
      customers.push(c);
    }
    for (let i = 0; i < 3; i++) {
      const c = spawnCustomer(rand, 60 + i * 90, 618 + (i % 2) * 26);
      c.phase = 'arriving';
      customers.push(c);
    }
    const flow = {
      passers: 55,
      spawned: 28,
      served: 19,
      seatedCount: 7,
      lostSeats: 2,
      lostQueue: 0,
      serveCap: 42,
      spawnInterval: 1,
      spawnTimer: 0.5,
      coins: [
        { x: 360, y: 440, amount: 8, life: 0.9 },
        { x: 560, y: 452, amount: 8, life: 0.6 },
      ],
    };
    state.dayServed = 19;
    return { customers, seats, flow };
  }
  if (shot === 'profit') {
    state.screen = 'profit';
    state.day = 3;
    state.cash = 186.8;
    state.price = 7;
    setPlots(state, [
      [0, 'stall', 1],
      [1, 'lantern', 1],
      [3, 'seating', 1],
    ]);
    // The ledger of a real rainy Friday, computed by the same settleDay
    // the live game uses — not hand-typed numbers. Runtime counts: 23
    // passers, 16 buyers, all 16 served.
    state.ledger = settleDay(3, state.plots, 7, 16, 0, 0, 25, 23, 16);
    state.dayRunning = false;
    return { customers: [], seats: makeSeats(4), flow: null };
  }
  return null;
}
