// Harbor Noodle Tycoon — customers: spawn, walk in, queue, sit, eat, pay,
// leave. Each customer is a tiny state machine; seats are claimed with an
// owner id and a time-to-live so nobody can ever get stuck in a chair.
import { conversionRate, forecastDay, seatCapacityPerDay, stallCapacityPerDay } from './economy.js';

export const CUSTOMER_PHASES = ['arriving', 'queuing', 'seated', 'eating', 'leaving', 'gone'];

let nextCustomerId = 1;

export function resetCustomerIds() {
  nextCustomerId = 1;
}

function randomColor(rand) {
  const palette = ['#e8b04b', '#7fb069', '#e07a5f', '#6a8caf', '#b07fc9', '#d97b9c', '#5fb8a6'];
  return palette[Math.floor(rand() * palette.length)];
}

// A seeded RNG so screenshot presets are reproducible.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function spawnCustomer(rand, x, y) {
  return {
    id: nextCustomerId++,
    x,
    y,
    homeX: x,
    homeY: y,
    targetX: x,
    targetY: y,
    phase: 'arriving',
    color: randomColor(rand),
    speed: 85 + rand() * 55,
    seatIndex: -1,
    eatTimer: 0,
    waitTimer: 0,
    paid: 0,
    mood: 'happy',
  };
}

// Seats are just numbered chairs on the plot; a seat holds the id of the
// customer sitting in it (or -1) plus a TTL that forces checkout.
export function makeSeats(count) {
  return Array.from({ length: count }, () => ({ ownerId: -1, ttl: 0 }));
}

export function freeSeatIndex(seats) {
  return seats.findIndex((s) => s.ownerId === -1);
}

export function claimSeat(seats, index, customerId, ttlSeconds) {
  if (index < 0 || index >= seats.length) return false;
  if (seats[index].ownerId !== -1) return false;
  seats[index].ownerId = customerId;
  seats[index].ttl = ttlSeconds;
  return true;
}

export function releaseSeat(seats, customerId) {
  for (const seat of seats) {
    if (seat.ownerId === customerId) {
      seat.ownerId = -1;
      seat.ttl = 0;
    }
  }
}

// One tick of the lunch rush. `flow` carries the day's plan (from
// forecastDay) and the live counters the caller owns. Returns nothing;
// it mutates `customers`, `seats` and `flow` in place.
export function updateCustomers(dt, customers, seats, flow, state, rand) {
  // Spawn the next passer-by while the day still expects more. Each
  // passer rolls the conversion rate: buyers walk to the door, everyone
  // else just strolls past and is never counted as a lost sale.
  flow.spawnTimer -= dt;
  if (flow.spawned < flow.passers && flow.spawnTimer <= 0) {
    flow.spawnTimer = flow.spawnInterval;
    flow.spawned += 1;
    const laneY = 610 + rand() * 40;
    const c = spawnCustomer(rand, -30, laneY);
    if (rand() < flow.conversion) {
      flow.want += 1;
      customers.push(c);
    } else {
      c.phase = 'leaving';
      c.targetX = 1330;
      customers.push(c);
    }
  }

  for (const c of customers) {
    if (c.phase === 'gone') continue;
    if (c.phase === 'arriving') {
      c.targetX = 640;
      moveToward(c, c.targetX, c.targetY, dt);
      if (Math.abs(c.x - c.targetX) < 8) {
        // Decide at the door: sit down if a seat and a bowl are free.
        const seat = freeSeatIndex(seats);
        // One admission counter: a seated customer already owns a bowl,
        // whether they have paid for it yet or not.
        const bowlLeft = flow.seatedCount < flow.serveCap;
        if (seat >= 0 && bowlLeft) {
          c.phase = 'queuing';
          c.seatIndex = seat;
          claimSeat(seats, seat, c.id, 30);
          flow.seatedCount += 1;
          c.targetX = seatPosition(seat).x;
          c.targetY = seatPosition(seat).y;
        } else {
          c.phase = 'leaving';
          c.mood = 'angry';
          if (seat < 0) flow.lostSeats += 1;
          else flow.lostQueue += 1;
        }
      }
    } else if (c.phase === 'queuing') {
      moveToward(c, c.targetX, c.targetY, dt);
      if (Math.abs(c.x - c.targetX) < 6 && Math.abs(c.y - c.targetY) < 6) {
        c.phase = 'seated';
        c.eatTimer = 2 + rand() * 2;
      }
    } else if (c.phase === 'seated') {
      c.eatTimer -= dt;
      if (c.eatTimer <= 0) {
        c.phase = 'eating';
        c.eatTimer = 2 + rand() * 1.5;
      }
    } else if (c.phase === 'eating') {
      c.eatTimer -= dt;
      if (c.eatTimer <= 0) {
        // Pay at the table: the bowl is served, cash changes hands now.
        c.paid = state.price;
        flow.served += 1;
        flow.coins.push({ x: c.x, y: c.y - 26, amount: c.paid, life: 1.2 });
        releaseSeat(seats, c.id);
        c.phase = 'leaving';
        c.targetX = 1330;
      }
    } else if (c.phase === 'leaving') {
      moveToward(c, c.targetX, c.targetY, dt);
      if (c.x > 1300 || c.x < -40) c.phase = 'gone';
    }
  }

  // Seat TTLs tick down; an expired seat is freed even if its owner stalls.
  // The evicted customer leaves hungry: one more lost bowl, counted once,
  // here — never again at day end (they are already 'leaving' by then).
  for (const seat of seats) {
    if (seat.ownerId !== -1) {
      seat.ttl -= dt;
      if (seat.ttl <= 0) {
        const owner = customers.find((c) => c.id === seat.ownerId);
        if (owner && (owner.phase === 'seated' || owner.phase === 'eating' || owner.phase === 'queuing')) {
          owner.phase = 'leaving';
          owner.targetX = 1330;
          flow.lostQueue += 1;
        }
        seat.ownerId = -1;
        seat.ttl = 0;
      }
    }
  }

  // Floating coin texts fade out.
  for (const coin of flow.coins) coin.life -= dt;
  flow.coins = flow.coins.filter((coin) => coin.life > 0);
}

function moveToward(c, tx, ty, dt) {
  const dx = tx - c.x;
  const dy = ty - c.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return;
  const step = Math.min(dist, c.speed * dt);
  c.x += (dx / dist) * step;
  c.y += (dy / dist) * step;
}

// Chairs sit in two rows in front of the stalls; index -> canvas position.
export function seatPosition(index) {
  const row = Math.floor(index / 6);
  const col = index % 6;
  return { x: 330 + col * 105, y: 470 + row * 62 };
}

// Build the day's flow plan from the forecast: how many passers to spawn,
// how fast, and the hard cap on bowls the stalls can serve.
export function planDayFlow(day, plots, price, satisfaction) {
  const forecast = forecastDay(day, plots, price, satisfaction);
  const serveCap = Math.min(forecast.served, stallCapacityPerDay(plots), seatCapacityPerDay(plots));
  return {
    passers: forecast.passers,
    spawned: 0,
    want: 0, // runtime count of buyers (rolled per passer at spawn)
    conversion: conversionRate(price, plots),
    served: 0,
    seatedCount: 0,
    lostSeats: 0,
    lostQueue: 0,
    serveCap: Math.max(0, serveCap),
    spawnInterval: Math.max(0.4, 40 / Math.max(1, forecast.passers)),
    spawnTimer: 0.5,
    coins: [],
  };
}
