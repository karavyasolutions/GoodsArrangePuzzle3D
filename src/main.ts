import './style.css';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Network } from '@capacitor/network';
import { Ads } from './ads/ads';
import { chooseDriver } from './ads/drivers';
import { buzz, matchSound, music, mute, sfx, unlockAudio } from './audio';
import { ACHIEVEMENTS, AD_REWARD_COINS, BOOSTERS, LEVEL_COINS, LEVEL_COUNT, type BoosterId, FULLSCREEN, PRODUCTS, REVIVE, STORES, booster, product, store } from './core/content';
import data from './core/levels.data.json';
import { GAMES, PUBLISHER_URL, gameUrl } from './core/games';
import { type LevelData, nearestFree } from './core/rules';
import { POLICY } from './core/policy';
import * as S from './core/save';
import { Session } from './core/session';
import { Stage } from './three/stage';
import { ICON } from './ui/icons';

const LEVELS = data as unknown as LevelData[];
const $ = (id: string) => document.getElementById(id)!;
const ui = $('ui'), modal = $('modal'), canvas = $('stage') as HTMLCanvasElement;
let screen: 'home' | 'game' = 'home', game: Session | null = null, overlay: string | null = null, adPause = false, picks = new Set<BoosterId>(), autoHint: ReturnType<typeof setTimeout> | undefined, busyMs = 0, over = false;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const clock = (t: number) => { const n = Math.ceil(t); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };
const pic = (id: string) => `<img src="./goods/${id}.webp" alt="${product(id).name}" />`;
const btn = (act: string, text: string, cls = '', arg = '') => `<button class="btn ${cls}" data-act="${act}" data-arg="${arg}">${text}</button>`;
const adBtn = (act: string, text: string, arg = '', cls = 'wide') => btn(act, `<span class="adtag">AD</span>${text}`, `ad ${cls}`, arg);
const coins = (n: number | string) => `<span style="display:inline-flex;align-items:center;gap:4px">${ICON.coin}${n}</span>`;

let toastTimer: ReturnType<typeof setTimeout>;
function toast(t: string) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => e.classList.remove('on'), 2400); }
function pop(x: number, y: number, html: string) { const e = document.createElement('div'); e.className = 'pop'; e.innerHTML = html; e.style.left = `${Math.max(70, Math.min(innerWidth - 70, x))}px`; e.style.top = `${y}px`; $('float').append(e); setTimeout(() => e.remove(), 950); }

// ---- ads: this file only asks, src/ads decides ------------------------------------------------------------------------
const ads = new Ads({
  pause() { adPause = true; stage.cancel(); stage.sleep(true); mute(true); }, resume() { adPause = false; stage.sleep(offline); mute(offline); },
  waiting(cancel) {
    const back = overlay, html = modal.innerHTML; open('waiting', 'Getting your ad', `<div class="spin"></div><p class="mid soft">This can take a few seconds.</p>${btn('cancel-ad', 'Cancel', 'alt wide')}`, false); cancelAd = cancel;
    return () => { overlay = back; modal.innerHTML = html; modal.classList.toggle('on', !!back); };
  },
});
let cancelAd = () => {};

// ---- online only: without internet the game waits behind one screen ---------------------------------------------------
let offline = false, netTimer: ReturnType<typeof setTimeout> | undefined;
function setOffline(on: boolean) { if (on === offline) return; offline = on; $('offline').classList.toggle('on', on); if (on) stage.cancel(); if (!adPause) { stage.sleep(on); mute(on || document.hidden); } }
/** Short drop-outs, such as changing from Wi-Fi to mobile data, do not interrupt play. */
function netChanged(connected: boolean) { clearTimeout(netTimer); if (connected) setOffline(false); else netTimer = setTimeout(() => setOffline(true), 1500); }
async function checkNet() { const s = await Network.getStatus().catch(() => ({ connected: navigator.onLine })); clearTimeout(netTimer); setOffline(!s.connected); return s.connected; }
async function watch(grant: () => void, done: () => void) {
  const r = await ads.reward(grant);
  if (r === 'earned') { sfx('coin'); done(); } else if (r === 'closed-early') toast('Watch the whole ad to get the reward.'); else if (r === 'unavailable') toast('No ad is ready right now. Please try again later.');
}

// ---- popups -----------------------------------------------------------------------------------------------------------
function open(id: string, title: string, body: string, closable = true) {
  overlay = id; stage.cancel(); const same = modal.dataset.id === id && modal.classList.contains('on'), y = same ? modal.querySelector('.body')?.scrollTop ?? 0 : 0; modal.dataset.id = id;
  modal.innerHTML = `<div class="card" role="dialog" aria-modal="true" aria-label="${title}" ${same ? 'style="animation:none"' : ''}><header><h2>${title}</h2>${closable ? `<button class="round" data-act="close" aria-label="Close">${ICON.close}</button>` : ''}</header><div class="body">${body}</div></div>`;
  modal.classList.add('on'); modal.querySelector('.body')!.scrollTop = y;
}
function close() {
  // Closing the next level's popup after a win: the old level is over and its shelves are empty, so go home.
  if (screen === 'game' && game?.status !== 'playing') { goHome(); return; }
  overlay = null; modal.classList.remove('on'); modal.innerHTML = ''; modal.dataset.id = ''; if (screen === 'home') home(); else hud(); }
const starRow = (n: number) => `<div class="stars" role="img" aria-label="${n} of 3 stars">${[1, 2, 3].map((i) => `<span class="${i <= n ? 'on' : ''}" style="animation-delay:${i * 0.15}s">${ICON.star}</span>`).join('')}</div>`;

const PANELS: Record<string, (arg: string) => void> = {
  levels() {
    const n = Math.min(LEVEL_COUNT, S.save.unlocked); open('levels', 'Levels', `<div class="grid">${LEVELS.map((l) => { const st = S.save.stars[l.id] ?? 0; return `<button class="lv ${l.id === n ? 'now' : ''}" data-act="level" data-arg="${l.id}" ${l.id > S.save.unlocked ? 'disabled' : ''} aria-label="Level ${l.id}, ${st} stars">${l.id > S.save.unlocked ? ICON.lock : l.id}${st ? `<i>${[1, 2, 3].map((k) => `<span class="${k <= st ? 'on' : ''}">${ICON.star}</span>`).join('')}</i>` : ''}</button>`; }).join('')}</div>`);
    if (n > 25) modal.querySelector('.now')?.scrollIntoView({ block: 'center' });
  },
  shop() {
    open('shop', 'Coins', `<div class="mid"><span class="pill">${coins(S.save.coins)}</span></div><div class="item"><span class="ico">${ICON.coin}</span><div><b>Get coins</b><small>Watch one ad for ${AD_REWARD_COINS} coins</small></div>${adBtn('ad-coins', `+${AD_REWARD_COINS}`, '', 'small')}</div><p class="soft">You earn ${LEVEL_COINS} coins for every level you finish. Spend them on help while you play:</p>
      ${BOOSTERS.map((b) => `<div class="item"><span class="ico">${ICON[b.id]}</span><div><b>${b.name}</b><small>${b.text}</small></div><b>${coins(b.cost)}</b></div>`).join('')}`);
  },
  stores() {
    open('stores', 'My stores', `<div class="mid"><span class="pill">${coins(S.save.coins)}</span></div>` + STORES.map((s) => { const ok = S.storeOpen(s.id), on = S.save.store === s.id; return `<div class="store"><div class="top" style="background:linear-gradient(${s.sky[0]},${s.wall})">${s.goods.slice(0, 5).map(pic).join('')}</div><div class="foot"><div><b>${s.name}</b><small>${ok ? '14 products' : `Free at level ${s.unlockLevel}`}</small></div>${on ? '<span class="btn small alt">Open now</span>' : ok ? btn('use-store', 'Go here', 'small', s.id) : btn('unlock-store', `Unlock ${coins(s.cost)}`, 'small', s.id)}</div></div>`; }).join(''));
  },
  unlock(id) {
    const s = store(id), have = S.save.coins, enough = have >= s.cost;
    open('unlock', s.name, `<div class="store"><div class="top" style="background:linear-gradient(${s.sky[0]},${s.wall})">${s.goods.slice(0, 5).map(pic).join('')}</div></div><p class="mid">You have <b>${have} / ${s.cost}</b> coins.<br><span class="soft">It also opens for free at level ${s.unlockLevel}.</span></p><div class="meter"><i style="width:${Math.min(100, (have / s.cost) * 100)}%"></i></div>${enough ? btn('buy-store', `Unlock for ${coins(s.cost)}`, 'wide', id) : adBtn('ad-store', `Watch ad +${AD_REWARD_COINS}`, id)}`);
  },
  profile() {
    const s = S.save.stats, stars = Object.values(S.save.stars).reduce((a, b) => a + b, 0), can = S.claimable().map((a) => a.id);
    open('profile', 'Profile', `<input class="name" maxlength="14" value="${esc(S.save.name)}" aria-label="Your name" /><div class="sum"><div>Stars<b>${stars} / ${LEVEL_COUNT * 3}</b></div><div>Levels won<b>${s.wins}</b></div><div>Sets cleared<b>${s.sets}</b></div><div>Best combo<b>${s.bestCombo}x</b></div><div>Win streak<b>${S.save.streak}</b></div></div><h2 style="font-size:19px">Achievements</h2>${ACHIEVEMENTS.map((a) => { const v = Math.min(a.goal, s[a.stat]); return `<div class="item"><div><b>${a.name}</b><div class="meter"><i style="width:${(v / a.goal) * 100}%"></i></div></div>${S.save.claimed.includes(a.id) ? '<small>Done</small>' : can.includes(a.id) ? btn('claim', coins(`+${a.coins}`), 'small', a.id) : `<small>${v}/${a.goal}</small>`}</div>`; }).join('')}`);
  },
  settings() {
    const s = S.save.settings, row = (k: string, n: string, on: boolean) => `<div class="item"><div><b>${n}</b></div><button class="switch" role="switch" aria-checked="${on}" aria-label="${n}" data-act="toggle" data-arg="${k}"></button></div>`;
    open('settings', 'Settings', `${row('sound', 'Sounds', s.sound)}${row('music', 'Music', s.music)}${row('vibrate', 'Vibration', s.vibrate)}${row('quality', 'High quality graphics', s.quality === 'high')}${btn('open', 'Privacy Policy', 'alt wide', 'privacy')}<p class="mid soft">Goods Arrange Puzzle 3D ${__VERSION__}<br>Progress is kept on this phone only.</p>`);
  },
  privacy() {
    open('privacy', esc(POLICY.title), `<div class="policy"><p>${esc(POLICY.intro)}</p><ol>${POLICY.points.map(([h, t]) => `<li><b>${esc(h)}:</b> ${esc(t)}</li>`).join('')}</ol><p>${esc(POLICY.thanks)}</p><p class="soft">${esc(POLICY.rights)}</p></div>`);
  },
  /** Plain links: the app hands any outside address to Android, which opens it in Google Play. */
  games() {
    open('games', 'More games', `<p class="mid soft">Tap a game to see it on Google Play.</p><div class="games">${GAMES.map(([id, name]) => `<a href="${gameUrl(id)}" target="_blank" rel="noopener"><img src="./games/${id}.webp" alt="" />${esc(name)}</a>`).join('')}</div><a class="btn wide" href="${PUBLISHER_URL}" target="_blank" rel="noopener">See all on Google Play</a>`);
  },
  pause() { open('pause', 'Paused', `${btn('close', 'Keep playing', 'wide')}${btn('restart', 'Start again', 'alt wide')}${btn('settings', 'Settings', 'alt wide')}${btn('quit', 'Leave level', 'alt wide')}`, false); },
  start(arg) {
    const l = LEVELS[+arg - 1]; picks = new Set();
    const goals = [l.order ? 'Fill the order' : 'Clear every shelf', l.time ? `${clock(l.time)} on the clock` : '', l.moves ? `${l.moves} moves` : '', l.locks.some(Boolean) ? 'Locked shelves' : '', l.mystery ? 'Boxed goods' : ''].filter(Boolean).join(' · ');
    const opt = (id: BoosterId, t: string) => `<button class="item pick" data-act="pick" data-arg="${id}" aria-pressed="false"><span class="ico">${ICON[id]}</span><div><b>${t}</b></div><b>${coins(booster(id).cost)}</b></button>`;
    open('start', `Level ${l.id}`, `<p>${goals}</p>${l.order ? `<div style="display:flex;justify-content:center;gap:8px">${Object.entries(l.order).map(([t, n]) => `<span class="want">${pic(store(S.save.store).goods[+t])}× ${n}</span>`).join('')}</div>` : ''}${l.id > 5 ? `<p class="soft">Start with some help? You have ${S.save.coins} coins.</p>${opt('shelf', 'Extra shelf')}${l.time || l.moves ? opt('freeze', l.time ? 'Clock starts frozen' : '5 more moves') : ''}` : ''}${btn('go', 'Play', 'wide', arg)}`);
  },
  /** Asks before any booster is paid for. Without enough coins: watch ads until there are, then use it straight from here. */
  booster(id) {
    const b = booster(id as BoosterId), have = S.save.coins, enough = have >= b.cost;
    open('booster', `Use ${b.name.toLowerCase()}?`, `<div class="item"><span class="ico">${ICON[b.id]}</span><div><b>${b.text}</b></div></div><p class="mid">${enough ? `<b>${b.cost} coins</b> will be taken from your balance.<br>You have <b>${have}</b> coins.` : `This costs <b>${b.cost} coins</b>, and you have <b>${have}</b>.<br>Watch an ad to earn ${AD_REWARD_COINS} coins.`}</p>${enough ? '' : `<div class="meter"><i style="width:${(have / b.cost) * 100}%"></i></div>`}${enough ? btn('use-now', `Use for ${coins(b.cost)}`, 'wide', id) + btn('close', 'Cancel', 'alt wide') : adBtn('ad-booster', `Watch ad +${AD_REWARD_COINS}`, id)}`);
  },
};

// ---- home -------------------------------------------------------------------------------------------------------------
function sky() { const s = store(S.save.store); document.documentElement.style.setProperty('--sky1', s.sky[0]); document.documentElement.style.setProperty('--sky2', s.sky[1]); }
function home() {
  screen = 'home'; const n = Math.min(LEVEL_COUNT, S.save.unlocked), all = S.save.unlocked > LEVEL_COUNT;
  ui.innerHTML = `<div class="bar"><button class="round" data-act="open" data-arg="profile" aria-label="Profile">${ICON.user}${S.claimable().length ? `<span class="badge">${S.claimable().length}</span>` : ''}</button><button class="pill" data-act="open" data-arg="shop" aria-label="${S.save.coins} coins, open shop">${ICON.coin}${S.save.coins}</button><span class="gap"></span><button class="round" data-act="open" data-arg="settings" aria-label="Settings">${ICON.gear}</button></div>
    <div class="dock">${btn('open', `Level ${n}<small>${all ? `All ${LEVEL_COUNT} done! Play again` : LEVELS[n - 1].tier}</small>`, 'play', `start:${n}`)}${btn('open', `${ICON.games}More games`, 'alt more', 'games')}<div class="nav"><button data-act="open" data-arg="levels">${ICON.map}Levels</button><button data-act="open" data-arg="stores">${ICON.store}Stores</button><button data-act="open" data-arg="shop">${ICON.coin}Coins</button><button data-act="open" data-arg="profile">${ICON.star}Awards</button></div></div>`;
}
function goHome() { game = null; clearTimeout(autoHint); sky(); overlay = null; modal.classList.remove('on'); modal.innerHTML = ''; home(); stage.openShop(store(S.save.store)); stage.setPadding(70, 223); }

// ---- playing ----------------------------------------------------------------------------------------------------------
const TIPS: Record<number, string> = { 1: 'Drag goods so three of the same stand on one shelf.', 2: 'You can also tap a product, then tap a shelf.', 4: 'Watch the clock! Be quick to earn 3 stars.', 7: 'More goods wait behind. Clear the front to reach them.', 13: 'Fill the order at the top. You can leave the rest.', 26: 'No clock here, but your moves are limited.', 51: 'A closed shelf opens after the number of matches it shows.', 60: 'Boxed goods show what they are when they reach the front.', 76: 'Now both time and moves count. Good luck!', 101: 'Rush hour! The clock runs a little faster here.', 126: 'No clock here. Plan ahead and save your moves.', 176: 'Many shelves are closed. Make matches to open them.' };
function begin(arg: string) {
  const l = LEVELS[+arg - 1]; game = new Session(l); screen = 'game'; over = false; busyMs = 0; sky(); clearTimeout(autoHint);
  for (const p of picks) { const c = booster(p).cost; if (S.save.coins >= c && (p === 'shelf' ? game.addShelf() : game.freeze())) S.spend(c); } picks.clear();
  overlay = null; modal.classList.remove('on'); modal.innerHTML = ''; hud(); const h = ui.querySelector<HTMLElement>('.hud')!.offsetHeight, t = ui.querySelector<HTMLElement>('.tools')!.offsetHeight;
  stage.setPadding(h, t); stage.openBoard(game.board, store(S.save.store), l.cols, l.mystery); tip(l.id); teach();
}
function tip(id: number) { if (!TIPS[id] || S.save.stars[id]) return; const e = document.createElement('div'); e.className = 'tip'; e.textContent = TIPS[id]; ui.append(e); setTimeout(() => e.remove(), id < 3 ? 60000 : 6000); }
/** The first two levels point at the next good move whenever the player pauses. */
function teach() { clearTimeout(autoHint); if (!game || game.level.id > 2 || S.save.stars[game.level.id]) return; autoHint = setTimeout(() => { if (game?.status === 'playing' && !overlay) { const h = game.hint(); if (h) stage.showHint(h.from, h.to.shelf); } }, game.used ? 2500 : 900); }
function hud() {
  if (!game) return; const g = game, l = g.level, total = l.shelves.flat(2).filter((c) => c >= 0).length / 3, oldTip = ui.querySelector('.tip');
  ui.innerHTML = `<div class="hud"><div class="row"><div class="chip"><span><small>Level ${l.id}</small><span id="h-sets">${g.sets}/${total}</span></span></div>${g.time !== null ? `<div class="chip" id="h-time">${ICON.clock}<span></span></div>` : ''}${g.moves !== null ? `<div class="chip" id="h-moves">${ICON.moves}<span></span></div>` : ''}<div class="chip" aria-label="${S.save.coins} coins">${ICON.coin}<span id="h-coins">${S.save.coins}</span></div><button class="round" data-act="open" data-arg="pause" aria-label="Pause">${ICON.pause}</button></div>
    ${g.board.order ? `<div class="row order">${Object.entries(g.board.order).map(([t, n]) => `<span class="want ${n <= 0 ? 'done' : ''}">${pic(store(S.save.store).goods[+t])}${n > 0 ? `× ${n}` : '✓'}</span>`).join('')}</div>` : ''}</div>
    <div class="tools">${BOOSTERS.map((b) => { return `<button class="tool ${S.save.coins < b.cost ? 'poor' : ''}" data-act="use" data-arg="${b.id}" aria-label="${b.name}, ${b.cost} coins">${ICON[b.id]}${b.id[0].toUpperCase() + b.id.slice(1)}<span class="price">${ICON.coin}${b.cost}</span></button>`; }).join('')}</div>`;
  if (oldTip) ui.append(oldTip); ticker();
}
let shown = '';
function ticker() {
  if (!game) return; const g = game, k = `${g.time === null ? '' : Math.ceil(g.time)}|${g.moves}|${Math.ceil(g.frozen)}`; const t = document.getElementById('h-time'), m = document.getElementById('h-moves');
  if (t) { const v = g.frozen > 0 ? `${Math.ceil(g.frozen)}s` : clock(g.time!); if (t.lastElementChild!.textContent !== v) t.lastElementChild!.textContent = v; t.className = `chip ${g.frozen > 0 ? 'ice' : g.time! <= 15 ? 'low' : ''}`; if (k !== shown && g.time! <= 5 && g.time! > 0 && !g.frozen) sfx('tick'); }
  if (m) { m.lastElementChild!.textContent = String(g.moves); m.className = `chip ${g.moves! <= 5 ? 'low' : ''}`; } shown = k;
}
/** Runs after the animations of a move, so the last set is seen leaving before the result appears. */
function finishIfOver(delay: number) { if (!game || game.status === 'playing' || over) return; over = true; const g = game; setTimeout(() => { if (game === g) (g.status === 'won' ? won() : lost()); }, delay); }
function show(ev: ReturnType<Session['play']>) {
  const g = game!, before = g.combo - ev.filter((e) => e.kind === 'match').length; const spots = ev.filter((e) => e.kind === 'match').map((e) => stage.screen(e.shelf));
  stage.play(ev, (n) => { const c = before + n + 1; matchSound(c); buzz(18); const p = spots[n]; pop(p.x, p.y, `+${100 * c}${c > 1 ? `<br>Combo ${c}x` : ''}`); }); hud(); teach(); finishIfOver(ev.some((e) => e.kind === 'match') ? 950 : 350);
}
const stage = new Stage(canvas, {
  active: () => screen === 'game' && !overlay && !adPause && !offline && game?.status === 'playing',
  behind: () => toast('That one is behind. Clear the front of its shelf first.'),
  picked: () => { sfx('pick'); clearTimeout(autoHint); },
  allowed: (from, shelf) => !!game && shelf !== from.shelf && game.board.shelves[shelf].lock <= game.board.matches && nearestFree(game.board, shelf, 1) >= 0,
  drop(from, shelf, slot) { if (!game) return; if (shelf < 0) { sfx('bad'); buzz(35); teach(); return; } const ev = game.play(from, { shelf, slot: nearestFree(game.board, shelf, slot) }); if (ev.length) { sfx('drop'); show(ev); } else stage.sync(game.board); },
}, true);
function use(id: BoosterId, confirmed = false) {
  const g = game; if (!g || g.status !== 'playing' || performance.now() < busyMs) return; if (!g.canUse(id)) { toast(id === 'undo' ? 'Nothing to undo.' : id === 'shelf' ? 'You already have 3 extra shelves.' : 'Not needed in this level.'); return; }
  if (!confirmed || S.save.coins < booster(id).cost) { PANELS.booster(id); return; }
  busyMs = performance.now() + 500; stage.cancel(); let ok = true, ev: ReturnType<Session['play']> | null = null;
  if (id === 'wand') { ev = g.wand(); ok = !!ev; } else if (id === 'freeze') ok = g.freeze(); else if (id === 'shuffle') ok = g.shuffle(); else if (id === 'undo') ok = g.undo(); else if (id === 'shelf') ok = g.addShelf();
  else { const h = g.hint(); ok = !!h; if (h) stage.showHint(h.from, h.to.shelf); }
  if (!ok) { toast(id === 'hint' ? 'No clear way from here. Try a shuffle or an extra shelf.' : 'That did not help here, so it cost nothing.'); return; }
  S.spend(booster(id).cost); toast(`−${booster(id).cost} coins`); sfx('boost'); if (ev) show(ev); else { if (id !== 'hint' && id !== 'freeze') stage.sync(g.board); hud(); }
}
function won() {
  const g = game!, earned = S.recordWin(g.level.id, { score: g.score, stars: g.stars, sets: g.sets, combo: g.bestCombo }); sfx('win'); stage.cheer(); const next = g.level.id < LEVEL_COUNT;
  const opened = STORES.find((s) => s.unlockLevel === g.level.id + 1);
  open('won', 'Shelves tidy!', `${starRow(g.stars)}<div class="sum"><div>Score<b>${g.score}</b></div><div>Best combo<b>${g.bestCombo}x</b></div><div>Coins earned<b>+${earned}</b></div><div>You have<b>${S.save.coins}</b></div></div>${opened ? `<p class="mid"><b>${opened.name}</b> is now open!</p>` : ''}${adBtn('ad-double', `Watch ad for +${AD_REWARD_COINS}`)}<div class="two">${btn('leave', 'Home', 'alt')}${!next ? btn('leave', 'Done') : btn('next', 'Next level')}</div>`, false);
}
function lost() {
  const g = game!, why = { time: 'Time is up', moves: 'No moves left', space: 'No space left' }[g.reason!], more = [g.time !== null && (g.reason === 'time' || g.time < 15) ? `${REVIVE.seconds} more seconds` : '', g.moves !== null && (g.reason === 'moves' || g.moves < 3) ? `${REVIVE.moves} more moves` : '', g.reason === 'space' ? 'an extra shelf' : ''].filter(Boolean).join(' and ');
  sfx('lose'); const left = g.level.shelves.flat(2).filter((c) => c >= 0).length / 3 - g.sets;
  open('lost', why, `<p>${g.board.order ? 'The order is not finished yet.' : `Only ${left} ${left === 1 ? 'set' : 'sets'} to go.`}${g.revived ? '' : ` Keep going with ${more}?`}</p>${g.revived ? '' : `${adBtn('ad-revive', 'Watch ad to keep going')}${btn('pay-revive', `Keep going for ${coins(REVIVE.cost)}`, 'wide" ' + (S.save.coins >= REVIVE.cost ? '' : 'disabled') + ' data-x="')}`}<div class="two">${btn('give-up', 'Home', 'alt')}${btn('retry', 'Try again', 'alt')}</div>`, false);
}
function revive() { if (!game?.revive()) return; over = false; close(); stage.sync(game.board); hud(); }
/** Between levels is the only place a full-screen ad may appear. */
async function breakAd() { const l = game?.level.id ?? 0; if (l >= FULLSCREEN.firstLevel && l % FULLSCREEN.everyLevels === 0) await ads.fullScreen(FULLSCREEN.gapSeconds); }

const ACTIONS: Record<string, (arg: string) => unknown> = {
  open(a) { const [p, x = ''] = a.split(':'); if (p === 'pause' && game?.status !== 'playing') return; PANELS[p](x); },
  close() { if (overlay === 'unlock') PANELS.stores(''); else if (overlay === 'privacy') PANELS.settings(''); else if (overlay === 'settings' && screen === 'game') PANELS.pause(''); else close(); },
  settings() { PANELS.settings(''); }, level(a) { PANELS.start(a); }, go: begin, use: (a) => use(a as BoosterId), 'cancel-ad': () => cancelAd(),
  pick(a) { const k = a as BoosterId; if (picks.has(k)) picks.delete(k); else { const need = [...picks, k].reduce((n, p) => n + booster(p).cost, 0); if (need > S.save.coins) { toast(`You need ${need - S.save.coins} more coins.`); return; } picks.add(k); } modal.querySelector(`[data-arg=${a}]`)!.setAttribute('aria-pressed', String(picks.has(k))); },
  'use-now'(a) { close(); use(a as BoosterId, true); },
  'ad-coins': () => watch(() => S.earn(AD_REWARD_COINS), () => { toast(`+${AD_REWARD_COINS} coins`); PANELS.shop(''); }),
  'ad-store': (a) => watch(() => S.earn(AD_REWARD_COINS), () => PANELS.unlock(a)),
  'ad-booster': (a) => watch(() => S.earn(AD_REWARD_COINS), () => PANELS.booster(a)),
  'ad-double': () => watch(() => S.earn(AD_REWARD_COINS), () => { toast(`+${AD_REWARD_COINS} coins`); modal.querySelector('[data-act=ad-double]')?.remove(); }),
  'ad-revive': () => { let ok = false; return watch(() => { ok = true; }, () => { if (ok) revive(); }); },
  'pay-revive'() { if (S.spend(REVIVE.cost)) revive(); },
  'use-store'(a) { S.save.store = a; S.persist(); if (screen === 'home') goHome(); }, 'unlock-store': (a) => PANELS.unlock(a),
  'buy-store'(a) { if (S.buyStore(a)) { S.save.store = a; S.persist(); sfx('win'); goHome(); toast(`${store(a).name} is open!`); } },
  claim(a) { const n = S.claim(a); if (n) { sfx('coin'); toast(`+${n} coins`); } PANELS.profile(''); },
  toggle(a) { const s = S.save.settings; if (a === 'quality') { s.quality = s.quality === 'high' ? 'low' : 'high'; stage.setQuality(s.quality === 'high'); } else { const k = a as 'sound' | 'music' | 'vibrate'; s[k] = !s[k]; music(); } S.persist(); PANELS.settings(''); },
  async 'retry-net'() { if (!await checkNet()) toast('Still no internet. Check your connection.'); },
  restart() { S.recordLoss(); begin(String(game!.level.id)); }, quit() { S.recordLoss(); goHome(); }, 'give-up'() { S.recordLoss(); goHome(); }, retry() { S.recordLoss(); begin(String(game!.level.id)); },
  async leave() { await breakAd(); goHome(); }, async next() { const n = game!.level.id + 1; await breakAd(); PANELS.start(String(n)); },
};
let acting = false;
document.addEventListener('click', async (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-act]'); if (!b || acting) return; const a = b.dataset.act!; if (a !== 'use') sfx('tap'); if (a === 'cancel-ad') { cancelAd(); return; }
  const r = ACTIONS[a]?.(b.dataset.arg ?? ''); if (r instanceof Promise) { const wait = a.startsWith('ad-'); acting = !wait; try { await r; } finally { acting = false; } } });
modal.addEventListener('change', (e) => { const t = e.target as HTMLInputElement; if (t.classList.contains('name')) { S.save.name = t.value.trim() || 'Shopkeeper'; S.persist(); } });
addEventListener('pointerdown', () => unlockAudio(), { capture: true });
function away(hidden: boolean) { if (adPause) return; if (!hidden) void checkNet(); mute(hidden || offline); stage.sleep(hidden || offline); if (hidden && screen === 'game' && !overlay && game?.status === 'playing') PANELS.pause(''); }
document.addEventListener('visibilitychange', () => away(document.hidden));
let last = performance.now();
setInterval(() => { const n = performance.now(), dt = Math.min(1, (n - last) / 1000); last = n; if (!game || screen !== 'game') return; game.paused = !!overlay || adPause || offline || document.hidden; if (game.tick(dt)) { stage.cancel(); finishIfOver(300); } if (game.status === 'playing') ticker(); }, 100);
function back() { if (offline) void App.minimizeApp(); else if (overlay === 'waiting') cancelAd(); else if (overlay === 'won') void ACTIONS.leave(''); else if (overlay === 'lost') ACTIONS['give-up'](''); else if (overlay) ACTIONS.close(''); else if (screen === 'game') ACTIONS.open('pause'); else void App.minimizeApp(); }

async function start() {
  S.load(); const driver = chooseDriver(); if (driver) document.documentElement.style.setProperty('--ad', `${14 + await driver.bannerHeight().catch(() => 50)}px`);
  if (S.save.settings.quality === 'low') stage.setQuality(false);
  await Promise.race([Promise.all([document.fonts.load('700 40px "Fredoka Variable"'), stage.scene.whenReadyAsync()]), new Promise((r) => setTimeout(r, 5000))]);
  goHome(); music(); requestAnimationFrame(() => $('splash').classList.add('off')); setTimeout(() => $('splash').remove(), 700);
  if (Capacitor.isNativePlatform()) { void App.addListener('backButton', back); void App.addListener('appStateChange', ({ isActive }) => away(!isActive)); }
  void Network.addListener('networkStatusChange', (s) => netChanged(s.connected)); await checkNet();
  void ads.start(driver);
}
if (import.meta.env.DEV) Object.assign(window, { tm: { S, stage, begin, goHome, open: (p: string, a = '') => PANELS[p](a), game: () => game, goods: PRODUCTS } });
void start();
