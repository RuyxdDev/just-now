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
const scrollResponse = 10.5;
const scrollSettleDelay = 110;
let directionsFrame;
let lastFrameTime;
let lastScrollTime = -Infinity;
let displayedProgress = 0;
let scrollVelocity = 0;
let dialogTrigger;

directions.style.setProperty('--directions-intervals', directionIntervals);

function scrollTravel(bounds) {
  return Math.max(1, bounds.height - directionsStage.offsetHeight);
}

function directionsProgress() {
  const bounds = directions.getBoundingClientRect();
  return Math.max(0, Math.min(1, -bounds.top / scrollTravel(bounds)));
}

function settledProgress(progress) {
  return Math.round(progress * directionIntervals) / directionIntervals;
}

function smoothStep(value) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

function renderDirections(progress) {
  const activePosition = progress * directionIntervals;
  const cardHeight = directionCards[0].offsetHeight;
  const spacing = cardHeight * 0.69;
  const windowHeight = directionsWindow.clientHeight;
  const windowWidth = Math.min(directionsWindow.clientWidth, 540);
  const radius = Math.max(cardHeight * 3.2, windowHeight * 0.78);
  const angleStep = spacing / radius;
  const entryOffset = Math.min(windowHeight * 0.24, spacing * 1.5);
  const exitOffset = Math.min(windowHeight * 0.16, spacing);
  const centerX = windowWidth * 0.085 - radius;
  const entry = smoothStep(1 - activePosition / 3);
  const exit = smoothStep(1 - (directionIntervals - activePosition) / 3);
  const centerY = exit * exitOffset - entry * entryOffset;

  directionCards.forEach((card, index) => {
    const distance = index - activePosition;
    // Keep cards beyond the visible half-circle from curling back into view.
    const angle = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, distance * angleStep));
    // Both cards are level at the handoff so the foremost one never snaps in angle.
    const tilt = angle * 1.3 * smoothStep((Math.abs(distance) - 0.5) * 2);
    const cosine = Math.cos(angle);
    const x = centerX + radius * cosine;
    const y = centerY + radius * Math.sin(angle);
    const depth = 1 - cosine;
    const scale = 1 - depth * 0.24;

    card.style.setProperty('--card-transform', `translate(-50%, -50%) translate3d(${x}px, ${y}px, 0) rotate(${tilt}rad) scale(${scale})`);
    card.style.setProperty('--card-brightness', 1 - depth * 0.28);
  });
}

function advanceDirections(now) {
  directionsFrame = undefined;
  const progress = directionsProgress();
  const scrolling = now - lastScrollTime < scrollSettleDelay;
  const restingProgress = settledProgress(progress);
  const target = scrolling ? progress : restingProgress;
  const seconds = Math.min(0.05, (now - (lastFrameTime ?? now - 16)) / 1000);
  lastFrameTime = now;

  // A critically damped spring keeps momentum when the scroll target changes.
  const difference = displayedProgress - target;
  const impulse = scrollVelocity + scrollResponse * difference;
  const decay = Math.exp(-scrollResponse * seconds);
  const next = target + (difference + impulse * seconds) * decay;
  scrollVelocity = (scrollVelocity - scrollResponse * impulse * seconds) * decay;
  displayedProgress = Math.max(0, Math.min(1, next));
  if (displayedProgress !== next) scrollVelocity = 0;

  if (Math.abs(displayedProgress - target) < 0.001 && Math.abs(scrollVelocity) < 0.01) {
    displayedProgress = target;
    scrollVelocity = 0;
    lastFrameTime = undefined;
    if (scrolling && target !== restingProgress) scheduleDirections();
  } else {
    scheduleDirections();
  }

  renderDirections(displayedProgress);
}

function scheduleDirections() {
  if (!directionMotion.matches || directionsFrame !== undefined) return;
  directionsFrame = window.requestAnimationFrame(advanceDirections);
}

function handleDirectionsScroll() {
  lastScrollTime = window.performance.now();
  scheduleDirections();
}

function syncDirections() {
  window.cancelAnimationFrame(directionsFrame);
  directionsFrame = undefined;
  lastFrameTime = undefined;
  lastScrollTime = -Infinity;
  scrollVelocity = 0;
  if (!directionMotion.matches) return;

  displayedProgress = settledProgress(directionsProgress());
  renderDirections(displayedProgress);
}

function setDirectionsMotion() {
  directions.classList.toggle('directions--animated', directionMotion.matches);
  syncDirections();
}

directionCards.forEach((card, index) => {
  const trigger = card.querySelector('.direction-card-trigger');

  trigger.addEventListener('focus', () => {
    if (trigger === dialogTrigger || !directionMotion.matches || !trigger.matches(':focus-visible')) return;
    const bounds = directions.getBoundingClientRect();
    const sectionTop = window.scrollY + bounds.top;
    window.scrollTo(0, sectionTop + scrollTravel(bounds) * index / directionIntervals);
    syncDirections();
  });

  trigger.addEventListener('click', () => {
    const photos = card.dataset.photos.split(' ');
    directionDialogTitle.textContent = card.querySelector('h3').textContent;
    directionDialogLead.textContent = card.querySelector('p').textContent;
    directionDialogDetail.textContent = card.dataset.detail;
    directionDialogPreparation.textContent = card.dataset.preparation;
    directionDialogPhotos.forEach((photo, photoIndex) => {
      photo.src = `assets/media/${photos[photoIndex]}.webp`;
    });
    dialogTrigger = trigger;
    directionDialog.showModal();
    directionDialogContent.scrollTop = 0;
  });
});

directionDialog.addEventListener('close', () => {
  dialogTrigger?.focus({ preventScroll: true });
  dialogTrigger = undefined;
});

setDirectionsMotion();
directionMotion.addEventListener('change', setDirectionsMotion);
window.addEventListener('scroll', handleDirectionsScroll, { passive: true });
window.addEventListener('resize', syncDirections);
