const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

function setUpMotion(section, play, pause) {
  const control = section.querySelector('.motion-control');
  const mediaName = control.dataset.motionName;
  let visible = false;
  let enabled = !reducedMotion.matches;
  let running = false;
  let playbackAttempt = 0;

  function update() {
    control.textContent = enabled ? 'Пауза' : 'Смотреть';
    control.setAttribute('aria-label', `${enabled ? 'Приостановить' : 'Воспроизвести'} ${mediaName}`);

    const shouldRun = enabled && visible && !document.hidden;
    if (shouldRun === running) return;

    running = shouldRun;
    const attempt = ++playbackAttempt;

    if (running) {
      play()?.catch(() => {
        if (attempt !== playbackAttempt) return;
        enabled = false;
        update();
      });
    } else {
      pause();
    }
  }

  new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= 0.18;
    update();
  }, { threshold: 0.18 }).observe(section);

  reducedMotion.addEventListener('change', (event) => {
    if (event.matches) enabled = false;
    update();
  });
  document.addEventListener('visibilitychange', update);

  control.addEventListener('click', () => {
    enabled = !enabled;
    update();
  });

  update();
  control.hidden = false;
}

const hero = document.querySelector('.hero');
const video = hero.querySelector('video');
setUpMotion(hero, () => video.play(), () => video.pause());

const gallery = document.querySelector('.gallery');
const frames = [...gallery.querySelectorAll('.gallery-frame')];
let currentFrame = 0;
let galleryTimer;

function advanceFrame() {
  frames[currentFrame].hidden = true;
  currentFrame = (currentFrame + 1) % frames.length;
  frames[currentFrame].hidden = false;
}

setUpMotion(gallery, () => {
  galleryTimer = window.setInterval(advanceFrame, 440);
}, () => window.clearInterval(galleryTimer));
