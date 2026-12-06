export const ACCOUNTS = {
  abror: { name: "Abror", password: "123", color: "#ef4444" },
  davlat: { name: "Davlat", password: "123", color: "#22c55e" },
  khasan: { name: "Khasan", password: "123", color: "#3b82f6" },
  anvar: { name: "Anvar", password: "123", color: "#eab308" },
  bahrombek: { name: "Bahrombek", password: "123", color: "#a855f7" }
};

export const ITEMS = {
  axe:        { id: "axe",        type: "tool",  icon: "axe" },
  shovel:     { id: "shovel",     type: "tool",  icon: "shovel" },
  leveler:    { id: "leveler",    type: "tool",  icon: "leveler" },
  boom:       { id: "boom",       type: "boom",  icon: "boom" },
  wood:       { id: "wood",       type: "mat",   icon: "wood" },
  stone:      { id: "stone",      type: "mat",   icon: "stone" },
  seed:       { id: "seed",       type: "seed",  icon: "seed" },
  crop:       { id: "crop",       type: "heal",  icon: "crop" },
  house:      { id: "house",      type: "build", icon: "house" },
  workshop:   { id: "workshop",   type: "build", icon: "workshop" },
  lockdoor:   { id: "lockdoor",   type: "build", icon: "lockdoor" },
  fireplace:  { id: "fireplace",  type: "build", icon: "fireplace" },
  desk:       { id: "desk",       type: "build", icon: "desk" },
  bookshelf:  { id: "bookshelf",  type: "build", icon: "bookshelf" },
  lamp:       { id: "lamp",       type: "build", icon: "lamp" },
  whiteboard: { id: "whiteboard", type: "build", icon: "whiteboard" }
};

export const RECIPES = [
  {
    id: "r_axe",
    output: "axe",
    count: 1,
    cost: { wood: 2, stone: 1 },
    pattern: ["stone", "stone", null, null, "wood", null, null, "wood", null]
  },
  {
    id: "r_shovel",
    output: "shovel",
    count: 1,
    cost: { wood: 2, stone: 1 },
    pattern: [null, "stone", null, null, "wood", null, null, "wood", null]
  },
  {
    id: "r_leveler",
    output: "leveler",
    count: 1,
    cost: { wood: 2, stone: 2 },
    pattern: ["stone", "stone", "stone", null, "wood", null, null, "wood", null]
  },
  {
    id: "r_house",
    output: "house",
    count: 1,
    cost: { wood: 6, stone: 2 },
    pattern: ["wood", "wood", "wood", "wood", null, "wood", "stone", "stone", "stone"]
  },
  {
    id: "r_workshop",
    output: "workshop",
    count: 1,
    cost: { wood: 5, stone: 4 },
    pattern: ["stone", "stone", "stone", "wood", null, "wood", "wood", "wood", "wood"]
  },
  {
    id: "r_lockdoor",
    output: "lockdoor",
    count: 1,
    cost: { wood: 3, stone: 1 },
    pattern: ["wood", "stone", null, "wood", null, null, "wood", null, null]
  },
  {
    id: "r_fireplace",
    output: "fireplace",
    count: 1,
    cost: { stone: 4, wood: 2 },
    pattern: [null, "wood", null, "stone", null, "stone", "stone", "stone", "stone"]
  },
  {
    id: "r_desk",
    output: "desk",
    count: 1,
    cost: { wood: 3 },
    pattern: ["wood", "wood", "wood", "wood", null, "wood", null, null, null]
  },
  {
    id: "r_shelf",
    output: "bookshelf",
    count: 1,
    cost: { wood: 4 },
    pattern: ["wood", "wood", "wood", "wood", "wood", "wood", "wood", null, "wood"]
  },
  {
    id: "r_lamp",
    output: "lamp",
    count: 1,
    cost: { wood: 2, stone: 1 },
    pattern: [null, "stone", null, null, "wood", null, null, "wood", null]
  },
  {
    id: "r_board",
    output: "whiteboard",
    count: 1,
    cost: { wood: 3, stone: 1 },
    pattern: ["stone", "stone", "stone", "wood", "wood", "wood", null, "wood", null]
  },
  {
    id: "r_boom",
    output: "boom",
    count: 1,
    cost: { wood: 2, stone: 2 },
    pattern: ["stone", "wood", "stone", null, "wood", null, null, null, null]
  }
];

const SVG_ICONS = {
  wood: `<svg viewBox="0 0 32 32" width="26" height="26">
    <polygon points="16,4 28,11 16,18 4,11" fill="#b45309"/>
    <polygon points="4,11 16,18 16,28 4,21" fill="#78350f"/>
    <polygon points="16,18 28,11 28,21 16,28" fill="#92400e"/>
  </svg>`,
  stone: `<svg viewBox="0 0 32 32" width="26" height="26">
    <polygon points="16,5 27,11 16,18 5,11" fill="#94a3b8"/>
    <polygon points="5,11 16,18 16,28 5,21" fill="#475569"/>
    <polygon points="16,18 27,11 27,21 16,28" fill="#64748b"/>
  </svg>`,
  seed: `<svg viewBox="0 0 32 32" width="26" height="26">
    <polygon points="16,6 25,16 16,26 7,16" fill="#4ade80"/>
    <polygon points="16,6 25,16 16,26 16,6" fill="#16a34a"/>
  </svg>`,
  crop: `<svg viewBox="0 0 32 32" width="26" height="26">
    <polygon points="16,4 26,14 16,20 6,14" fill="#fde047"/>
    <polygon points="6,14 16,20 16,28 6,22" fill="#ca8a04"/>
    <polygon points="16,20 26,14 26,22 16,28" fill="#eab308"/>
  </svg>`,
  house: `<svg viewBox="0 0 32 32" width="26" height="26">
    <polygon points="16,4 28,13 4,13" fill="#dc2626"/>
    <polygon points="7,13 16,18 16,28 7,23" fill="#cbd5e1"/>
    <polygon points="16,18 25,13 25,23 16,28" fill="#e2e8f0"/>
  </svg>`,
  workshop: `<svg viewBox="0 0 32 32" width="26" height="26">
    <polygon points="16,5 28,12 16,18 4,12" fill="#475569"/>
    <polygon points="4,12 16,18 16,28 4,22" fill="#1e293b"/>
    <polygon points="16,18 28,12 28,22 16,28" fill="#334155"/>
  </svg>`,
  lockdoor: `<svg viewBox="0 0 32 32" width="26" height="26">
    <rect x="8" y="5" width="16" height="22" rx="1" fill="#92400e"/>
    <circle cx="20" cy="17" r="2.2" fill="#facc15"/>
  </svg>`,
  fireplace: `<svg viewBox="0 0 32 32" width="26" height="26">
    <polygon points="6,27 6,10 16,5 26,10 26,27" fill="#64748b"/>
    <polygon points="16,13 21,25 11,25" fill="#f97316"/>
  </svg>`,
  desk: `<svg viewBox="0 0 32 32" width="26" height="26">
    <polygon points="4,12 16,7 28,12 16,17" fill="#b45309"/>
    <rect x="7" y="15" width="3" height="11" fill="#78350f"/>
    <rect x="22" y="15" width="3" height="11" fill="#78350f"/>
  </svg>`,
  bookshelf: `<svg viewBox="0 0 32 32" width="26" height="26">
    <rect x="7" y="4" width="18" height="24" fill="#78350f"/>
    <rect x="9" y="7" width="14" height="5" fill="#3b82f6"/>
    <rect x="9" y="15" width="14" height="5" fill="#22c55e"/>
  </svg>`,
  lamp: `<svg viewBox="0 0 32 32" width="26" height="26">
    <polygon points="16,5 23,14 9,14" fill="#fef08a"/>
    <rect x="15" y="14" width="2" height="11" fill="#94a3b8"/>
    <rect x="10" y="25" width="12" height="2.5" fill="#475569"/>
  </svg>`,
  whiteboard: `<svg viewBox="0 0 32 32" width="26" height="26">
    <rect x="5" y="6" width="22" height="15" fill="#f8fafc" stroke="#475569" stroke-width="2"/>
    <line x1="11" y1="21" x2="8" y2="27" stroke="#475569" stroke-width="2"/>
    <line x1="21" y1="21" x2="24" y2="27" stroke="#475569" stroke-width="2"/>
  </svg>`,
  axe: `<svg viewBox="0 0 32 32" width="26" height="26">
    <line x1="9" y1="26" x2="24" y2="7" stroke="#d97706" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M16 9 L25 6 L26 16 L18 14 Z" fill="#cbd5e1"/>
  </svg>`,
  shovel: `<svg viewBox="0 0 32 32" width="26" height="26">
    <line x1="24" y1="7" x2="13" y2="18" stroke="#d97706" stroke-width="3" stroke-linecap="round"/>
    <path d="M7 18 L14 25 L8 28 L5 24 Z" fill="#94a3b8"/>
  </svg>`,
  leveler: `<svg viewBox="0 0 32 32" width="26" height="26">
    <line x1="16" y1="13" x2="16" y2="27" stroke="#d97706" stroke-width="3" stroke-linecap="round"/>
    <rect x="6" y="8" width="20" height="5" rx="1" fill="#64748b"/>
  </svg>`,
  boom: `<svg viewBox="0 0 32 32" width="26" height="26">
    <circle cx="15" cy="18" r="8" fill="#ef4444"/>
    <path d="M20 12 L25 7" stroke="#fde047" stroke-width="2.5" stroke-linecap="round"/>
  </svg>`
};

export function getItemIconHTML(iconKey) {
  return SVG_ICONS[iconKey] || "";
}