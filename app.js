// One-tap starting points.
const PACKS = {
  'brain rot': {
    in: ['Aura farming', 'Being delulu (on purpose)', 'Locking in', 'Sleepmaxxing', 'Touching grass'],
    out: ['Saying 6-7', 'Mid effort', 'AI slop', 'Rage bait', 'Crashing out in the group chat'],
  },
  'soft life': {
    in: ['Slow mornings', 'Cancelling plans guilt-free', 'Fresh sheets Sundays', 'Romanticizing errands', 'Main character walks'],
    out: ['Hustle culture', 'Replying to emails at 11pm', 'Being low-key exhausted', 'Alarm before 7', 'Explaining myself'],
  },
  'gym era': {
    in: ['Protein in everything', 'Leg day, willingly', 'Gym crush motivation', 'Walk and gossip', 'Water like it is my job'],
    out: ['Skipping leg day', 'Ego lifting', 'Mogging strangers', 'Starting again Monday', 'Pre-workout at 8pm'],
  },
  'broke but cute': {
    in: ['No-spend weekends', 'Library cards', 'Thrifted everything', 'Potluck dinners', 'Using the candle I saved'],
    out: ['Add to cart therapy', '$9 iced coffee daily', 'Forgotten subscriptions', 'Delivery fees', 'Little treat every hour'],
  },
};
// Newer, punchier ideas come first; the classics stay so saved lists can still be swapped.
const FRESH = {
  in: ['Aura farming', 'Locking in', 'Touching grass', 'Replying "omw" when I am omw', 'Being delulu (on purpose)'],
  out: ['Saying 6-7', 'AI slop', 'Saying "omw" from bed', 'Mid effort', '"It\'s giving"'],
};
const CLASSICS = {
  in: [
    'Morning walks', 'Replying on time', 'Library cards', 'Cooking at home', 'Early nights',
    'Film photos', 'Calling instead of texting', 'Wearing what I own', 'Hobbies I am bad at',
    'Asking for help', 'Handwritten notes', 'Hosting friends', 'Drinking water', 'Saying what I mean',
    'Sunday resets', 'Being a regular somewhere',
  ],
  out: [
    'Doomscrolling', 'Saying yes to everything', 'Impulse buys', 'Revenge bedtime', 'Fast fashion',
    'Phone at dinner', 'Waiting for Monday', 'Comparing myself', 'Unread notifications',
    'Skipping lunch', 'Forgotten subscriptions', 'Gossip', 'Perfectionism', 'Snoozing five times',
    'Apologizing for everything', 'Buying a new water bottle',
  ],
};
const IDEAS = Object.fromEntries(
  ['in', 'out'].map((list) => [list, [...new Set([...FRESH[list], ...CLASSICS[list], ...Object.values(PACKS).flatMap((pack) => pack[list])])]]),
);
const MOST = 8; // lines per note, so the image stays readable
const LONGEST = 40; // characters in a line
const KEY = 'in-out-2027';
const HAND = "'Bricolage Grotesque', sans-serif";
const HEAD = "'Bricolage Grotesque', serif";
const SANS = "'Bricolage Grotesque', sans-serif";
const INK = '#2b2420';
// What a first-time visitor sees, so nobody starts from a blank page.
const STARTERS = 3; // ideas a side, for a first visit or a vibe pack
const first = (list, count = STARTERS) => list.slice(0, count).join('\n');
const EXAMPLE = { in: first(IDEAS.in), out: first(IDEAS.out) };

// Color themes: page, the two notes, their tape, label colors (ai, ao) and sticker colors.
const THEMES = [
  { name: 'Matcha', paper: '#e9e4cf', in: '#d6e6b8', out: '#fdf6e3', tape: '#f3e3a0', ai: '#4f7a2a', ao: '#b0522f', pop: ['#8fb85a', '#e8b54a', '#d9744f'] },
  { name: 'Cherry cola', paper: '#7a1f2e', in: '#ffe3e6', out: '#fff4e2', tape: '#f2b8c0', ai: '#c2203f', ao: '#6b2a1f', pop: ['#ff5a6e', '#ffd1dc', '#ffb347'], light: true },
  { name: 'Butter', paper: '#fbe9a6', in: '#fffdf3', out: '#d9e8fb', tape: '#ffffff', ai: '#c93d22', ao: '#2f5fc4', pop: ['#ff6b4a', '#4a86e8', '#ffb000'] },
  { name: 'Blueberry milk', paper: '#c8d4f5', in: '#fdfbff', out: '#e7dcff', tape: '#ffe08a', ai: '#3d4fc4', ao: '#8a3fb5', pop: ['#ff7aa8', '#ffd04d', '#6c7cf0'] },
  { name: 'After dark', paper: '#17151f', in: '#e4ffb0', out: '#ffc2dd', tape: '#8b84a8', ai: '#3f6b12', ao: '#b0175e', pop: ['#c6ff4a', '#ff6fb5', '#7ad7ff'], light: true },
  // Screen approximation of Pantone 14-4812, the 2027 color of the year.
  { name: 'Aqua Splash', paper: '#bfe8e8', fade: ['#85ced1', '#d9f1e8', '#ffd9cf'], in: '#f1fffc', out: '#fff4f0', tape: '#fff1a8', ai: '#0e6a6f', ao: '#a8321c', pop: ['#ff7a66', '#ffd24d', '#12868d'] },
];
const AQUA = THEMES.length - 1; // the starting color

const $ = (id) => document.getElementById(id);
const canvas = $('card');
const ctx = canvas.getContext('2d');
// Older iPhones (before iOS 16) lack roundRect: square corners beat a blank page.
if (!ctx.roundRect) ctx.roundRect = function (x, y, width, height) { this.rect(x, y, width, height); };
const taps = $('taps');
const board = canvas.parentElement;
// Counts what people see as one character, so an emoji is never cut in half.
const segmenter = window.Intl?.Segmenter && new Intl.Segmenter();
const characters = (text) => (segmenter ? Array.from(segmenter.segment(text), (part) => part.segment) : Array.from(text));
const nameBox = $('name');
const boxes = { in: $('in'), out: $('out') };
const format = () => document.querySelector('input[name="format"]:checked').value;
const lines = (list) => boxes[list].value.split('\n').map((line) => line.trim()).filter(Boolean);

let seed = 0; // picks the tilt and stickers
let theme = AQUA; // picks the colors
boxes.in.value = EXAMPLE.in;
boxes.out.value = EXAMPLE.out;
try {
  const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
  nameBox.value = String(saved.name ?? '');
  // An untouched five-idea example from an earlier visit gets the shorter one.
  const restored = (list) => (saved[list] === first(IDEAS[list], 5) ? EXAMPLE[list] : String(saved[list] ?? EXAMPLE[list]));
  boxes.in.value = restored('in');
  boxes.out.value = restored('out');
  seed = Number(saved.seed) || 0;
  theme = THEMES[saved.theme] && (saved.v === 2 || saved.theme) ? Number(saved.theme) : AQUA;
  if (saved.format === 'post') document.querySelector('input[value="post"]').checked = true;
} catch {
  // Saved list is unreadable or storage is blocked: start fresh.
}

const save = () => {
  if (borrowed) return;
  try {
    localStorage.setItem(KEY, JSON.stringify({ name: nameBox.value, in: boxes.in.value, out: boxes.out.value, seed, theme, format: format(), v: 2 }));
  } catch {
    // Storage is blocked: the list still works, it just isn't remembered.
  }
};

// The same seed always gives the same look.
const dice = () => {
  let state = (seed % 2147483646) + 1;
  for (let i = 0; i < 3; i++) state = (state * 48271) % 2147483647;
  return () => (state = (state * 48271) % 2147483647) / 2147483647;
};

// Breaks text into lines no wider than `width`, splitting words only if they must be.
const wrap = (text, width) => {
  const out = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width <= width) {
      line = next;
      continue;
    }
    if (line) out.push(line);
    line = '';
    for (const char of characters(word)) {
      if (line && ctx.measureText(line + char).width > width) {
        out.push(line);
        line = '';
      }
      line += char;
    }
  }
  if (line) out.push(line);
  return out;
};

const longestWord = (text) => Math.max(...text.split(/\s+/).map((word) => ctx.measureText(word).width));

// Wraps into lines of similar length, so a single word is never left dangling.
const balance = (text, width) => {
  const count = wrap(text, width).length;
  // Never narrower than the longest word, or it would be cut in two.
  const least = Math.max(width / 2, longestWord(text));
  let narrow = width;
  while (count > 1 && narrow - 8 >= least && wrap(text, narrow - 8).length === count) narrow -= 8;
  return wrap(text, narrow);
};

// Faint prompts shown on an empty note. They are never part of the saved image.
const GHOSTS = { in: ['your first in…', 'and another…', 'one more…'], out: ['your first out…', 'and another…', 'one more…'] };
let exporting = false;

// Where each item landed, so a tap on the image can find it.
let spots = [];

const shape = {
  star: (r) => {
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const d = i % 2 ? r * 0.5 : r;
      ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d);
    }
  },
  heart: (r) => {
    ctx.moveTo(0, r * 0.85);
    ctx.bezierCurveTo(-r * 1.5, -r * 0.1, -r * 0.7, -r * 1.2, 0, -r * 0.4);
    ctx.bezierCurveTo(r * 0.7, -r * 1.2, r * 1.5, -r * 0.1, 0, r * 0.85);
  },
  flower: (r) => {
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const x = Math.cos(a) * r * 0.55;
      const y = Math.sin(a) * r * 0.55;
      ctx.moveTo(x + r * 0.42, y);
      ctx.arc(x, y, r * 0.42, 0, Math.PI * 2);
    }
  },
  sparkle: (r) => {
    ctx.moveTo(0, -r);
    for (const [x, y] of [[r, 0], [0, r], [-r, 0], [0, -r]]) ctx.quadraticCurveTo(0, 0, x, y);
  },
};

// A die-cut sticker: a white edge and a soft shadow around the shape.
const sticker = (kind, x, y, r, color, angle) => {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  shape[kind](r);
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.lineWidth = 24;
  ctx.strokeStyle = '#ffffff';
  ctx.shadowColor = 'rgba(40, 20, 10, 0.3)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 8;
  ctx.stroke();
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.fillStyle = color;
  ctx.fill();
  if (kind === 'flower') {
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
    ctx.fillStyle = '#ffe27a';
    ctx.fill();
  }
  ctx.restore();
};

const tape = (x, y, angle, color) => {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = 0.75;
  ctx.fillStyle = color;
  ctx.beginPath();
  // Torn ends.
  ctx.moveTo(-120, -32);
  ctx.lineTo(120, -32);
  for (let i = 1; i <= 8; i++) ctx.lineTo(120 + (i % 2 ? -10 : 0), -32 + i * 8);
  ctx.lineTo(-120, 32);
  for (let i = 1; i <= 8; i++) ctx.lineTo(-120 + (i % 2 ? 10 : 0), 32 - i * 8);
  ctx.fill();
  ctx.restore();
};

// Set by draw() to suit how much there is to fit.
let HEADING = 196; // room above a note's first item
let FOOT = 28;
let LEAD = 0.12; // space between ideas, as a share of the writing size
let LARGEST = 66;

// The largest handwriting at which both notes fit.
const fit = (items, width, room, stacked) => {
  // First choose a size that keeps every idea on one line. Very long ones may still wrap.
  let fallback;
  // Capped so short lists don't turn into shouting: notes side by side in a post are half as wide.
  for (let font = LARGEST; ; font -= 2) {
    ctx.font = `500 ${font}px ${HAND}`;
    const wrapped = items.map((list) => list.map((item) => balance(item, width - 90 - MARK)));
    // A note is never shorter than three lines, so a new list still looks like a note.
    const height = (list) => HEADING + FOOT + Math.max(3 * font * 1.22, list.reduce((sum, item) => sum + item.length * font * 1.1 + font * LEAD, 0));
    const heights = wrapped.map(height);
    const total = stacked ? heights[0] + heights[1] : Math.max(...heights);
    const fits = { font, wrapped, heights: stacked ? heights : heights.map(() => total) };
    // A word is only ever split if it is too long even at the smallest size.
    // Text with no spaces (Chinese, say) is allowed to break, or it would shrink the whole list.
    const room1 = width - 90 - MARK;
    const whole = items.flat().every((item) => item.split(/\s+/).every((word) => {
      const size = ctx.measureText(word).width;
      return size <= room1 || (size * 40) / font > room1;
    }));
    if (total <= room && whole) {
      if (wrapped.every((list) => list.every((item) => item.length === 1))) return fits;
      fallback ??= fits;
    }
    // In a Story, big writing matters more than keeping a long idea on one line.
    if (font <= (stacked ? 54 : 40) && fallback) return fallback;
    if ((font <= 28 && total <= room) || font <= 16) return fits;
  }
};

// A torn strip of paper, centred on the origin.
const torn = (width, height) => {
  const teeth = 26;
  ctx.beginPath();
  ctx.moveTo(-width / 2, -height / 2);
  for (let i = 1; i <= teeth; i++) ctx.lineTo(-width / 2 + (width * i) / teeth, -height / 2 + (i % 2 ? 9 : 0) + (i % 3) * 2);
  for (let i = 0; i <= teeth; i++) ctx.lineTo(width / 2 - (width * i) / teeth, height / 2 - (i % 2 ? 11 : 0) - (i % 5) * 1.5);
  ctx.closePath();
};

const MARK = 72; // room for the heart or cross beside each idea

const note = (list, { x, y, width, height, angle, font, wrapped, ghost }, colors) => {
  const accent = list === 'in' ? colors.ai : colors.ao;
  ctx.save();
  ctx.translate(x + width / 2, y + height / 2);
  ctx.rotate(angle);
  ctx.shadowColor = 'rgba(40, 20, 10, 0.28)';
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 18;
  torn(width, height);
  ctx.fillStyle = colors[list];
  ctx.fill();
  ctx.shadowColor = 'transparent';

  // The label.
  const title = list === 'in' ? 'IN' : 'OUT';
  ctx.textAlign = 'center';
  const small = HEADING < 180;
  const pill = small ? 92 : 116;
  ctx.font = `800 ${small ? 64 : 84}px ${HEAD}`;
  const wide = ctx.measureText(title).width + 90;
  ctx.save();
  ctx.translate(0, -height / 2 + (small ? 84 : 112));
  ctx.rotate(-0.03);
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.roundRect(-wide / 2, -pill / 2 - 2, wide, pill, pill / 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(title, 0, small ? 21 : 28);
  ctx.restore();

  // The ideas line up on the left, and the whole block sits in the middle.
  ctx.font = `500 ${font}px ${HAND}`;
  const left = -(Math.max(...wrapped.flat().map((line) => ctx.measureText(line).width)) + MARK) / 2;
  let top = -height / 2 + HEADING;
  ctx.textAlign = 'left';
  wrapped.forEach((item, index) => {
    const tall = item.length * font * 1.1 + font * LEAD;
    ctx.globalAlpha = ghost ? 0.38 : 1;
    if (!(ghost && exporting)) {
      ctx.fillStyle = accent;
      ctx.fillText(list === 'in' ? '♥' : '✗', left, top + font * 0.85);
      ctx.fillStyle = INK;
      item.forEach((line, i) => ctx.fillText(line, left + MARK, top + font * 0.85 + i * font * 1.1));
    }
    ctx.globalAlpha = 1;
    spots.push({ list, index, matrix: ctx.getTransform(), left: -width / 2, top, width, height: tall });
    top += tall;
  });
  ctx.restore();
  tape(x + width / 2, y + 4, -angle * 1.6, colors.tape);
};

const draw = () => {
  const story = format() === 'story';
  const W = 1080;
  const H = story ? 1920 : 1350;
  if (canvas.height !== H) canvas.height = H;
  board.dataset.format = format();
  const random = dice();
  const colors = THEMES[theme];
  const tilt = () => (0.018 + random() * 0.02);
  const ink = colors.light ? '#fff6ee' : INK;
  spots = [];

  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = colors.paper;
  if (colors.fade) {
    ctx.fillStyle = ctx.createLinearGradient(0, 0, 0, H);
    colors.fade.forEach((color, i) => ctx.fillStyle.addColorStop([0, 0.55, 1][i], color));
  }
  ctx.fillRect(0, 0, W, H);
  // Dotted journal paper.
  ctx.fillStyle = colors.light ? 'rgba(255, 255, 255, 0.14)' : 'rgba(70, 50, 30, 0.17)';
  for (let y = 18; y < H; y += 36) {
    for (let x = 18; x < W; x += 36) ctx.fillRect(x, y, 4, 4);
  }

  const name = nameBox.value.trim();
  const ghosts = ['in', 'out'].map((list) => !lines(list).length);
  const items = ['in', 'out'].map((list, i) => (ghosts[i] ? GHOSTS[list] : lines(list).slice(0, MOST)));
  const total = items[0].length + items[1].length;
  const longest = Math.max(items[0].length, items[1].length);

  // Long lists get a smaller heading and tighter notes, so the writing stays readable.
  // A post stacks its notes while the lists are short, and puts them side by side after that.
  const stacked = story || longest <= 5;
  const compact = story ? total > 9 : true;
  HEADING = compact ? 140 : 196;
  FOOT = compact ? 20 : 28;
  LEAD = total <= 8 && story ? 0.34 : 0.12;
  LARGEST = story ? (total <= 8 ? 72 : 56) : 54;

  // Stories keep the top and bottom clear for the app's own buttons.
  const head = story ? (compact ? 80 : 150) : 6;
  const size = story ? (compact ? 220 : 300) : 170;
  const year = head + (story ? (compact ? 300 : 370) : 236);
  ctx.save();
  ctx.translate(W / 2, head + 70);
  ctx.rotate(-0.05);
  ctx.textAlign = 'center';
  ctx.fillStyle = ink;
  ctx.font = `700 ${story ? 72 : 56}px ${HAND}`;
  ctx.fillText(name ? `${name}’s official` : 'my official', -60, 0, 640);
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.fillStyle = ink;
  ctx.font = `800 ${size}px ${HEAD}`;
  ctx.fillText('2027', W / 2, year);

  const top = year + (story ? (compact ? 45 : 90) : 34);
  const bottom = story ? (compact ? 1770 : 1725) : 1272;
  const gap = stacked ? (compact ? 24 : 44) : 0;
  const width = stacked ? (story ? (compact ? 900 : 810) : 780) : 516;
  const { font, wrapped, heights } = fit(items, width, bottom - top - gap, stacked);
  const used = stacked ? heights[0] + heights[1] : Math.max(...heights);
  const start = top + Math.max(bottom - top - gap - used, 0) / 2;
  const inset = (W - width) / 2 - (stacked && !compact ? 65 : stacked ? 24 : 0);
  const places = stacked
    ? [{ x: Math.max(inset, 30), y: start }, { x: W - width - Math.max(inset, 30), y: start + heights[0] + gap }]
    : [{ x: 16, y: start }, { x: W - 16 - width, y: start + 12 }];
  ['in', 'out'].forEach((list, i) => {
    note(list, { ...places[i], width, height: heights[i], angle: (i ? 1 : -1) * tilt() * (compact ? 0.5 : 1), font, wrapped: wrapped[i], ghost: ghosts[i] }, colors);
  });

  const kinds = ['star', 'heart', 'flower', 'sparkle'];
  const first = Math.floor(random() * kinds.length);
  // Only the margins, so a sticker never hides an item.
  let stickers = [[945, 100, 62], [135, 200, 48], [70, H - 46, 30], [1010, H - 46, 30]];
  if (story && !compact) stickers = [[930, head + 90, 70], [120, head + 250, 48], [960, places[0].y + heights[0] / 2, 70], [115, places[1].y + heights[1] / 2, 70]];
  else if (story) stickers = [[930, head + 90, 70], [130, head + 230, 48], [90, H - 110, 44], [990, H - 110, 44]];
  stickers.forEach(([x, y, r], i) => {
    sticker(kinds[(first + i) % kinds.length], x, y, r, colors.pop[i % colors.pop.length], (random() - 0.5) * 0.7);
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = ink;
  ctx.font = `700 34px ${SANS}`;
  ctx.fillText('make yours at insandouts.iammei.com', W / 2, H - (story ? (compact ? 80 : 100) : 28));

  const spoken = (list) => lines(list).slice(0, MOST).join(', ') || 'nothing yet';
  canvas.setAttribute('aria-label', `Your 2027 list. In: ${spoken('in')}. Out: ${spoken('out')}.`);
};

// A short message, shown on screen and read out by screen readers.
let hiding;
const say = (message) => {
  const status = $('status');
  status.textContent = message;
  clearTimeout(hiding);
  hiding = setTimeout(() => (status.textContent = ''), 3000);
};

// Earlier versions of the list, newest last. Typing has the browser's own undo, so it clears these.
const past = [];
// A friend's list is not saved over yours until you change something.
let borrowed = false;
const remember = () => {
  borrowed = false;
  past.push({ in: boxes.in.value, out: boxes.out.value, seed, theme, visiting: !$('borrowed').hidden });
  if (past.length > 50) past.shift();
};
const forget = () => {
  borrowed = false;
  past.length = 0;
};
const undo = () => {
  const last = past.pop();
  if (!last) return;
  boxes.in.value = last.in;
  boxes.out.value = last.out;
  seed = last.seed;
  theme = last.theme;
  $('borrowed').hidden = !last.visiting;
  update();
  say('Undone');
  // A hidden button drops focus, so pass it on.
  if (!past.length) $('remix').focus({ preventScroll: true });
};

// Swaps a suggested idea for another. Anything the person wrote is left alone.
const swap = (index) => {
  const { list, index: line } = spots[index];
  const now = lines(list);
  if (!IDEAS[list].includes(now[line])) return boxes[list].focus();
  const spare = IDEAS[list].filter((idea) => !now.includes(idea));
  if (!spare.length) return;
  const old = now[line];
  remember();
  now[line] = spare[Math.floor(Math.random() * spare.length)];
  boxes[list].value = now.join('\n');
  update();
  say(`Swapped “${old}” for “${now[line]}”`);
};

// Real buttons laid over the drawn items, for tapping, keyboards and screen readers.
// They are reused between redraws, so focus stays where it is.
const overlay = () => {
  while (taps.children.length < spots.length) {
    const button = document.createElement('button');
    button.type = 'button';
    const at = taps.children.length;
    button.addEventListener('click', () => swap(at));
    taps.append(button);
  }
  [...taps.children].forEach((button, i) => {
    const spot = spots[i];
    button.hidden = !spot;
    if (!spot) return;
    const { list, index, matrix, top, width, height } = spot;
    const middle = matrix.transformPoint(new DOMPoint(0, top + height / 2));
    button.style.cssText = `left:${(middle.x / canvas.width) * 100}%;top:${(middle.y / canvas.height) * 100}%;`
      + `width:${(width / canvas.width) * 100}%;height:${(height / canvas.height) * 100}%;rotate:${Math.atan2(matrix.b, matrix.a)}rad`;
    const text = lines(list)[index];
    const where = list === 'in' ? 'In' : 'Out';
    button.setAttribute('aria-label', !text ? `Add to your ${where} list` : IDEAS[list].includes(text) ? `${where}: ${text}. Swap for another idea` : `${where}: ${text}. Edit`);
  });
};

const wide = matchMedia('(min-width: 960px)');
const tall = matchMedia('(min-height: 800px)');
// Both boxes are as tall as the longer list, including lines that wrap on a narrow screen.
const size = () => {
  const both = Object.values(boxes);
  const rows = Math.min(Math.max(wide.matches ? 5 : 3, ...both.map((box) => box.value.split('\n').length)), MOST);
  both.forEach((box) => {
    box.rows = rows;
    box.style.minHeight = '';
  });
  // Beside the image the boxes stretch to fill, so only the stacked layout needs measuring.
  if (wide.matches) return;
  const tallest = Math.max(...both.map((box) => box.scrollHeight + box.offsetHeight - box.clientHeight));
  both.forEach((box) => (box.style.minHeight = `${tallest}px`));
};

let page = 0;
const suggest = () => {
  for (const list of ['in', 'out']) {
    const section = document.querySelector(`[data-list="${list}"]`);
    const taken = lines(list);
    const spare = IDEAS[list].filter((idea) => !taken.includes(idea));
    const start = spare.length ? (page * 3) % spare.length : 0;
    // More ideas when a list is empty, or when there is room beside the image.
    // Short desktop windows get two, so the editor stays level with the image.
    const many = wide.matches && !tall.matches ? 2 : !taken.length ? 5 : 3;
    const shown = taken.length < MOST ? [...spare.slice(start), ...spare.slice(0, start)].slice(0, many) : [];
    section.querySelector('.chips').replaceChildren(
      ...shown.map((idea) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.textContent = `+ ${idea}`;
        chip.addEventListener('click', () => {
          remember();
          boxes[list].value = [...lines(list), idea].join('\n');
          update();
          // The pressed chip is gone, so hand focus to what is left.
          (section.querySelector('.chips button') ?? boxes[list]).focus({ preventScroll: true });
        });
        return chip;
      }),
    );
    const count = taken.length > MOST ? `Only the first ${MOST} fit` : `${taken.length} of ${MOST}`;
    section.querySelector('.count').textContent = count;
  }
  size();
};

const update = () => {
  document.querySelector(`input[name="theme"][value="${theme}"]`).checked = true;
  const look = THEMES[theme];
  const root = document.documentElement.style;
  root.setProperty('--page', look.paper);
  root.setProperty('--fade', look.fade ? `linear-gradient(160deg, ${look.fade[0]}, ${look.fade[1]} 55%, ${look.fade[2]})` : 'none');
  root.setProperty('--page-ink', look.light ? '#fff6ee' : INK);
  root.setProperty('--dots', look.light ? 'rgba(255, 255, 255, 0.14)' : 'rgba(70, 50, 30, 0.18)');
  root.setProperty('--accent', look.light ? look.pop[2] : look.ao);
  root.setProperty('--primary', look.light ? '#fff6ee' : INK);
  root.setProperty('--primary-ink', look.light ? INK : '#ffffff');
  root.setProperty('--note-in', look.in);
  root.setProperty('--note-out', look.out);
  document.querySelector('meta[name="theme-color"]').content = look.paper;
  suggest();
  draw();
  overlay();
  // Nothing to post yet, so nothing to download.
  const empty = !lines('in').length && !lines('out').length;
  $('download').disabled = $('share').disabled = empty;
  $('undo').hidden = !past.length;
  $('more').hidden = ['in', 'out'].every((list) => lines(list).length >= MOST);
  save();
};

const shorten = (text) => text.split('\n').map((line) => characters(line).slice(0, LONGEST).join('')).join('\n');

// Keeps each line short, without moving the cursor.
const trim = (box) => {
  const short = shorten(box.value);
  if (short === box.value) return;
  const at = shorten(box.value.slice(0, box.selectionStart)).length;
  box.value = short;
  box.setSelectionRange(at, at);
};

for (const box of Object.values(boxes)) {
  box.addEventListener('input', (event) => {
    forget();
    if (!event.isComposing) trim(box);
    update();
  });
  box.addEventListener('compositionend', () => {
    trim(box);
    update();
  });
}
nameBox.addEventListener('input', () => {
  // Putting your name on it makes it yours, so it is saved.
  borrowed = false;
  update();
});
document.querySelectorAll('input[name="format"]').forEach((input) => input.addEventListener('change', update));
$('remix').addEventListener('click', () => {
  remember();
  seed++;
  // The next color each time, so five taps show them all.
  theme = (theme + 1) % THEMES.length;
  update();
  say(`New look: ${THEMES[theme].name}`);
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    canvas.animate({ rotate: ['0deg', '-2deg', '1.5deg', '0deg'], scale: [1, 0.97, 1.01, 1] }, 320);
  }
});
$('clear').addEventListener('click', () => {
  if (!lines('in').length && !lines('out').length) return;
  remember();
  boxes.in.value = '';
  boxes.out.value = '';
  update();
  if (matchMedia('(pointer: fine)').matches) boxes.in.focus();
  say('Cleared. Undo brings it back.');
});
$('undo').addEventListener('click', undo);
// Cmd+Z or Ctrl+Z too, except in a text box, which undoes its own typing.
document.addEventListener('keydown', (event) => {
  if (!(event.metaKey || event.ctrlKey) || event.shiftKey || event.key.toLowerCase() !== 'z') return;
  if (event.target.matches?.('textarea, input[type="text"]') || !past.length) return;
  event.preventDefault();
  undo();
});
$('form').addEventListener('submit', (event) => event.preventDefault());
$('more').addEventListener('click', () => {
  page++;
  suggest();
});

// Runs `take` on the image without the faint prompts, then puts them back.
const clean = (take) => {
  exporting = true;
  draw();
  take();
  exporting = false;
  draw();
};

const picture = () =>
  new Promise((resolve, reject) =>
    clean(() =>
      canvas.toBlob(
        (blob) => (blob ? resolve(new File([blob], '2027-in-and-out.png', { type: 'image/png' })) : reject()),
        'image/png',
      ),
    ),
  );

// Browsers inside social apps often ignore downloads, so show the picture to press and hold.
const inApp = /Instagram|FBAN|FBAV|TikTok|musical_ly|BytedanceWebview|Line\//i.test(navigator.userAgent);

$('download').addEventListener('click', async () => {
  if (inApp) {
    clean(() => ($('saved').src = canvas.toDataURL('image/png')));
    return $('save').showModal();
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(await picture());
  link.download = '2027-in-and-out.png';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  say('Image downloaded');
});

// The list travels inside the link itself, after the #, so it never reaches a server.
const pack = (data) =>
  btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(data)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unpack = (text) =>
  JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))));

const link = () => {
  const base = location.origin + location.pathname;
  const [first, second] = ['in', 'out'].map((list) => lines(list).slice(0, MOST));
  if (!first.length && !second.length) return base;
  return `${base}#list=${pack({ in: first, out: second, from: nameBox.value.trim(), theme })}`;
};

$('copy').addEventListener('click', async () => {
  const url = link();
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) return await navigator.share({ text: 'Steal my 2027 list', url });
    await navigator.clipboard.writeText(url);
    say('Link copied. Your friend can steal your list.');
  } catch (error) {
    if (error.name !== 'AbortError') say('Could not copy the link.');
  }
});

// Opening a friend's link puts their list on the page, ready to change.
let mine;
const steal = () => {
  if (!location.hash.startsWith('#list=')) return;
  let theirs;
  try {
    theirs = unpack(location.hash.slice(6));
  } catch {
    say('That link is broken, so here is your own list.');
  }
  // Drop it from the address, so a reload does not bring it back over later changes.
  window.history.replaceState(null, '', location.pathname + location.search);
  if (!theirs) return;
  if (!Array.isArray(theirs.in) && !Array.isArray(theirs.out)) return say('That link is broken, so here is your own list.');
  const clean = (list) => (Array.isArray(list) ? shorten(list.slice(0, MOST).map((item) => String(item).replace(/\s+/g, ' ')).join('\n')) : '');
  // A second friend's link must not replace the list to get back.
  if ($('borrowed').hidden) mine = { in: boxes.in.value, out: boxes.out.value, theme };
  remember();
  boxes.in.value = clean(theirs.in);
  boxes.out.value = clean(theirs.out);
  borrowed = true;
  if (Number.isInteger(theirs.theme) && THEMES[theirs.theme]) theme = theirs.theme;
  const from = characters(String(theirs.from ?? '')).slice(0, 20).join('');
  $('borrowed-text').textContent = `You're stealing ${from ? `${from}’s` : 'a friend’s'} list. Change anything.`;
  $('borrowed').hidden = false;
  update();
};
$('restore').addEventListener('click', () => {
  remember();
  boxes.in.value = mine.in;
  boxes.out.value = mine.out;
  theme = mine.theme;
  $('borrowed').hidden = true;
  update();
  $('remix').focus({ preventScroll: true });
});
addEventListener('hashchange', steal);

// One tap fills both lists.
$('packs').append(
  ...Object.entries(PACKS).map(([name, lists]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = name;
    button.addEventListener('click', () => {
      remember();
      boxes.in.value = first(lists.in);
      boxes.out.value = first(lists.out);
      update();
      say(`Loaded ${name}. Undo brings your list back.`);
    });
    return button;
  }),
);

// Phones can hand the picture straight to a chat or photo library.
const share = $('share');
if (navigator.canShare?.({ files: [new File([], 'x.png', { type: 'image/png' })] })) {
  share.hidden = false;
  // Phones lead with Share; computers keep Download first.
  const phone = matchMedia('(pointer: coarse)').matches;
  $(phone ? 'download' : 'share').classList.remove('primary');
  share.addEventListener('click', async () => {
    try {
      await navigator.share({ files: [await picture()] });
    } catch (error) {
      // Closing the share sheet is fine; anything else needs another way out.
      if (error.name !== 'AbortError') say('Sharing failed. Try Download instead.');
    }
  });
}

$('themes').append(
  ...THEMES.map(({ name, paper, fade, in: note }, i) => {
    const label = document.createElement('label');
    label.title = name;
    label.innerHTML = `<input type="radio" name="theme" value="${i}" /><span></span>`;
    label.firstChild.setAttribute('aria-label', name);
    label.lastChild.style.background = fade ? `linear-gradient(135deg, ${fade.join(', ')})` : `linear-gradient(135deg, ${paper} 50%, ${note} 50%)`;
    label.firstChild.addEventListener('change', () => {
      remember();
      theme = i;
      update();
      say(name);
    });
    return label;
  }),
);
$('themes').querySelector('label:last-child input').closest('label').style.order = -1;

// Browsers may show a focus ring after a click on a color or size, so note how it was picked.
document.addEventListener('pointerdown', () => document.body.classList.add('pointer'));
document.addEventListener('keydown', () => document.body.classList.remove('pointer'));

update();
steal();
// Redraw once the web fonts arrive, including ones fetched later for other alphabets.
const redraw = () => {
  draw();
  overlay();
};
document.fonts.addEventListener('loadingdone', redraw);
wide.addEventListener('change', suggest);
tall.addEventListener('change', suggest);
addEventListener('resize', size);
Promise.all([`800 300px ${HEAD}`, `500 60px ${HAND}`, `700 34px ${SANS}`].map((font) => document.fonts.load(font)))
  .then(redraw, () => {});
