const IDEAS = {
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
const MOST = 8; // lines per note, so the image stays readable
const LONGEST = 40; // characters in a line
const KEY = 'in-out-2027';
const HAND = "'Caveat', cursive";
const HEAD = "'Anton', Impact, sans-serif";
const SANS = "'DM Sans', system-ui, sans-serif";
const INK = '#2b2420';
// What a first-time visitor sees, so nobody starts from a blank page.
const EXAMPLE = { in: IDEAS.in.slice(0, 5).join('\n'), out: IDEAS.out.slice(0, 5).join('\n') };

const PALETTES = [
  { paper: '#e9dfc8', in: '#d8ecc4', out: '#ffc9d6', tape: '#f3e3a0', pop: ['#ff6b5e', '#ffc53d', '#6fa8ff'] },
  { paper: '#f6d9df', in: '#fff3b8', out: '#cfe4ff', tape: '#ffffff', pop: ['#e8447a', '#ffb000', '#5b8def'] },
  { paper: '#cfdcc3', in: '#fffaf0', out: '#ffd2b0', tape: '#f6c6cf', pop: ['#d9482b', '#ffd23f', '#7a5cd6'] },
  { paper: '#c9d8f0', in: '#fdfbf3', out: '#e6d4ff', tape: '#ffe08a', pop: ['#ff5d8f', '#ffc53d', '#2fae86'] },
  { paper: '#3a2b2f', in: '#ffe9ec', out: '#e4f5cf', tape: '#d9b98c', pop: ['#ff5a4e', '#ffcc33', '#78b7ff'], light: true },
];

const $ = (id) => document.getElementById(id);
const canvas = $('card');
const ctx = canvas.getContext('2d');
const taps = $('taps');
const board = canvas.parentElement;
// Counts what people see as one character, so an emoji is never cut in half.
const segmenter = window.Intl?.Segmenter && new Intl.Segmenter();
const characters = (text) => (segmenter ? Array.from(segmenter.segment(text), (part) => part.segment) : Array.from(text));
const nameBox = $('name');
const boxes = { in: $('in'), out: $('out') };
const format = () => document.querySelector('input[name="format"]:checked').value;
const lines = (list) => boxes[list].value.split('\n').map((line) => line.trim()).filter(Boolean);

let seed = 0; // picks the colors, tilt and stickers
boxes.in.value = EXAMPLE.in;
boxes.out.value = EXAMPLE.out;
try {
  const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
  nameBox.value = String(saved.name ?? '');
  boxes.in.value = String(saved.in ?? EXAMPLE.in);
  boxes.out.value = String(saved.out ?? EXAMPLE.out);
  seed = Number(saved.seed) || 0;
  if (saved.format === 'post') document.querySelector('input[value="post"]').checked = true;
} catch {
  // Saved list is unreadable or storage is blocked: start fresh.
}

const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify({ name: nameBox.value, in: boxes.in.value, out: boxes.out.value, seed, format: format() }));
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

// Wraps into lines of similar length, so a single word is never left dangling.
const balance = (text, width) => {
  const count = wrap(text, width).length;
  let narrow = width;
  while (count > 1 && narrow > width / 2 && wrap(text, narrow - 8).length === count) narrow -= 8;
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

const HEADING = 168; // room above a note's first item
const FOOT = 28;

// The largest handwriting at which both notes fit.
const fit = (items, width, room, stacked) => {
  // First choose a size that keeps every idea on one line. Very long ones may still wrap.
  let fallback;
  for (let font = 66; ; font -= 2) {
    ctx.font = `700 ${font}px ${HAND}`;
    const wrapped = items.map((list) => list.map((item) => balance(item, width - 70)));
    // A note is never shorter than three lines, so a new list still looks like a note.
    const height = (list) => HEADING + FOOT + Math.max(3 * font * 1.07, list.reduce((sum, item) => sum + item.length * font * 0.95 + font * 0.12, 0));
    const heights = wrapped.map(height);
    const total = stacked ? heights[0] + heights[1] : Math.max(...heights);
    const fits = { font, wrapped, heights: stacked ? heights : heights.map(() => total) };
    if (total <= room) {
      if (wrapped.every((list) => list.every((item) => item.length === 1))) return fits;
      fallback ??= fits;
    }
    if (font <= 40 && fallback) return fallback;
    if (font <= 28) return fits;
  }
};

const note = (list, { x, y, width, height, angle, font, wrapped, ghost }, colors) => {
  ctx.save();
  ctx.translate(x + width / 2, y + height / 2);
  ctx.rotate(angle);
  ctx.shadowColor = 'rgba(40, 20, 10, 0.28)';
  ctx.shadowBlur = 30;
  ctx.shadowOffsetY = 16;
  ctx.fillStyle = colors[list];
  ctx.fillRect(-width / 2, -height / 2, width, height);
  ctx.shadowColor = 'transparent';

  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  ctx.font = `100px ${HEAD}`;
  ctx.fillText(list === 'in' ? 'IN  ♡' : 'OUT  ✗', 0, -height / 2 + 122);
  ctx.font = `700 ${font}px ${HAND}`;
  let top = -height / 2 + HEADING;
  wrapped.forEach((item, index) => {
    const tall = item.length * font * 0.95 + font * 0.12;
    ctx.globalAlpha = ghost ? 0.38 : 1;
    if (!(ghost && exporting)) item.forEach((line, i) => ctx.fillText(line, 0, top + font * 0.8 + i * font * 0.95));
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
  const colors = PALETTES[seed % PALETTES.length];
  const tilt = () => (0.018 + random() * 0.02);
  const ink = colors.light ? '#fff6ee' : INK;
  spots = [];

  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = colors.paper;
  ctx.fillRect(0, 0, W, H);
  // Dotted journal paper.
  ctx.fillStyle = colors.light ? 'rgba(255, 255, 255, 0.14)' : 'rgba(70, 50, 30, 0.17)';
  for (let y = 18; y < H; y += 36) {
    for (let x = 18; x < W; x += 36) ctx.fillRect(x, y, 4, 4);
  }

  // Stories keep the top and bottom clear for the app's own buttons.
  const head = story ? 200 : 40;
  const name = nameBox.value.trim();
  ctx.save();
  ctx.translate(W / 2, head + 70);
  ctx.rotate(-0.05);
  ctx.textAlign = 'center';
  ctx.fillStyle = ink;
  ctx.font = `700 72px ${HAND}`;
  ctx.fillText(name ? `${name}’s official` : 'my official', -60, 0, 640);
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.fillStyle = ink;
  ctx.font = `${story ? 300 : 220}px ${HEAD}`;
  ctx.fillText('2027', W / 2, head + (story ? 370 : 290));

  const ghosts = ['in', 'out'].map((list) => !lines(list).length);
  const items = ['in', 'out'].map((list, i) => (ghosts[i] ? GHOSTS[list] : lines(list).slice(0, MOST)));
  const top = story ? 615 : 385;
  const bottom = story ? 1725 : 1270;
  const gap = story ? 54 : 0;
  const width = story ? 780 : 494;
  const { font, wrapped, heights } = fit(items, width, bottom - top - gap, story);
  const spare = bottom - top - gap - (story ? heights[0] + heights[1] : Math.max(...heights));
  const start = top + Math.max(spare, 0) / 2;
  const places = story
    ? [{ x: 70, y: start }, { x: W - 70 - width, y: start + heights[0] + gap }]
    : [{ x: 36, y: start }, { x: W - 36 - width, y: start + 30 }];
  ['in', 'out'].forEach((list, i) => {
    note(list, { ...places[i], width, height: heights[i], angle: (i ? 1 : -1) * tilt(), font, wrapped: wrapped[i], ghost: ghosts[i] }, colors);
  });

  const kinds = ['star', 'heart', 'flower', 'sparkle'];
  const first = Math.floor(random() * kinds.length);
  // Only the margins, so a sticker never hides an item.
  const places2 = story
    ? [[930, head + 90, 70], [120, head + 250, 48], [955, places[0].y + heights[0] / 2, 74], [125, places[1].y + heights[1] / 2, 74]]
    : [[945, 120, 66], [130, 250, 52], [75, H - 62, 34], [1005, H - 62, 34]];
  places2.forEach(([x, y, r], i) => {
    sticker(kinds[(first + i) % kinds.length], x, y, r, colors.pop[i % colors.pop.length], (random() - 0.5) * 0.7);
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = ink;
  ctx.font = `700 34px ${SANS}`;
  ctx.fillText('make yours at inout.iammei.com', W / 2, H - (story ? 130 : 30));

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
const history = [];
const remember = () => {
  history.push({ in: boxes.in.value, out: boxes.out.value, seed });
  if (history.length > 50) history.shift();
};
const forget = () => (history.length = 0);
const undo = () => {
  const last = history.pop();
  if (!last) return;
  boxes.in.value = last.in;
  boxes.out.value = last.out;
  seed = last.seed;
  update();
  say('Undone');
  // A disabled button drops focus, so pass it on.
  if (!history.length) $('remix').focus({ preventScroll: true });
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
let page = 0;
const suggest = () => {
  for (const list of ['in', 'out']) {
    const section = document.querySelector(`[data-list="${list}"]`);
    const taken = lines(list);
    const spare = IDEAS[list].filter((idea) => !taken.includes(idea));
    const start = spare.length ? (page * 4) % spare.length : 0;
    // More ideas when a list is empty, or when there is room beside the image.
    // Short desktop windows get two, so the editor stays level with the image.
    const many = wide.matches && !tall.matches ? 2 : !taken.length ? 6 : wide.matches ? 4 : 2;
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
    // Each box is as tall as its list, so there is no empty space to scroll past.
    boxes[list].rows = Math.min(Math.max(boxes[list].value.split('\n').length, 3), MOST);
  }
};

const update = () => {
  suggest();
  draw();
  overlay();
  // Nothing to post yet, so nothing to download.
  const empty = !lines('in').length && !lines('out').length;
  $('download').disabled = $('share').disabled = empty;
  $('undo').disabled = !history.length;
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
nameBox.addEventListener('input', update);
document.querySelectorAll('input[name="format"]').forEach((input) => input.addEventListener('change', update));
$('remix').addEventListener('click', () => {
  remember();
  seed++;
  update();
  say('New look');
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
  boxes.in.focus();
  say('Cleared. Undo brings it back.');
});
$('undo').addEventListener('click', undo);
// Cmd+Z or Ctrl+Z too, except in a text box, which undoes its own typing.
document.addEventListener('keydown', (event) => {
  if (!(event.metaKey || event.ctrlKey) || event.shiftKey || event.key.toLowerCase() !== 'z') return;
  if (event.target.matches('textarea, input[type="text"]') || !history.length) return;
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

$('copy').addEventListener('click', async () => {
  const url = 'https://inout.iammei.com/';
  try {
    await navigator.clipboard.writeText(url);
    say('Link copied');
  } catch {
    say(`Copy this link: ${url}`);
  }
});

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

update();
// Redraw once the web fonts arrive, including ones fetched later for other alphabets.
const redraw = () => {
  draw();
  overlay();
};
document.fonts.addEventListener('loadingdone', redraw);
wide.addEventListener('change', suggest);
tall.addEventListener('change', suggest);
Promise.all([`300px ${HEAD}`, `700 60px ${HAND}`, `700 34px ${SANS}`].map((font) => document.fonts.load(font)))
  .then(redraw, () => {});
