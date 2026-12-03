// Harbor Noodle Tycoon — building catalogue, weather and economy constants.
// Every number here is a design decision: costs gate the early game, upgrades
// trade cash now for capacity later, and demand moves with weather + weekday.
export const START_CASH = 120;
export const PLOT_SLOTS = 6;
export const MAX_LEVEL = 3;
export const DAY_LENGTH_SECONDS = 60;
export const BASE_BOWL_PRICE = 7;
export const MIN_PRICE = 4;
export const MAX_PRICE = 12;
export const BASE_INGREDIENT_COST = 2.2;

// One entry per buildable type. `levels[i]` describes level i+1.
// capacity: bowls a stall can serve per day (0 = not a serving building).
// seats: chairs the building adds. attract: extra foot traffic (fraction).
// priceTolerance: dollars of extra price customers accept. ingredientCut:
// fraction taken off the per-bowl ingredient cost.
export const BUILDINGS = {
  stall: {
    id: 'stall',
    name: 'Noodle Stall',
    short: '面摊',
    buildCost: 65,
    upgradeCost: [55, 110],
    wage: [12, 22, 36],
    capacity: [20, 34, 50],
    seats: 0,
    attract: 0,
    priceTolerance: 0,
    ingredientCut: 0,
    color: '#e07840',
    blurb: 'Serves bowls. No stall, no sales.',
  },
  kitchen: {
    id: 'kitchen',
    name: 'Kitchen',
    short: '厨房',
    buildCost: 150,
    upgradeCost: [120, 240],
    wage: [15, 22, 30],
    capacityMult: [1.25, 1.5, 1.8],
    seats: 0,
    attract: 0,
    priceTolerance: 0,
    ingredientCut: [0, 0.05, 0.1],
    color: '#7a5c3e',
    blurb: 'Boosts every stall, cuts waste.',
  },
  seating: {
    id: 'seating',
    name: 'Seating',
    short: '座位区',
    buildCost: 35,
    upgradeCost: [45, 90],
    wage: [0, 0, 0],
    capacity: [0, 0, 0],
    seats: [4, 7, 11],
    attract: 0,
    priceTolerance: 0,
    ingredientCut: 0,
    color: '#4a7a5c',
    blurb: 'Chairs. No seat, no sale.',
  },
  lantern: {
    id: 'lantern',
    name: 'Lanterns',
    short: '灯笼',
    buildCost: 25,
    upgradeCost: [30, 60],
    wage: [0, 0, 0],
    capacity: [0, 0, 0],
    seats: 0,
    attract: [0.06, 0.12, 0.2],
    satisfaction: [4, 8, 12],
    priceTolerance: 0,
    ingredientCut: 0,
    color: '#d8a03c',
    blurb: 'Warm light pulls the crowd in.',
  },
  sign: {
    id: 'sign',
    name: 'Signboard',
    short: '招牌',
    buildCost: 45,
    upgradeCost: [55, 110],
    wage: [0, 0, 0],
    capacity: [0, 0, 0],
    seats: 0,
    attract: [0.1, 0.18, 0.28],
    priceTolerance: [0.5, 1.0, 1.5],
    ingredientCut: 0,
    color: '#c65a6e',
    blurb: 'A big sign lets you charge more.',
  },
  pantry: {
    id: 'pantry',
    name: 'Pantry',
    short: '仓库',
    buildCost: 60,
    upgradeCost: [70, 140],
    wage: [0, 0, 0],
    capacity: [0, 0, 0],
    seats: 0,
    attract: 0,
    priceTolerance: 0,
    ingredientCost: [1.9, 1.6, 1.35],
    color: '#6e7f8a',
    blurb: 'Bulk buying cuts ingredient cost.',
  },
};

export const BUILD_ORDER = ['stall', 'kitchen', 'seating', 'lantern', 'sign', 'pantry'];

export const WEATHERS = {
  sunny: { id: 'sunny', name: 'Sunny', mult: 1.0, color: '#ffd76a' },
  rainy: { id: 'rainy', name: 'Rainy', mult: 0.7, color: '#7fa8c9' },
  foggy: { id: 'foggy', name: 'Foggy', mult: 0.85, color: '#aab4bd' },
};

// Monday = 0. Day 1 is a Monday.
export const WEEKDAYS = [
  { name: 'Mon', mult: 0.8 },
  { name: 'Tue', mult: 0.9 },
  { name: 'Wed', mult: 0.95 },
  { name: 'Thu', mult: 1.0 },
  { name: 'Fri', mult: 1.3 },
  { name: 'Sat', mult: 1.45 },
  { name: 'Sun', mult: 1.1 },
];

export const SEAT_TURNS_PER_DAY = 5;
export const MAX_SATISFACTION = 100;
export const MIN_SATISFACTION = 20;

// Deterministic weather rotation so every run reads the same and the
// screenshots are reproducible: sunny, foggy, rainy, sunny, sunny, rainy...
export const WEATHER_ROTATION = ['sunny', 'foggy', 'rainy', 'sunny', 'sunny', 'rainy', 'foggy'];

export function weatherForDay(day) {
  return WEATHER_ROTATION[(day - 1) % WEATHER_ROTATION.length];
}

export function weekdayForDay(day) {
  return WEEKDAYS[(day - 1) % 7];
}
