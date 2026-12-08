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
const scrollResponse = 13;
let directionsFrame;
let lastFrameTime;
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

function renderDirections(progress) {
  const activePosition = progress * directionIntervals;
  const step = directionCards[0].offsetHeight * 1.08;
  const windowHeight = directionsWindow.clientHeight;
  const verticalRadius = Math.max(step, windowHeight * 0.55);
  const windowWidth = Math.min(directionsWindow.clientWidth, 540);
  const entryOffset = Math.min(windowHeight * 0.26, step * 1.6);
  const exitOffset = Math.min(windowHeight * 0.17, step * 1.1);
  const verticalOffset = -entryOffset + progress * (entryOffset + exitOffset);

  directionCards.forEach((card, index) => {
    const distance = index - activePosition;
    const y = distance * step;
    const curve = Math.max(-1, Math.min(1, y / verticalRadius));
    const x = windowWidth * (0.075 - 0.22 * curve ** 2);
    const angle = curve * 38;
    const scale = 1 - 0.07 * Math.abs(curve);

    card.style.setProperty('--card-transform', `translate(-50%, -50%) translate3d(${x}px, ${y + verticalOffset}px, 0) rotate(${angle}deg) scale(${scale})`);
    card.style.setProperty('--card-layer', 100 - Math.round(Math.abs(distance) * 10));
  });
}

function advanceDirections(now) {
  directionsFrame = undefined;
  const target = directionsProgress();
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
  } else {
    scheduleDirections();
  }

  renderDirections(displayedProgress);
}

function scheduleDirections() {
  if (!directionMotion.matches || directionsFrame !== undefined) return;
  directionsFrame = window.requestAnimationFrame(advanceDirections);
}

function syncDirections() {
  window.cancelAnimationFrame(directionsFrame);
  directionsFrame = undefined;
  lastFrameTime = undefined;
  scrollVelocity = 0;
  if (!directionMotion.matches) return;

  displayedProgress = directionsProgress();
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
window.addEventListener('scroll', scheduleDirections, { passive: true });
window.addEventListener('resize', syncDirections);
