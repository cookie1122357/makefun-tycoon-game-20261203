// Harbor Noodle Tycoon — everything the player sees, drawn on one canvas.
// The renderer owns no game logic: it reads state + customers + flow and
// draws them, and it records every clickable rectangle into `hitZones`
// so input.js can answer "what did the player click?" from the same list.
import { BUILDINGS, BUILD_ORDER, WEATHERS, weatherForDay, weekdayForDay } from './config.js';
import {
  conversionRate,
  expectedPassers,
  forecastDay,
  ingredientCostPerBowl,
  rentForDay,
  seatCapacityPerDay,
  stallCapacityPerDay,
  totalSeats,
  totalWages,
} from './economy.js';
import { seatPosition } from './customers.js';
import { builtCount, todaysFixedCosts } from './state.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;

export const SLOT_RECTS = [
  { x: 90, y: 150, w: 340, h: 170 },
  { x: 470, y: 150, w: 340, h: 170 },
  { x: 850, y: 150, w: 340, h: 170 },
  { x: 90, y: 350, w: 340, h: 170 },
  { x: 470, y: 350, w: 340, h: 170 },
  { x: 850, y: 350, w: 340, h: 170 },
];

export let hitZones = [];

function zone(id, x, y, w, h, label) {
  hitZones.push({ id, x, y, w, h, label });
}

function money(n) {
  const sign = n < 0 ? '-$' : '$';
  return `${sign}${Math.abs(n).toFixed(2)}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function button(ctx, id, x, y, w, h, label, enabled, accent) {
  ctx.fillStyle = enabled ? (accent || '#2e6f5e') : '#555c63';
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  zone(id, x, y, w, h, label);
}

function drawSkyAndSea(ctx, state, time) {
  // Night harbor: deep blue sky, a moon, a strip of sea with bobbing boats.
  const sky = ctx.createLinearGradient(0, 0, 0, 240);
  sky.addColorStop(0, '#0e1a33');
  sky.addColorStop(1, '#274b63');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, 240);
  ctx.fillStyle = '#0d2438';
  ctx.fillRect(0, 96, VIEW_W, 54);
  // The moon hangs over the water, below the HUD strip so it is never cut.
  // (Drawn after the sea so the water does not cover it.)
  ctx.fillStyle = '#f5e6b8';
  ctx.beginPath();
  ctx.arc(1120, 118, 30, 0, Math.PI * 2);
  ctx.fill();
  // Two little fishing boats rocking on the water.
  for (let i = 0; i < 2; i++) {
    const bx = 180 + i * 420 + Math.sin(time * 0.7 + i * 2) * 6;
    const by = 118 + Math.sin(time * 1.1 + i) * 3;
    ctx.fillStyle = '#5a3a28';
    ctx.beginPath();
    ctx.moveTo(bx - 42, by);
    ctx.lineTo(bx + 42, by);
    ctx.lineTo(bx + 28, by + 14);
    ctx.lineTo(bx - 28, by + 14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#8a6a4a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx, by - 26);
    ctx.stroke();
  }
  // Boardwalk planks.
  ctx.fillStyle = '#3d2c1e';
  ctx.fillRect(0, 150, VIEW_W, 400);
  ctx.strokeStyle = '#2c1f14';
  ctx.lineWidth = 2;
  for (let y = 170; y < 550; y += 28) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(VIEW_W, y);
    ctx.stroke();
  }
  // The street where customers stroll in.
  ctx.fillStyle = '#241a12';
  ctx.fillRect(0, 590, VIEW_W, 130);
  ctx.fillStyle = '#c9a86a';
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('HARBOR WALK  ·  customers stroll in from the left', 24, 612);
}

function drawBuilding(ctx, def, level, rect, time) {
  const { x, y, w, h } = rect;
  const cx = x + w / 2;
  ctx.save();
  if (def.id === 'stall') {
    // Striped awning, counter, steaming pot, and the cook behind it.
    ctx.fillStyle = '#7a2e2e';
    ctx.fillRect(x + 30, y + 18, w - 60, 26);
    ctx.fillStyle = '#f2e3c6';
    for (let i = 0; i < 5; i++) ctx.fillRect(x + 30 + i * 56, y + 18, 28, 26);
    ctx.fillStyle = '#8a5a34';
    ctx.fillRect(x + 40, y + 62, w - 80, 58);
    ctx.fillStyle = '#3c3c46';
    ctx.beginPath();
    ctx.arc(cx - 40, y + 52, 20, 0, Math.PI * 2);
    ctx.fill();
    // Steam curls.
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx - 40, y + 30 - Math.sin(time * 2) * 3, 8, Math.PI, 0);
    ctx.stroke();
    drawCook(ctx, cx + 70, y + 44, time);
  } else if (def.id === 'kitchen') {
    ctx.fillStyle = '#6e4a2f';
    ctx.fillRect(x + 40, y + 30, w - 80, 90);
    ctx.fillStyle = '#4a3220';
    ctx.fillRect(x + w - 90, y + 6, 26, 50);
    ctx.fillStyle = 'rgba(200,200,200,0.5)';
    ctx.beginPath();
    ctx.arc(x + w - 77, y - 2 - (time % 1.5) * 8, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd76a';
    ctx.fillRect(x + 60, y + 55, 44, 34);
    ctx.fillRect(x + 130, y + 55, 44, 34);
    drawCook(ctx, cx, y + 100, time);
  } else if (def.id === 'seating') {
    // Tables with umbrellas; chairs appear as customers sit down.
    for (let i = 0; i < 3; i++) {
      const tx = x + 70 + i * 100;
      ctx.fillStyle = '#c65a6e';
      ctx.beginPath();
      ctx.moveTo(tx - 46, y + 52);
      ctx.lineTo(tx + 46, y + 52);
      ctx.lineTo(tx, y + 18);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#7a2e2e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(tx, y + 52);
      ctx.lineTo(tx, y + 108);
      ctx.stroke();
      ctx.fillStyle = '#8a5a34';
      ctx.beginPath();
      ctx.ellipse(tx, y + 112, 34, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (def.id === 'lantern') {
    // A pole strung with glowing paper lanterns.
    ctx.strokeStyle = '#2c1f14';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x + 20, y + 130);
    ctx.lineTo(x + 20, y + 20);
    ctx.lineTo(x + w - 20, y + 20);
    ctx.lineTo(x + w - 20, y + 130);
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const lx = x + 70 + i * 62;
      const glow = 0.75 + 0.25 * Math.sin(time * 3 + i);
      ctx.fillStyle = `rgba(255, 190, 80, ${glow})`;
      ctx.beginPath();
      ctx.ellipse(lx, y + 62, 20, 26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a33d2e';
      ctx.fillRect(lx - 20, y + 40, 40, 6);
      ctx.fillRect(lx - 20, y + 78, 40, 6);
    }
  } else if (def.id === 'sign') {
    ctx.fillStyle = '#3a2c1e';
    ctx.fillRect(cx - 14, y + 60, 28, 70);
    ctx.fillStyle = '#c65a6e';
    roundRect(ctx, cx - 110, y + 8, 220, 62, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🍜 NOODLES', cx, y + 34);
    ctx.font = '13px sans-serif';
    ctx.fillText('hot · fresh · harbor', cx, y + 56);
  } else if (def.id === 'pantry') {
    ctx.fillStyle = '#6e7f8a';
    ctx.fillRect(x + 50, y + 60, 90, 60);
    ctx.fillRect(x + 160, y + 80, 90, 40);
    ctx.fillRect(x + 110, y + 30, 70, 40);
    ctx.strokeStyle = '#43525c';
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 50, y + 60, 90, 60);
    ctx.strokeRect(x + 160, y + 80, 90, 40);
    ctx.fillStyle = '#e8b04b';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FLOUR · BROTH', cx, y + 100);
  }
  // Level pips.
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < level ? '#ffd76a' : '#4a4a52';
    ctx.beginPath();
    ctx.arc(x + w - 34 + i * 16 - 16, y + h - 18, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCook(ctx, x, y, time) {
  const bob = Math.sin(time * 4) * 2;
  ctx.fillStyle = '#f2e3c6';
  ctx.beginPath();
  ctx.arc(x, y - 18 + bob, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillRect(x - 13, y - 34 + bob, 26, 10);
  ctx.fillStyle = '#4a7a5c';
  ctx.fillRect(x - 14, y - 4 + bob, 28, 26);
}

function drawCustomer(ctx, c, time) {
  const bob = c.phase === 'arriving' || c.phase === 'leaving' ? Math.sin(time * 10 + c.id) * 2 : 0;
  ctx.fillStyle = c.color;
  ctx.fillRect(c.x - 9, c.y - 22 + bob, 18, 24);
  ctx.fillStyle = '#f0c8a0';
  ctx.beginPath();
  ctx.arc(c.x, c.y - 30 + bob, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2c1f14';
  ctx.beginPath();
  ctx.arc(c.x, c.y - 33 + bob, 9, Math.PI, 0);
  ctx.fill();
  if (c.phase === 'eating' || c.phase === 'seated') {
    // A bowl on the table in front of them.
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(c.x + 14, c.y - 8, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e07840';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(c.x + 14, c.y - 10, 5, 0, Math.PI);
    ctx.stroke();
  }
  if (c.mood === 'angry') {
    ctx.fillStyle = '#ff5a4a';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', c.x, c.y - 44 + bob);
  }
}

function drawCoinFloats(ctx, coins) {
  ctx.textAlign = 'center';
  for (const coin of coins) {
    ctx.globalAlpha = Math.max(0, Math.min(1, coin.life));
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(coin.x, coin.y - (1.2 - coin.life) * 30, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7a5a10';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText('$', coin.x, coin.y - (1.2 - coin.life) * 30 + 4);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(`+$${coin.amount}`, coin.x, coin.y - 24 - (1.2 - coin.life) * 30);
  }
  ctx.globalAlpha = 1;
}

function drawHud(ctx, state, flow) {
  ctx.fillStyle = '#101c2e';
  ctx.fillRect(0, 0, VIEW_W, 64);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('🍜 Harbor Noodle Tycoon', 20, 40);
  const weather = WEATHERS[weatherForDay(state.day)];
  const weekday = weekdayForDay(state.day);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText(`Day ${state.day} · ${weekday.name} · ${weather.name}`, 330, 40);
  ctx.fillStyle = money(state.cash).startsWith('-') ? '#ff8a7a' : '#8affc1';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(money(state.cash), 560, 40);
  // Price stepper.
  ctx.fillStyle = '#c9d4de';
  ctx.font = '15px sans-serif';
  ctx.fillText('Bowl price', 700, 26);
  button(ctx, 'price-down', 700, 34, 26, 24, '−', state.price > 4);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`$${state.price}`, 762, 47);
  button(ctx, 'price-up', 784, 34, 26, 24, '+', state.price < 12);
  // Satisfaction bar.
  ctx.fillStyle = '#c9d4de';
  ctx.textAlign = 'left';
  ctx.font = '15px sans-serif';
  ctx.fillText('Happy', 840, 26);
  ctx.fillStyle = '#333d47';
  ctx.fillRect(840, 32, 120, 12);
  ctx.fillStyle = state.satisfaction > 60 ? '#8affc1' : '#ffb04a';
  ctx.fillRect(840, 32, 120 * (state.satisfaction / 100), 12);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText(`${state.satisfaction}%`, 966, 44);
  if (state.dayRunning) {
    const pct = Math.min(1, state.dayClock / 60);
    ctx.fillStyle = '#333d47';
    ctx.fillRect(1040, 32, 110, 12);
    ctx.fillStyle = '#7fb8ff';
    ctx.fillRect(1040, 32, 110 * pct, 12);
    ctx.fillStyle = '#c9d4de';
    ctx.font = '13px sans-serif';
    ctx.fillText('Day progress', 1040, 26);
    button(ctx, 'speed', 1160, 26, 100, 30, state.speed === 1 ? 'Speed ×1' : 'Speed ×3', true, '#3a5a8a');
  } else {
    const ready = state.plots.some((p) => p.built === 'stall') && state.plots.some((p) => p.built === 'seating');
    button(ctx, 'start-day', 1060, 18, 200, 34, '▶ Start Day', ready, '#2e6f5e');
  }
}

function drawSlots(ctx, state, time) {
  for (let i = 0; i < SLOT_RECTS.length; i++) {
    const rect = SLOT_RECTS[i];
    const plot = state.plots[i];
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
    ctx.fill();
    ctx.strokeStyle = state.selectedSlot === i ? '#ffd76a' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = state.selectedSlot === i ? 3 : 1.5;
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
    ctx.stroke();
    if (plot.built) {
      const def = BUILDINGS[plot.built];
      drawBuilding(ctx, def, plot.level, rect, time);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${def.name} · Lv${plot.level}`, rect.x + 14, rect.y + rect.h - 34);
      if (!state.dayRunning) {
        button(ctx, `upgrade-${i}`, rect.x + rect.w - 108, rect.y + rect.h - 52, 96, 26,
          plot.level >= 3 ? 'MAX' : `Upgrade $${def.upgradeCost[plot.level - 1]}`,
          plot.level < 3 && state.cash >= def.upgradeCost[plot.level - 1]);
      }
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.font = 'bold 34px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('+', rect.x + rect.w / 2, rect.y + 78);
      ctx.font = '15px sans-serif';
      ctx.fillText('Empty plot — click to build', rect.x + rect.w / 2, rect.y + 108);
    }
    zone(`slot-${i}`, rect.x, rect.y, rect.w, rect.h, `Plot ${i + 1}`);
  }
}

function drawForecastBar(ctx, state) {
  const forecast = forecastDay(state.day, state.plots, state.price, state.satisfaction);
  const seats = totalSeats(state.plots);
  const stallCap = stallCapacityPerDay(state.plots);
  const seatCap = seatCapacityPerDay(state.plots);
  ctx.fillStyle = '#101c2e';
  ctx.fillRect(0, 548, VIEW_W, 42);
  ctx.fillStyle = '#c9d4de';
  ctx.font = '15px sans-serif';
  ctx.textAlign = 'left';
  const fixed = todaysFixedCosts(state);
  ctx.fillText(
    `Today's forecast: ~${forecast.passers} passers · ${forecast.want} want a bowl · you can serve ${forecast.served} ` +
    `(seats ${seats} → ${seatCap}/day, stalls → ${stallCap}/day) · rent ${money(fixed.rent)} · wages ${money(fixed.wages)} · conversion ${(conversionRate(state.price, state.plots) * 100).toFixed(0)}%`,
    20, 575,
  );
}

function drawBuildMenu(ctx, state) {
  const rect = { x: 340, y: 110, w: 600, h: 500 };
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#1b2a3d';
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 14);
  ctx.fill();
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 2;
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 14);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Build on Plot ${state.selectedSlot + 1}`, rect.x + 24, rect.y + 40);
  button(ctx, 'close-menu', rect.x + rect.w - 120, rect.y + 16, 96, 30, '✕ Close', true, '#5a3a3a');
  let y = rect.y + 62;
  for (const id of BUILD_ORDER) {
    const def = BUILDINGS[id];
    const afford = state.cash >= def.buildCost;
    ctx.fillStyle = afford ? '#24344a' : '#20262e';
    roundRect(ctx, rect.x + 20, y, rect.w - 40, 58, 8);
    ctx.fill();
    ctx.fillStyle = def.color;
    ctx.fillRect(rect.x + 32, y + 12, 14, 34);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(`${def.name} — $${def.buildCost}`, rect.x + 58, y + 24);
    ctx.fillStyle = '#c9d4de';
    ctx.font = '14px sans-serif';
    ctx.fillText(def.blurb, rect.x + 58, y + 44);
    button(ctx, `build-${id}`, rect.x + rect.w - 130, y + 12, 96, 34, afford ? 'Build' : 'Too poor', afford);
    y += 64;
  }
  ctx.fillStyle = '#c9d4de';
  ctx.font = '14px sans-serif';
  ctx.fillText('Tip: a stall and seating are the minimum to open. Lanterns and a sign pull more passers-by;', rect.x + 24, y + 8);
  ctx.fillText('a kitchen and pantry make every bowl cheaper to serve.', rect.x + 24, y + 28);
}

function drawTitle(ctx, state, time) {
  drawSkyAndSea(ctx, state, time);
  ctx.fillStyle = 'rgba(10,16,28,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 58px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HARBOR NOODLE', 640, 210);
  ctx.fillText('TYCOON', 640, 278);
  ctx.fillStyle = '#fff';
  ctx.font = '20px sans-serif';
  ctx.fillText('Build a noodle empire on the night-market pier — one bowl at a time.', 640, 322);
  ctx.fillStyle = '#c9d4de';
  ctx.font = '16px sans-serif';
  ctx.fillText('Start with $120 · build stalls, seats, kitchens and lanterns · set your price', 640, 356);
  ctx.fillText('Weather and the weekday move the crowds · mind the rent, or go broke by Day 7.', 640, 382);
  button(ctx, 'title-start', 540, 420, 200, 52, '▶ Start Cooking', true, '#2e6f5e');
  ctx.fillStyle = '#8a97a5';
  ctx.font = '14px sans-serif';
  ctx.fillText('Mouse to build · Space to start the day · 1–6 to build · P price down · O price up', 640, 510);
  ctx.fillText('An original game: Harbor Noodle Tycoon. No assets borrowed, no network needed.', 640, 536);
  // A little stall silhouette for flavor.
  drawBuilding(ctx, BUILDINGS.stall, 1, { x: 470, y: 560, w: 340, h: 130 }, time);
}

function drawProfit(ctx, state) {
  drawSkyAndSea(ctx, state, 0);
  ctx.fillStyle = 'rgba(10,16,28,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const L = state.ledger;
  const rect = { x: 340, y: 84, w: 600, h: 560 };
  ctx.fillStyle = '#1b2a3d';
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 14);
  ctx.fill();
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 2;
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 14);
  ctx.stroke();
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Day ${L.day} — Profit & Loss`, rect.x + 28, rect.y + 46);
  ctx.fillStyle = '#c9d4de';
  ctx.font = '15px sans-serif';
  ctx.fillText(`${L.weekday} · ${WEATHERS[L.weather].name} · bowl $${state.price} · ingredient ${money(L.ingredientUnit)}/bowl`,
    rect.x + 28, rect.y + 72);
  const rows = [
    ['Revenue', L.revenue, true],
    ['Ingredients', -L.ingredients, false],
    ['Wages', -L.wages, false],
    ['Rent', -L.rent, false],
    ['Upgrades & building (already paid)', -L.upgradeSpend, false],
  ];
  let y = rect.y + 116;
  for (const [label, value, positive] of rows) {
    ctx.fillStyle = '#fff';
    ctx.font = '17px sans-serif';
    ctx.fillText(label, rect.x + 28, y);
    ctx.fillStyle = positive ? '#8affc1' : '#ffb04a';
    ctx.textAlign = 'right';
    ctx.fillText(money(value), rect.x + rect.w - 28, y);
    ctx.textAlign = 'left';
    y += 34;
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.beginPath();
  ctx.moveTo(rect.x + 28, y - 12);
  ctx.lineTo(rect.x + rect.w - 28, y - 12);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('Net profit', rect.x + 28, y + 16);
  ctx.fillStyle = L.net >= 0 ? '#8affc1' : '#ff8a7a';
  ctx.textAlign = 'right';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(money(L.net), rect.x + rect.w - 28, y + 16);
  ctx.textAlign = 'left';
  y += 52;
  ctx.fillStyle = '#c9d4de';
  ctx.font = '16px sans-serif';
  ctx.fillText(`Customers: ${L.passers} passers · ${L.served} served · ${L.lost} walked away ` +
    `(no seat ${L.lostSeats} · no bowl ${L.lostQueue})`, rect.x + 28, y);
  y += 28;
  ctx.fillText(`Satisfaction: ${L.satisfaction}% — tomorrow's crowd moves with it.`, rect.x + 28, y);
  y += 28;
  const nextWeather = WEATHERS[weatherForDay(state.day + 1)];
  const nextWeek = weekdayForDay(state.day + 1);
  ctx.fillText(`Tomorrow: Day ${state.day + 1} · ${nextWeek.name} · ${nextWeather.name} ` +
    `· forecast ~${expectedPassers(state.day + 1, state.plots, L.satisfaction)} passers`, rect.x + 28, y);
  y += 28;
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText(`Cash now: ${money(state.cash)}`, rect.x + 28, y);
  button(ctx, 'next-day', rect.x + rect.w / 2 - 110, rect.y + rect.h - 64, 220, 44,
    state.day >= 7 ? 'Finish — See Results' : `▶ Start Day ${state.day + 1}`, true, '#2e6f5e');
}

export function drawGameOver(ctx, state) {
  drawSkyAndSea(ctx, state, 0);
  ctx.fillStyle = 'rgba(10,16,28,0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 40px sans-serif';
  ctx.textAlign = 'center';
  const broke = state.cash < 0;
  ctx.fillText(broke ? 'The pier goes quiet…' : 'A noodle empire!', 640, 240);
  ctx.fillStyle = '#fff';
  ctx.font = '20px sans-serif';
  ctx.fillText(broke
    ? `Day ${state.day}: the cash ran out. The lanterns dim over Harbor Noodle Tycoon.`
    : `7 days on the pier: ${state.totalCustomers} bowls served, ${money(state.totalEarned)} earned in all.`,
  640, 290);
  ctx.fillStyle = '#c9d4de';
  ctx.font = '17px sans-serif';
  ctx.fillText(`Final cash: ${money(state.cash)} · best day profit: ${money(Math.max(...state.history.map((h) => h.net)))}`, 640, 330);
  button(ctx, 'play-again', 540, 380, 200, 48, '↻ Play Again', true, '#2e6f5e');
}

// The one entry point the main loop calls every frame.
export function render(ctx, state, customers, flow, time) {
  hitZones = [];
  if (state.screen === 'title') {
    drawTitle(ctx, state, time);
    return;
  }
  if (state.screen === 'profit') {
    if (state.day >= 7 && state.cash < 0) drawGameOver(ctx, state);
    else drawProfit(ctx, state);
    return;
  }
  if (state.screen === 'gameover') {
    drawGameOver(ctx, state);
    return;
  }
  drawSkyAndSea(ctx, state, time);
  drawSlots(ctx, state, time);
  // Chairs: empty ones drawn faintly so the seating reads at a glance.
  const seats = totalSeats(state.plots);
  for (let i = 0; i < seats; i++) {
    const pos = seatPosition(i);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 12, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const c of customers) {
    if (c.phase !== 'gone') drawCustomer(ctx, c, time);
  }
  if (flow) drawCoinFloats(ctx, flow.coins);
  drawForecastBar(ctx, state);
  drawHud(ctx, state, flow);
  if (state.selectedSlot >= 0) drawBuildMenu(ctx, state);
  if (state.message && time < state.messageUntil) {
    ctx.fillStyle = 'rgba(16,28,46,0.92)';
    roundRect(ctx, 390, 66, 500, 36, 8);
    ctx.fill();
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.message, 640, 89);
  }
}

export { money };
