// Harbor Noodle Tycoon — entry point: canvas setup, the game loop, the day
// clock, and wiring input to state. All rules live in economy.js, all
// drawing in render.js, all customers in customers.js; this file only
// connects them and keeps time.
import { DAY_LENGTH_SECONDS } from './config.js';
import { planDayFlow, resetCustomerIds, updateCustomers, makeSeats } from './customers.js';
import { settleDay, totalSeats } from './economy.js';
import { handleClick, handleKey } from './input.js';
import { finishDay, newGameState } from './state.js';
import { applyShot } from './shots.js';
import { render, VIEW_H, VIEW_W } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = VIEW_W * dpr;
  canvas.height = VIEW_H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

let state = newGameState();
let customers = [];
let seats = [];
let flow = null;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  resetCustomerIds();
  const seed = Number(params.get('seed') || 7);
  const staged = applyShot(state, shot, seed);
  if (staged) {
    customers = staged.customers;
    seats = staged.seats;
    flow = staged.flow;
  }
}

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

function toGameCoords(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * VIEW_W,
    y: ((event.clientY - rect.top) / rect.height) * VIEW_H,
  };
}

canvas.addEventListener('click', (event) => {
  const { x, y } = toGameCoords(event);
  const before = state.screen;
  handleClick(state, x, y, clockSeconds);
  if (state.restartRequested) {
    state = newGameState();
    customers = [];
    seats = [];
    flow = null;
    state.screen = 'play';
  }
  if (state.screen !== before) announce(`Screen: ${state.screen}. Day ${state.day}, cash $${state.cash}.`);
  if (state.dayRunning && !flow) {
    flow = planDayFlow(state.day, state.plots, state.price, state.satisfaction);
    seats = makeSeats(totalSeats(state.plots));
    customers = [];
  }
});

window.addEventListener('keydown', (event) => {
  if (event.key === ' ' || event.key === 'Enter') event.preventDefault();
  handleKey(state, event.key, clockSeconds);
  if (state.restartRequested) {
    state = newGameState();
    customers = [];
    seats = [];
    flow = null;
    state.screen = 'play';
  }
  if (state.dayRunning && !flow) {
    flow = planDayFlow(state.day, state.plots, state.price, state.satisfaction);
    seats = makeSeats(totalSeats(state.plots));
    customers = [];
  }
});

let lastTime = performance.now();
let clockSeconds = 0;

function frame(now) {
  const rawDt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  clockSeconds += rawDt;

  if (state.dayRunning && flow) {
    const dt = rawDt * state.speed;
    state.dayClock += dt;
    updateCustomers(dt, customers, seats, flow, state, Math.random);
    state.dayServed = flow.served;
    state.dayLostSeats = flow.lostSeats;
    state.dayLostQueue = flow.lostQueue;
    if (state.dayClock >= DAY_LENGTH_SECONDS) {
      // Day's end: anyone still mid-meal never paid for a bowl — count
      // them as lost bowls exactly once, then send them home. Nobody stays
      // seated overnight (their seat TTL would free them anyway).
      let unpaid = 0;
      for (const c of customers) {
        if (c.phase === 'seated' || c.phase === 'eating' || c.phase === 'queuing') {
          unpaid += 1;
          c.phase = 'leaving';
          c.targetX = 1330;
        }
      }
      flow.lostQueue += unpaid;
      const ledger = settleDay(
        state.day,
        state.plots,
        state.price,
        flow.served,
        flow.lostSeats,
        flow.lostQueue,
        state.upgradeSpendToday,
        flow.spawned,
        flow.want,
      );
      customers = [];
      flow = null;
      finishDay(state, ledger);
      announce(`Day ${ledger.day} over. Net ${ledger.net >= 0 ? 'profit' : 'loss'} $${Math.abs(ledger.net).toFixed(2)}. Cash $${state.cash}.`);
    }
  }

  // Rebuild seats whenever the building set changed between days.
  if (!state.dayRunning && seats.length !== totalSeats(state.plots)) {
    seats = makeSeats(totalSeats(state.plots));
  }

  render(ctx, state, customers, flow, clockSeconds);
  requestAnimationFrame(frame);
}

announce('Harbor Noodle Tycoon. Title screen. Press Start to play.');
requestAnimationFrame(frame);
