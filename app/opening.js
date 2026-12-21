function waitFor(eventTarget, event, signal, condition) {
  if (condition()) return Promise.resolve();
  return new Promise((resolve, reject) => {
    function cleanup() {
      eventTarget.removeEventListener(event, check);
      signal.removeEventListener('abort', stop);
    }
    function check() {
      if (!condition()) return;
      cleanup();
      resolve();
    }
    function stop() {
      cleanup();
      reject(signal.reason);
    }
    if (signal.aborted) {
      stop();
      return;
    }
    eventTarget.addEventListener(event, check);
    signal.addEventListener('abort', stop, { once: true });
    check();
  });
}

export function deadline(parent, duration) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new DOMException('Resource deadline reached', 'TimeoutError')), duration);
  const stop = () => controller.abort(parent.reason);
  function dispose() {
    clearTimeout(timer);
    parent.removeEventListener('abort', stop);
  }
  controller.signal.addEventListener('abort', dispose, { once: true });
  if (parent.aborted) stop();
  else parent.addEventListener('abort', stop, { once: true });
  return { signal: controller.signal, dispose };
}

function untilAborted(promise, signal) {
  return new Promise((resolve, reject) => {
    function stop() {
      reject(signal.reason);
    }
    if (signal.aborted) {
      stop();
      return;
    }
    signal.addEventListener('abort', stop, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', stop));
  });
}

export async function decodeImage(image, signal) {
  for (;;) {
    const source = image.currentSrc || image.src;
    try {
      await untilAborted(image.decode(), signal);
    } catch (error) {
      if (!signal.aborted && source !== (image.currentSrc || image.src)) continue;
      throw error;
    }
    if (source !== (image.currentSrc || image.src)) continue;
    if (!image.complete || !image.naturalWidth) throw new Error('Image did not decode');
    return source;
  }
}

async function loadImage(source, signal) {
  const image = new Image();
  image.src = source;
  return decodeImage(image, signal);
}

async function prepare(element, key, job, fallback, signal) {
  element.dataset[key] = 'loading';
  try {
    await job();
    if (signal.aborted) return false;
    element.dataset[key] = 'ready';
    return true;
  } catch {
    if (signal.aborted) return false;
    element.dataset[key] = 'failed';
    try {
      await fallback?.();
      if (signal.aborted) return false;
      if (!fallback) return false;
      element.dataset[key] = 'fallbackReady';
      return true;
    } catch {
      return false;
    }
  }
}

const controlsReady = () =>
  document.querySelectorAll('[data-controls-ready="true"]').length === 2;

async function prepareOpening(hero, signal) {
  const architecture = hero.querySelector('.hero-image');
  const picture = architecture.querySelector('img');
  const pavement = hero.querySelector('.hero-pavement');
  const narrow = matchMedia('(max-width: 900px)');
  const timers = [];
  function limitFor(duration) {
    const timer = deadline(signal, duration);
    timers.push(timer);
    return timer.signal;
  }
  const limit = limitFor(4200);
  const facade = () => prepare(architecture, 'readiness', async () => {
    await decodeImage(picture, limit);
    delete architecture.dataset.imageFallback;
  }, async () => {
    for (;;) {
      const mobile = narrow.matches;
      const source = mobile ? '/media/hero-mobile.webp' : '/media/hero-facade-v3.webp';
      await loadImage(source, limitFor(1400));
      if (mobile !== narrow.matches) continue;
      architecture.style.setProperty('--hero-reserve', 'url("' + source + '")');
      architecture.dataset.imageFallback = '';
      return;
    }
  }, signal);
  const fonts = async () => {
    const query = '650 24px "Onest Variable"';
    // The currency face is selected by CSS, including its unchanged full-font
    // fallback if the small file fails. Explicit probes are for the approved hero type.
    const samples = ['Остекление и отделка балконов', 'Onest'];
    await untilAborted(Promise.all(samples.map(sample => document.fonts.load(query, sample))), limit);
    await untilAborted(document.fonts.ready, limit);
    const failed = [...document.fonts].some(font => font.family.replace(/["']/g,'') === 'Onest Variable' && font.status === 'error');
    if (failed || !samples.every(sample => document.fonts.check(query, sample))) {
      throw new Error('Onest unavailable');
    }
  };
  try {
    const profile = narrow.matches;
    const results = await Promise.all([
      facade(),
      prepare(pavement, 'readiness', () => loadImage('/media/hero-pavement.webp', limit), () => {
        pavement.dataset.imageFallback = '';
      }, signal),
      ...[...hero.querySelectorAll('.quick-icon')].map(img => prepare(img.parentElement, 'readiness', () => decodeImage(img, limit), () => {
        img.parentElement.dataset.imageFallback = '';
      }, signal)),
      prepare(hero, 'fontReadiness', fonts, () => {
        document.documentElement.dataset.fontFallback = '';
      }, signal),
      prepare(hero, 'controlsReadiness', () => waitFor(document, 'site-controls-ready', limit, controlsReady), null, signal),
    ]);
    if (profile !== narrow.matches) {
      const valid = await prepare(architecture, 'readiness', async () => {
        await decodeImage(picture, limitFor(1400));
        delete architecture.dataset.imageFallback;
      }, null, signal);
      return valid && results.slice(1).every(Boolean);
    }
    return results.every(Boolean);
  } finally {
    timers.forEach(timer => timer.dispose());
  }
}

export function startOpening(hero, ready, signal) {
  const root = document.documentElement;
  const screen = document.querySelector('#opening-screen');
  if (root.dataset.opening !== 'pending') return;
  const selector = '.hero-image, .hero-pavement, .quick a';
  const picture = hero.querySelector('.hero-image img');
  picture.addEventListener('load', () => {
    const architecture = picture.closest('.hero-image');
    if (!architecture.hasAttribute('data-image-fallback')) return;
    const timer = deadline(signal, 1500);
    decodeImage(picture, timer.signal).then(() => {
      delete architecture.dataset.imageFallback;
      architecture.dataset.readiness = 'ready';
    }, () => {}).finally(timer.dispose);
  }, { signal });
  function reveal(animate) {
    if (signal.aborted || !['pending', 'error'].includes(root.dataset.opening)) return;
    clearTimeout(window.siteOpeningWatchdog);
    root.dataset.opening = animate ? 'ready' : 'fallback';
    requestAnimationFrame(() => requestAnimationFrame(() => performance.mark('hero-disclosed')));
    if (animate) ready();
    document.dispatchEvent(new Event('site-opening-released'));
  }
  function skip() {
    if (location.hash) reveal(false);
  }

  window.addEventListener('hashchange', skip, { signal });
  window.addEventListener('pageshow', event => { if (event.persisted) reveal(false); }, { signal });
  screen.querySelector('[data-opening-retry]').addEventListener('click', () => location.reload(), { signal });
  screen.querySelector('[data-opening-continue]').addEventListener('click', () => {
    hero.querySelectorAll(selector).forEach(element => {
      if (element.dataset.readiness === 'failed') element.dataset.imageFallback = '';
    });
    reveal(false);
    document.querySelector('.header .home-link').focus({ preventScroll: true });
  }, { signal });
  prepareOpening(hero, signal).then(prepared => {
    if (signal.aborted || root.dataset.opening !== 'pending') return;
    if (prepared) {
      reveal(true);
      return;
    }
    clearTimeout(window.siteOpeningWatchdog);
    screen.querySelector('#opening-label').textContent = 'Не удалось подготовить первый экран. Можно повторить загрузку или открыть сайт.';
    root.dataset.opening = 'error';
  });
}
