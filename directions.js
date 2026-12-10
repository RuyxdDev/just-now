const directions = document.querySelector('.directions');
const directionsStage = directions.querySelector('.directions-stage');
const directionsWindow = directions.querySelector('.directions-window');
const directionCards = [...directions.querySelectorAll('.direction-card')];
const directionMotion = window.matchMedia('(prefers-reduced-motion: no-preference) and (min-width: 290px) and (min-height: 420px)');
const directionDialog = document.querySelector('.direction-dialog');
const directionDialogContent = directionDialog.querySelector('.direction-dialog-content');
const directionDialogTitle = directionDialog.querySelector('h2');
const directionDialogLead = directionDialog.querySelector('[data-dialog-lead]');
const directionDialogDetail = directionDialog.querySelector('[data-dialog-detail]');
const directionDialogPreparation = directionDialog.querySelector('[data-dialog-preparation]');
const directionDialogPhotos = [...directionDialog.querySelectorAll('.direction-tile-photo')];
const directionIntervals = directionCards.length - 1;
const directionList = directionsWindow.querySelector('.directions-cards');
const idleDelay = 150;
let geometry;
let edgeCount = 0;
let slots = [];
let lastScrollTime = -Infinity;
let scrollPosition = 0;
let position = 0;
let velocity = 0;
let frame;
let lastFrameTime;
let nearViewport = false;
let dialogTrigger;

directions.style.setProperty('--directions-intervals', directionIntervals);

function makeEdgeCard(index) {
  const count = directionCards.length;
  const original = directionCards[((index % count) + count) % count];
  const copy = original.cloneNode(true);
  copy.dataset.repeat = '';
  copy.querySelector('h3').removeAttribute('id');
  // The repeated button keeps the original accessible name and opens the same dialog.
  copy.querySelector('button').tabIndex = -1;
  return copy;
}

function setEdgeCount(count) {
  if (count === edgeCount && slots.length) return;
  const sourceIndex = slots.find(slot => slot.card.contains(dialogTrigger ?? null))?.index;
  directionList.querySelectorAll('[data-repeat]').forEach(card => card.remove());
  edgeCount = count;
  const before = document.createDocumentFragment();
  const after = document.createDocumentFragment();
  for (let i = 0; i < count; i++) {
    before.append(makeEdgeCard(i - count));
    after.append(makeEdgeCard(directionCards.length + i));
  }
  directionList.prepend(before);
  directionList.append(after);
  slots = Array.from(directionList.children, (card, i) => ({
    card, index: i - count, visible: undefined
  }));
  if (sourceIndex !== undefined && !dialogTrigger.isConnected) {
    const original = document.getElementById(dialogTrigger.getAttribute('aria-labelledby'));
    const source = slots[sourceIndex + count]?.card ?? original.closest('.direction-card');
    dialogTrigger = source.querySelector('button');
  }
}

function readScrollPosition() {
  const progress = (window.scrollY - geometry.top) / geometry.travel;
  return Math.max(0, Math.min(1, progress)) * directionIntervals;
}

function renderDirections() {
  const { angleStep, radius, centerX, limit } = geometry;
  for (const slot of slots) {
    const distance = slot.index - position;
    const visible = Math.abs(distance) <= limit;
    if (slot.visible !== visible) {
      slot.visible = visible;
      // Park offscreen only once. Original buttons stay in the keyboard sequence.
      if (!visible) slot.card.style.removeProperty('transform');
    }
    if (!visible) continue;
    const angle = distance * angleStep;
    const cosine = Math.cos(angle);
    const x = centerX - radius * (1 - cosine);
    const y = radius * Math.sin(angle);
    // Let the arc carry the card through the center. Ease the tilt in over several cards.
    const bend = Math.max(0, Math.abs(distance) - 0.5);
    const tilt = Math.sign(distance) * angleStep * 1.15 * bend * bend / (bend + 0.4);
    const scale = 1 - (1 - cosine) * 0.24;
    slot.card.style.transform = `translate(-50%, -50%) translate3d(${x}px, ${y}px, 0) rotate(${tilt}rad) scale(${scale})`;
  }
}

function scheduleDirections() {
  if (frame === undefined && geometry && nearViewport && !document.hidden) {
    frame = requestAnimationFrame(advanceDirections);
  }
}

function stopDirections() {
  cancelAnimationFrame(frame);
  frame = undefined;
  lastFrameTime = undefined;
}

function advanceDirections(now) {
  frame = undefined;
  const tracking = now - lastScrollTime < idleDelay;
  const target = tracking ? scrollPosition : Math.round(scrollPosition);
  const seconds = Math.min(0.05, (now - (lastFrameTime ?? now - 16)) / 1000);
  lastFrameTime = now;

  // A faster spring follows the gesture. A softer one finishes the last fraction.
  const response = tracking ? 22 : 14;
  const difference = position - target;
  const impulse = velocity + response * difference;
  const decay = Math.exp(-response * seconds);
  const next = target + (difference + impulse * seconds) * decay;
  velocity = (velocity - response * impulse * seconds) * decay;
  const previous = position;
  position = Math.max(0, Math.min(directionIntervals, next));

  const resting = Math.abs(position - target) < 0.0005 && Math.abs(velocity) < 0.006;
  if (resting) {
    position = target;
    velocity = 0;
  }
  if (position !== previous) renderDirections();
  if (!resting || (tracking && target !== Math.round(target))) scheduleDirections();
  else lastFrameTime = undefined;
}

function measureDirections() {
  if (!directionMotion.matches) return;
  const bounds = directions.getBoundingClientRect();
  const height = directionsWindow.clientHeight;
  const width = directionsWindow.clientWidth;
  const cardWidth = directionCards[0].offsetWidth;
  const spacing = directionCards[0].offsetHeight * 0.77;
  // Include rotated corners and the shadow before recycling a card offscreen.
  const cutoff = height / 2 + Math.hypot(cardWidth, directionCards[0].offsetHeight) / 2 + 32;
  const radius = Math.max(spacing * 4.65, cutoff * 1.05);
  const angleStep = spacing / radius;
  geometry = {
    top: window.scrollY + bounds.top,
    travel: Math.max(1, bounds.height - height),
    radius, angleStep,
    centerX: Math.min(width, 540) * 0.085,
    limit: Math.asin(cutoff / radius) / angleStep
  };
  setEdgeCount(Math.ceil(geometry.limit));
  scrollPosition = readScrollPosition();
  if (frame === undefined) position = Math.round(scrollPosition);
  renderDirections();
}

function setDirectionsMotion() {
  stopDirections();
  velocity = 0;
  directions.classList.toggle('directions--animated', directionMotion.matches);
  if (directionMotion.matches) {
    measureDirections();
  } else {
    geometry = undefined;
    setEdgeCount(0);
    directionCards.forEach(card => card.style.removeProperty('transform'));
  }
}

directionCards.forEach((card, index) => {
  const trigger = card.querySelector('.direction-card-trigger');
  trigger.addEventListener('focus', () => {
    if (trigger === dialogTrigger || !geometry || !trigger.matches(':focus-visible')) return;
    window.scrollTo({ top: geometry.top + geometry.travel * index / directionIntervals, behavior: 'instant' });
    stopDirections();
    position = scrollPosition = index;
    velocity = 0;
    renderDirections();
  });
});

function updateCardInset() {
  const rect = dialogTrigger.getBoundingClientRect();
  const inset = [rect.top, window.innerWidth - rect.right, window.innerHeight - rect.bottom, rect.left]
    .map(value => `${Math.max(0, value)}px`).join(' ');
  directionDialog.style.setProperty('--card-inset', inset);
}

directionList.addEventListener('click', (event) => {
  const trigger = event.target.closest('.direction-card-trigger');
  if (!trigger) return;
  const card = trigger.closest('.direction-card');
  const photos = card.dataset.photos.split(' ');
  directionDialogTitle.textContent = card.querySelector('h3').textContent;
  directionDialogLead.textContent = card.querySelector('p').textContent;
  directionDialogDetail.textContent = card.dataset.detail;
  directionDialogPreparation.textContent = card.dataset.preparation;
  directionDialogPhotos.forEach((photo, photoIndex) => {
    photo.src = `assets/media/${photos[photoIndex]}.webp`;
  });
  dialogTrigger = trigger;
  updateCardInset();
  directionDialog.showModal();
  directionDialogContent.scrollTop = 0;
  directionDialog.classList.add('is-expanded');
});

async function closeDirectionDialog() {
  if (!directionDialog.classList.contains('is-expanded')) return;
  updateCardInset();
  directionDialog.classList.remove('is-expanded');
  // Keep the page locked until the closing transition finishes, including a quick reversal.
  const transitions = directionDialog.getAnimations();
  await Promise.allSettled(transitions.map(transition => transition.finished));
  directionDialog.close();
}

directionDialog.querySelectorAll('.direction-dialog-close').forEach(button => {
  button.addEventListener('click', closeDirectionDialog);
});

directionDialog.addEventListener('cancel', event => {
  event.preventDefault();
  closeDirectionDialog();
});

directionDialog.addEventListener('close', () => {
  dialogTrigger?.focus({ preventScroll: true });
  dialogTrigger = undefined;
});

setDirectionsMotion();
directionMotion.addEventListener('change', setDirectionsMotion);
new ResizeObserver(measureDirections).observe(document.body);
const stageObserver = new ResizeObserver(measureDirections);
stageObserver.observe(directionsWindow);
stageObserver.observe(directionCards[0]);
new IntersectionObserver(([entry]) => {
  nearViewport = entry.isIntersecting;
  if (!nearViewport) {
    stopDirections();
    velocity = 0;
  } else {
    measureDirections();
  }
}, { rootMargin: '200px 0px' }).observe(directions);

window.addEventListener('scroll', () => {
  if (!geometry || !nearViewport) return;
  const next = readScrollPosition();
  if (next === scrollPosition) return;
  scrollPosition = next;
  lastScrollTime = performance.now();
  scheduleDirections();
}, { passive: true });
