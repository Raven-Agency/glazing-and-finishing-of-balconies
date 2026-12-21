const stages = [
  ['.services .rail', 0, -.62],
  ['.services .balanced', -54, 0],
  ['[data-object-id="cold-glazing"]', -108, 0, .04],
  ['[data-object-id="warm-glazing"]', 108, 0, .04],
  ['.comparison-text > div:first-child', -42, 0, .075],
  ['.comparison-text > div:last-child', 42, 0, .075],
  ['.story-services .service-line > div:first-child', -100, 0],
  ['#insulation', 0, 1, .05],
  ['#finish', 100, 0, .1],
  ['.works .section-sign', -20, 0],
  ['.works .balanced', 54, 0],
  ['.works .section-intro', 26, 0],
  ['[data-object-id="gallery-rest"]', -68, 0, .07],
  ['.gallery-main', 32, 0, .04],
  ['[data-object-id="gallery-storage"]', 68, 0, .07],
  ['.works > .button', 0, .65, .075],
];

const following = [
  ['.pricing > div:first-child', -42, .69],
  ['.materials .balanced', -52, .72],
  ['.material-scene', -68, .58],
  ['.material-detail', 55, .63],
  ['.process > h2', 38, .7],
  ['.reviews > h2', -34, .7],
];

const clamp = value => Math.max(0, Math.min(1, value));
const range = (point, from, to) => clamp((point - from) / (to - from));
const soften = value => value * value * (3 - 2 * value);

export function createSectionMotion(signal) {
  const chapterMedia = matchMedia('(min-height: 580px) and (prefers-reduced-motion: no-preference)');
  const track = document.querySelector('.scroll-story');
  const stage = track.firstElementChild;
  const scenes = [...stage.children];
  const chapterFor = element => element.closest('[data-story-scene]');

  const targets = stages.map(([selector, distance, vertical, delay = 0]) => {
    const element = stage.querySelector(selector);
    return { element, scene: chapterFor(element), distance, vertical, delay, value: 0 };
  });
  const normalTargets = following.map(([selector, distance, settle]) => ({
    element: document.querySelector(selector), distance, settle, value: 0,
  }));
  const gallery = stage.querySelector('.gallery');
  const galleryScene = chapterFor(gallery);
  const planes = [...gallery.querySelectorAll('.gallery-item:not(.gallery-main) .gallery-photo')].map((frame, index) => ({
    frame,
    image: frame.querySelector('[data-scene-image]'),
    direction: index ? -1 : 1,
  }));

  document.documentElement.dataset.scrollChapters = '';

  function apply(target, value, narrow) {
    if (target.value === value) return;
    target.value = value;
    if (value === 0) {
      target.element.style.removeProperty('translate');
      target.element.style.removeProperty('opacity');
      return;
    }
    const scale = narrow ? .29 : 1;
    const dx = (target.distance * scale * value).toFixed(2);
    const dy = ((target.vertical || 0) * (narrow ? 22 : 52) * value).toFixed(2);
    target.element.style.translate = dx + 'px ' + dy + 'px';
    target.element.style.opacity = (1 - value * (target.scene ? 1 : narrow ? .64 : .82)).toFixed(3);
  }

  function showScene(current, enabled) {
    for (const scene of scenes) {
      if (enabled && scene === current) scene.dataset.storyCurrent = '';
      else delete scene.dataset.storyCurrent;
      const hidden = enabled && scene !== current;
      if (scene.inert !== hidden) scene.inert = hidden;
    }
  }

  function clear() {
    showScene(null, false);
    targets.forEach(target => apply(target, 0));
    normalTargets.forEach(target => apply(target, 0));
    planes.forEach(({ image }) => {
      if (image.style.transform) image.style.removeProperty('transform');
    });
  }

  function measure(_, visualTop) {
    if (!chapterMedia.matches) return new Map();
    const bounds = track.getBoundingClientRect();
    const duration = Math.max(1, bounds.height - stage.offsetHeight);
    const position = (visualTop - bounds.top) / duration * scenes.length;
    return new Map(scenes.map((scene, index) => {
      const phase = position - index;
      return [scene, phase >= 0 && phase < 1 ? phase : null];
    }));
  }

  function draw(viewport, visualTop, narrow, phases, scrolling) {
    const current = scenes.find(scene => phases.get(scene) != null);
    showScene(current, phases.size > 0);
    for (const target of targets) {
      const phase = phases.get(target.scene);
      if (phase == null) {
        apply(target, phases.size ? 1 : 0, narrow);
        continue;
      }
      const arrive = range(phase, .025 + target.delay, .27 + target.delay);
      const leave = range(phase, .64 + target.delay * .3, .965 - target.delay * .25);
      apply(target, Math.max(soften(1 - arrive), soften(leave)), narrow);
    }

    const offsets = normalTargets.map(target => {
      if (!scrolling || target.element.matches(':focus-within')) return 0;
      const { top, bottom } = target.element.getBoundingClientRect();
      const fromTop = (top - visualTop) / viewport;
      const fromBottom = (bottom - visualTop) / viewport;
      if (fromBottom <= 0 || fromTop >= 1) return 0;
      const entry = range(fromTop, 1.025, target.settle);
      const exit = range(fromBottom, narrow ? .25 : .36, 0);
      return Math.max(soften(1 - entry), soften(exit));
    });
    normalTargets.forEach((target, index) => apply(target, offsets[index], narrow));

    const phase = phases.get(galleryScene);
    const depth = phase == null ? 0 : range(phase, .23, .86);
    const envelope = Math.sin(depth * Math.PI);
    for (const { frame, image, direction } of planes) {
      const enabled = !narrow && depth > 0 && depth < 1 &&
        gallery.dataset.sceneReadiness === 'ready' && !frame.hasAttribute('data-poster');
      const offset = (depth - .5) * 6 * envelope * direction;
      const transform = enabled
        ? 'translateY(' + offset.toFixed(2) + '%) scale(' + (1 + envelope * .062).toFixed(4) + ')'
        : '';
      if (image.style.transform !== transform) image.style.transform = transform;
    }
  }

  function storyAnchorPosition(anchor) {
    if (!chapterMedia.matches) return null;
    const index = scenes.indexOf(chapterFor(anchor));
    if (index < 0) return null;
    const bounds = track.getBoundingClientRect();
    const duration = bounds.height - stage.offsetHeight;
    return scrollY + bounds.top + duration * (index + .5) / scenes.length;
  }

  function placeAnchor() {
    const anchor = document.getElementById(location.hash.slice(1));
    const top = anchor && storyAnchorPosition(anchor);
    if (top != null) window.scrollTo(0, top);
  }

  let anchorFrame = 0;
  let cancelMenuFocus;
  function scheduleAnchor() {
    cancelMenuFocus?.();
    cancelAnimationFrame(anchorFrame);
    anchorFrame = requestAnimationFrame(placeAnchor);
  }

  function focusOnArrival(anchor, top) {
    const scrollingElement = document.scrollingElement;
    const destination = Math.max(0, Math.min(top, scrollingElement.scrollHeight - scrollingElement.clientHeight));
    const timer = setTimeout(() => {
      arrive();
      cancel();
    }, 1500);
    function cancel() {
      clearTimeout(timer);
      window.removeEventListener('scrollend', arrive);
      cancelMenuFocus = null;
    }
    function arrive() {
      if (Math.abs(scrollY - destination) > 2) return;
      cancel();
      if (!anchor.hasAttribute('tabindex')) {
        anchor.tabIndex = -1;
        anchor.addEventListener('blur', () => anchor.removeAttribute('tabindex'), { once: true });
      }
      anchor.focus({ preventScroll: true });
    }
    cancelMenuFocus = cancel;
    window.addEventListener('scrollend', arrive);
    arrive();
  }

  window.addEventListener('hashchange', scheduleAnchor, { signal });
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || event.defaultPrevented || event.button !== 0 ||
        event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (!link.closest('[data-menu-navigation]')) {
      if (link.hash === location.hash) scheduleAnchor();
      return;
    }
    const anchor = document.getElementById(link.hash.slice(1));
    if (!anchor) return;

    event.preventDefault();
    cancelAnimationFrame(anchorFrame);
    cancelMenuFocus?.();
    if (link.hash !== location.hash) history.pushState(null, '', link.hash);
    const clearance = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    const top = storyAnchorPosition(anchor) ?? (scrollY + anchor.getBoundingClientRect().top - clearance);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top, behavior: reduced ? 'instant' : 'smooth' });
    focusOnArrival(anchor, top);
  }, { signal });
  scheduleAnchor();

  function destroy() {
    cancelAnimationFrame(anchorFrame);
    cancelMenuFocus?.();
    clear();
    delete document.documentElement.dataset.scrollChapters;
  }

  return { draw, clear, destroy, measure, chapterFor };
}
