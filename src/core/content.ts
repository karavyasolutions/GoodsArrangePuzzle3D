// Everything that can be tuned without touching game code: products, shops, boosters, rewards.
export type Category = 'Dairy' | 'Snacks' | 'Drinks' | 'Pantry' | 'Care' | 'Sweets' | 'Toys' | 'Fresh';
export type Rarity = 'common' | 'uncommon' | 'rare';
export interface Product { id: string; name: string; category: Category; rarity: Rarity }
const p = (id: string, name: string, category: Category, rarity: Rarity = 'common'): Product => ({ id, name, category, rarity });
export const PRODUCTS: Product[] = [
  p('milk', 'Milk carton', 'Dairy'), p('icecream', 'Ice cream tub', 'Dairy', 'uncommon'), p('cereal', 'Cereal box', 'Pantry'), p('chips', 'Chips packet', 'Snacks'),
  p('jam', 'Berry jam', 'Pantry'), p('soda', 'Soda can', 'Drinks'), p('juice', 'Orange juice', 'Drinks'), p('choco', 'Chocolate bar', 'Sweets'),
  p('soap', 'Hand soap', 'Care'), p('shampoo', 'Shampoo', 'Care'), p('honey', 'Honey pot', 'Pantry', 'uncommon'), p('ketchup', 'Tomato sauce', 'Pantry'),
  p('fruitbox', 'Fruit box', 'Fresh', 'uncommon'), p('fish', 'Fish tin', 'Pantry'), p('lollipop', 'Lollipop', 'Sweets'), p('donut', 'Donut', 'Sweets'),
  p('cupcake', 'Cupcake', 'Sweets'), p('candyjar', 'Candy jar', 'Sweets', 'uncommon'), p('icepop', 'Ice pop', 'Sweets'), p('macaron', 'Macarons', 'Sweets', 'uncommon'),
  p('cane', 'Candy cane', 'Sweets'), p('cola', 'Cola bottle', 'Drinks'), p('water', 'Spring water', 'Drinks'), p('coffee', 'Coffee cup', 'Drinks'),
  p('tea', 'Green tea box', 'Drinks'), p('boba', 'Bubble tea', 'Drinks', 'rare'), p('teddy', 'Teddy bear', 'Toys', 'uncommon'), p('duck', 'Bath duck', 'Toys'),
  p('robot', 'Robot', 'Toys', 'rare'), p('ball', 'Beach ball', 'Toys'), p('rocket', 'Rocket', 'Toys', 'rare'), p('blocks', 'Toy blocks', 'Toys'),
  p('apple', 'Apple', 'Fresh'), p('pear', 'Pear', 'Fresh'), p('melon', 'Watermelon', 'Fresh', 'uncommon'), p('pineapple', 'Pineapple', 'Fresh', 'uncommon'),
  p('carrot', 'Carrot', 'Fresh'), p('eggplant', 'Eggplant', 'Fresh'), p('strawberry', 'Strawberry', 'Fresh'), p('mushroom', 'Mushroom', 'Fresh', 'rare'),
];
export const product = (id: string) => PRODUCTS.find((x) => x.id === id)!;

/** A level only says "product 0, product 1..."; the open shop decides what those are. Every shop needs 14. */
export interface Store {
  id: string; name: string; unlockLevel: number; cost: number; goods: string[];
  wood: string; back: string; wall: string; trim: string; sky: [string, string];
}
export const STORES: Store[] = [
  { id: 'grocery', name: 'Green Lane Grocery', unlockLevel: 1, cost: 0, wood: '#d9a066', back: '#3f5a5e', wall: '#f6d58b', trim: '#1f9d7a', sky: ['#8fd9e8', '#fff3d6'], goods: ['milk', 'soda', 'cereal', 'jam', 'juice', 'chips', 'honey', 'soap', 'choco', 'fruitbox', 'ketchup', 'shampoo', 'icecream', 'fish'] },
  { id: 'corner', name: 'Corner Stop', unlockLevel: 15, cost: 200, wood: '#c9ccd4', back: '#3b4767', wall: '#9fc3ee', trim: '#e5533d', sky: ['#7fb2ee', '#fbe3cf'], goods: ['coffee', 'chips', 'water', 'donut', 'soda', 'shampoo', 'choco', 'icepop', 'milk', 'ketchup', 'tea', 'fish', 'cola', 'soap'] },
  { id: 'candy', name: 'Sugar Cloud Candy', unlockLevel: 30, cost: 250, wood: '#f3b3c6', back: '#6b3f6e', wall: '#ffc9de', trim: '#d6457f', sky: ['#f7b5d8', '#fff0e0'], goods: ['lollipop', 'donut', 'candyjar', 'cupcake', 'icepop', 'choco', 'macaron', 'cane', 'icecream', 'teddy', 'honey', 'jam', 'strawberry', 'boba'] },
  { id: 'drinks', name: 'Fizz & Pour', unlockLevel: 45, cost: 300, wood: '#a8693f', back: '#22444f', wall: '#a6e0d6', trim: '#16788c', sky: ['#7ed3d6', '#eafbe6'], goods: ['cola', 'water', 'juice', 'coffee', 'boba', 'milk', 'tea', 'soda', 'melon', 'icepop', 'honey', 'pineapple', 'apple', 'candyjar'] },
  { id: 'toys', name: 'Tumble Toy Shop', unlockLevel: 60, cost: 350, wood: '#f2c14e', back: '#34508f', wall: '#b9a7f0', trim: '#f2762e', sky: ['#a99cf0', '#ffe9c9'], goods: ['teddy', 'duck', 'robot', 'ball', 'rocket', 'blocks', 'lollipop', 'candyjar', 'icepop', 'donut', 'cane', 'cupcake', 'fruitbox', 'cereal'] },
  { id: 'market', name: 'Sunrise Market', unlockLevel: 75, cost: 400, wood: '#b88a5a', back: '#3d5a35', wall: '#cfe59a', trim: '#c2492f', sky: ['#ffc78a', '#fff6d9'], goods: ['apple', 'carrot', 'melon', 'eggplant', 'pineapple', 'pear', 'strawberry', 'mushroom', 'honey', 'fruitbox', 'jam', 'juice', 'milk', 'tea'] },
];
export const store = (id: string) => STORES.find((s) => s.id === id) ?? STORES[0];

export type BoosterId = 'wand' | 'freeze' | 'shuffle' | 'undo' | 'hint' | 'shelf';
/** Boosters are not collected: each use is paid with coins. */
export interface Booster { id: BoosterId; name: string; text: string; cost: number }
export const BOOSTERS: Booster[] = [
  { id: 'wand', name: 'Magic wand', text: 'Clears one whole set for you', cost: 60 },
  { id: 'freeze', name: 'Freeze', text: 'Stops the clock for 20 seconds, or adds 5 moves', cost: 50 },
  { id: 'shuffle', name: 'Shuffle', text: 'Mixes everything on the shelves', cost: 40 },
  { id: 'undo', name: 'Undo', text: 'Takes back your last move', cost: 15 },
  { id: 'hint', name: 'Hint', text: 'Shows a good next move', cost: 20 },
  { id: 'shelf', name: 'Extra shelf', text: 'Adds an empty shelf to this level', cost: 70 },
];
export const booster = (id: BoosterId) => BOOSTERS.find((b) => b.id === id)!;

/** How many levels are baked by `npm run levels`. */
export const LEVEL_COUNT = 250;
/** Coins for every finished level, and for every fully watched reward ad. */
export const LEVEL_COINS = 50;
export const AD_REWARD_COINS = 20;
/** Full-screen ads: after every 3rd level, never before level 6, never two within 90 seconds. */
export const FULLSCREEN = { everyLevels: 3, firstLevel: 6, gapSeconds: 90 };
export const REVIVE = { cost: 80, seconds: 45, moves: 8 };
export const FREEZE = { seconds: 20, moves: 5 };
export const COMBO_SECONDS = 7;
export interface Stats { wins: number; sets: number; bestCombo: number; stars3: number; score: number }
export const ACHIEVEMENTS: { id: string; name: string; stat: keyof Stats; goal: number; coins: number }[] = [
  { id: 'first', name: 'Open for business: win a level', stat: 'wins', goal: 1, coins: 20 },
  { id: 'sets100', name: 'Clear 100 sets', stat: 'sets', goal: 100, coins: 60 },
  { id: 'combo5', name: 'Reach a 5x combo', stat: 'bestCombo', goal: 5, coins: 50 },
  { id: 'stars20', name: 'Win 20 levels with 3 stars', stat: 'stars3', goal: 20, coins: 80 },
  { id: 'wins50', name: 'Win 50 levels', stat: 'wins', goal: 50, coins: 150 },
  { id: 'sets1000', name: 'Clear 1000 sets', stat: 'sets', goal: 1000, coins: 200 },
];
