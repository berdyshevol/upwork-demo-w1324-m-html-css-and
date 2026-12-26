// The disc is a whole life so far. Everything drawn on it is a share of that life:
// a length of time divided by the age. All ages and lengths are counted in days.

const DAYS_IN = { day: 1, week: 7, month: 365.2425 / 12, year: 365.2425 };
const SLIDER_YEARS = 73;
const EVENT_COLORS = ['#ffc05c', '#96aef2', '#ff9b70', '#c49fea', '#7fd8d0', '#ffe37d'];

const $ = id => document.getElementById(id);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

let age = 5 * DAYS_IN.year;
let handTurn = 0;       // 0 is 12 o'clock, 1 is a full lap
let sinceTick = 0;      // seconds since the captions last changed
let paused = false;
let sliderHeld = false;
let birth = '';         // dates are kept as 'YYYY-MM-DD', so they compare as text
let events = [];        // { name, start, end, color }
let finding = null;     // the finding button being shown, if any

const chosen = group => document.querySelector(`input[name=${group}]:checked`).value;

// ---------- Time ----------

// One second of real time adds one chosen unit to the age.
// The hand covers the same share of the disc as that unit is of the life,
// so one lap is the whole life and the hand slows down as the life grows.
function advance(seconds) {
  const unit = DAYS_IN[chosen('speed')];
  age += seconds * unit;
  handTurn = (handTurn + seconds * unit / Math.max(age, unit)) % 1;
  sinceTick += seconds;
}

let lastFrame = performance.now();
function frame(now) {
  const seconds = Math.min(Math.max(now - lastFrame, 0) / 1000, 0.25);
  lastFrame = now;
  if (!paused && !sliderHeld) {
    advance(seconds);
    const ticked = sinceTick >= 1;
    if (ticked) sinceTick -= 1;
    if (ticked || !reducedMotion.matches) draw();
    if (ticked) write();
  }
  requestAnimationFrame(frame);
}

// Jump to an age and start again with the hand at 12 o'clock.
function setAge(days) {
  age = days;
  handTurn = 0;
  sinceTick = 0;
  refresh();
}

function refresh() {
  draw();
  write();
}

// ---------- Drawing ----------

// A pie wedge between two points on the circle, given in turns from 12 o'clock.
function wedge(from, to) {
  to = Math.min(to, from + 0.9999); // an arc cannot end exactly where it starts
  const point = turn => {
    const angle = turn * 2 * Math.PI;
    return `${(100 * Math.sin(angle)).toFixed(4)} ${(-100 * Math.cos(angle)).toFixed(4)}`;
  };
  const large = to - from > 0.5 ? 1 : 0;
  return `M0 0L${point(from)}A100 100 0 ${large} 1 ${point(to)}Z`;
}

function draw() {
  $('hand').setAttribute('transform', `rotate(${handTurn * 360})`);

  // The green slice always starts at 12 o'clock.
  const slice = age > 0 ? Math.min(DAYS_IN[chosen('slice')] / age, 1) : 1;
  $('slice').setAttribute('d', finding ? '' : wedge(0, slice));

  // A finding is the stretch of life that ends at the age shown.
  $('period').setAttribute('d', finding ? wedge(1 - findingLength() / age, 1) : '');

  for (const path of $('events').children) {
    const part = finding ? null : eventPart(path.event);
    path.setAttribute('d', part ? wedge(part.from, part.to) : '');
  }

  // Past 73 the slider grows with the life.
  const slider = $('age');
  const months = Math.floor(age / DAYS_IN.month + 0.0001);
  slider.max = Math.max(SLIDER_YEARS * 12, months);
  slider.value = months;
  $('oldest').textContent = Math.floor(slider.max / 12);
}

// ---------- Words ----------

function ageInWords(days) {
  const months = Math.floor(days / DAYS_IN.month + 0.0001);
  const counts = {
    year: Math.floor(months / 12),
    month: months % 12,
    day: Math.floor(days - months * DAYS_IN.month + 0.01),
  };
  const words = Object.entries(counts)
    .filter(([, count]) => count > 0)
    .map(([unit, count]) => `${count} ${unit}${count === 1 ? '' : 's'}`);
  return `${words.join(' ') || '0 days'} old`;
}

function shareInWords(name, length, life) {
  const times = life / length; // how many of these fit in the life
  if (times < 0.999) return `${name} is longer than this life`;
  if (times < 1.001) return `${name} is this whole life`;
  const isWhole = times >= 10 || Math.abs(times - Math.round(times)) < 0.02;
  const share = isWhole ? `1/${Math.round(times).toLocaleString('en')}` : `${Math.round(100 / times)}%`;
  return `${name} is ${share} of this life`;
}

function write() {
  // Use the age at the last full second, so the words move in whole units.
  const life = age - sinceTick * DAYS_IN[chosen('speed')];
  $('ageText').textContent = ageInWords(life);
  $('age').setAttribute('aria-valuetext', ageInWords(life));

  const unit = chosen('slice');
  $('caption').textContent = finding
    ? shareInWords(finding.textContent, findingLength(), age)
    : shareInWords(`One ${unit}`, DAYS_IN[unit], life);

  $('legend').hidden = Boolean(finding);
  for (const item of $('legend').children) {
    const part = eventPart(item.event);
    const percent = part && Math.round((part.to - part.from) * 100);
    const share = part ? `${percent || 'under 1'}%` : 'not yet at this age';
    item.querySelector('span').textContent = `${item.event.name}, ${share}`;
  }
}

// ---------- Birth date and life events ----------

// Age on a date: full calendar months since birth, plus the days left over.
function ageOn(date) {
  const [birthYear, birthMonth, birthDay] = birth.split('-').map(Number);
  const [year, month, day] = date.split('-').map(Number);
  let months = (year - birthYear) * 12 + month - birthMonth;
  let days = day - birthDay;
  if (days < 0) {
    months -= 1;
    days = Math.max(0, days + new Date(year, month - 1, 0).getDate());
  }
  return months * DAYS_IN.month + days;
}

// The part of the disc an event covers. With no end date it is still going.
function eventPart(event) {
  const start = event.start > birth ? ageOn(event.start) : 0;
  const end = event.end ? Math.min(ageOn(event.end), age) : age;
  return end > start ? { from: start / age, to: end / age } : null;
}

function todayAsText() {
  const now = new Date();
  const twoDigits = number => String(number).padStart(2, '0');
  return `${now.getFullYear()}-${twoDigits(now.getMonth() + 1)}-${twoDigits(now.getDate())}`;
}

// Rebuild the wedges and the legend after an event is added or removed.
function showEvents() {
  // Longest first, so a short event stays visible on top of a long one.
  const length = event => (event.end ? ageOn(event.end) : Infinity) - ageOn(event.start);
  const longestFirst = [...events].sort((a, b) => (length(a) < length(b) ? 1 : -1));
  $('events').replaceChildren(...longestFirst.map(event => {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.event = event;
    path.setAttribute('fill', event.color);
    return path;
  }));

  $('legend').replaceChildren(...events.map(event => {
    const item = document.createElement('li');
    item.event = event;
    item.innerHTML = '<i></i><span></span><button type="button">✕</button>';
    item.querySelector('i').style.background = event.color;
    const remove = item.querySelector('button');
    remove.setAttribute('aria-label', `Remove ${event.name}`);
    remove.onclick = () => {
      events = events.filter(other => other !== event);
      showEvents();
      $('clock').focus();
    };
    return item;
  }));
  refresh();
}

$('birth').max = todayAsText();
$('birth').onchange = () => {
  const date = $('birth').value;
  const valid = date >= '1900-01-01' && date <= todayAsText();
  $('birthError').textContent = valid ? '' : 'Pick a date between 1900 and today.';
  if (!valid) return;
  birth = date;
  markFinding(null);
  setAge(ageOn(todayAsText()));
};

$('eventForm').onsubmit = submit => {
  submit.preventDefault();
  const unused = EVENT_COLORS.find(color => !events.some(event => event.color === color));
  const start = $('eventStart').value;
  const end = $('eventEnd').value;
  let problem = '';
  if (!birth) problem = 'Set your birth date first.';
  else if (end && end <= start) problem = 'The end must be after the start.';
  else if (end && end <= birth) problem = 'This ended before your birth date.';
  $('eventError').textContent = problem;
  if (problem) return;
  events.push({ name: $('eventName').value.trim(), start, end, color: unused || EVENT_COLORS[0] });
  $('eventForm').reset();
  markFinding(null);
  showEvents();
  showStage();
};

// ---------- Findings ----------

const findingLength = () => finding.dataset.count * DAYS_IN[finding.dataset.unit];

function markFinding(button) {
  finding = button;
  for (const other of $('findings').querySelectorAll('button')) {
    other.setAttribute('aria-pressed', other === button);
  }
  $('compare').hidden = !button;
}

// Stop the clock at the finding's age and highlight the time just before it.
function showFinding(button) {
  markFinding(button);
  const otherSide = [...button.parentElement.querySelectorAll('button')].find(other => other !== button);
  const name = otherSide.textContent;
  $('compare').textContent = `Compare with ${name[0].toLowerCase()}${name.slice(1)}`;
  $('compare').onclick = () => showFinding(otherSide);
  setPaused(true);
  setAge(button.dataset.age * DAYS_IN.year);
  showStage();
}

for (const button of $('findings').querySelectorAll('button')) {
  button.onclick = () => showFinding(button);
}

// ---------- Controls ----------

function showStage() {
  $('stage').scrollIntoView({ block: 'nearest', behavior: reducedMotion.matches ? 'auto' : 'smooth' });
}

function setPaused(value) {
  paused = value;
  $('clock').setAttribute('aria-pressed', paused);
}

$('clock').onclick = () => {
  markFinding(null);
  setPaused(!paused);
  refresh();
};

$('age').oninput = () => {
  markFinding(null);
  setAge($('age').value * DAYS_IN.month);
};
$('age').onpointerdown = () => { sliderHeld = true; };
for (const release of ['pointerup', 'pointercancel', 'change']) {
  addEventListener(release, () => { sliderHeld = false; }, true);
}

for (const radio of document.querySelectorAll('input[type=radio]')) {
  radio.onchange = () => {
    if (radio.name === 'slice') markFinding(null);
    sinceTick = 0; // count whole seconds again from here
    refresh();
  };
}

markFinding(null);
setAge(age);
requestAnimationFrame(frame);
