'use client';

import { useEffect } from 'react';
import { deadline, decodeImage, startOpening } from './opening';
import { createSectionMotion } from './section-motion';

const easing = 'cubic-bezier(.22,.75,.28,1)';
const scrollEasing = 'cubic-bezier(.38,.14,.42,1)';
const timeScale = 1000;

function sheen(distance, strength, peak = .43) {
  return [
    { strokeDashoffset: distance + 36, opacity: 0 },
    { strokeDashoffset: distance, opacity: strength, offset: peak },
    { strokeDashoffset: distance - 15, opacity: strength * .76, offset: .69 },
    { strokeDashoffset: distance - 48, opacity: 0 },
  ];
}

const scenes = [
  {
    selector: '.comparison-photo',
    host: '.comparison-photo',
    tracks: [
      { name: 'cold', focus: .57, span: .37, mobileScrub: true, frames: [
        { transform: 'translateX(22%)', opacity: 0 },
        { transform: 'translateX(-88%)', opacity: .8, offset: .37 },
        { transform: 'translateX(-253%)', opacity: 0 },
      ] },
      { name: 'warm', focus: .61, span: .38, mobileScrub: true, frames: [
        { transform: 'translateX(-12%)', opacity: 0 },
        { transform: 'translateX(0)', opacity: 0, offset: .17 },
        { transform: 'translateX(132%)', opacity: .79, offset: .57 },
        { transform: 'translateX(248%)', opacity: 0 },
      ] },
    ],
  },
  {
    selector: '.gallery',
    host: '.gallery-main .gallery-photo',
    requires: '.gallery-main',
    tracks: [
      { name: 'glass', focus: .37, span: .34, mobileScrub: true, frames: sheen(-39, .87) },
      { name: 'glass-inner', focus: .44, span: .32, mobileScrub: true, frames: sheen(-45, .68) },
      { name: 'glass-outer', focus: .5, span: .29, frames: sheen(-37, .54) },
      { name: 'desk', focus: .73, span: .3, frames: sheen(-47, .83) },
      { target: '.image-labels span:first-child', focus: .84, span: .24, frames: [
        { borderColor: '#ffffff67' },
        { borderColor: '#e2f5ffe5', offset: .46 },
        { borderColor: '#ffffff67' },
      ] },
      { target: '.image-labels span:last-child', focus: .9, span: .24, frames: [
        { borderColor: '#ffffff67' },
        { borderColor: '#ffda9edb', offset: .53 },
        { borderColor: '#ffffff67' },
      ] },
    ],
  },
  {
    selector: '.material-grid',
    host: '.material-object',
    requires: '.material-object',
    tracks: [
      { name: 'profile-glass', focus: .39, span: .36, mobile: [.38, 410], frames: sheen(-34, .94) },
      { name: 'profile-metal', focus: .76, span: .25, frames: sheen(-37, .82) },
    ],
  },
];

function renderHero(hero, reduced, narrow, signal) {
  if (reduced.matches || scrollY > 8 || location.hash || document.hidden) return;
  const path = hero.querySelector('[data-hero-light="' + (narrow.matches ? 'narrow' : 'wide') + '"]');
  const animations = [];
  if (hero.querySelector('.hero-image').dataset.readiness === 'ready') {
    animations.push(path.animate(sheen(-48, .92), { duration: narrow.matches ? 365 : 520, easing }));
  }
  if (!narrow.matches) {
    const word = hero.querySelector('.hero-word');
    animations.push(word.animate([
      { clipPath: 'inset(32% 0 0 0)' },
      { clipPath: 'inset(0 0 0 0)' },
    ], { duration: 390, easing }));
  }
  if (!animations.length) return;
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  const cancel = () => animations.forEach(animation => animation.cancel());
  const reset = () => { if (scrollY > 8 || document.hidden) cancel(); };
  window.addEventListener('scroll', reset, { ...options, passive: true });
  window.addEventListener('hashchange', cancel, options);
  document.addEventListener('visibilitychange', reset, options);
  reduced.addEventListener('change', cancel, options);
  narrow.addEventListener('change', cancel, options);
  signal.addEventListener('abort', cancel, { once: true });
  Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
    listeners.abort();
    signal.removeEventListener('abort', cancel);
  });
}

function trackProgress(anchor, viewport, span, tablet) {
  const high = viewport * (tablet ? .8 : .83);
  const low = high - viewport * span * (tablet ? .78 : 1);
  return Math.max(0, Math.min(1, (high - anchor) / (high - low)));
}

function stopTrack(track) {
  track.animation?.cancel();
  track.animation = null;
}

function createAnimator(signal, reduced) {
  const phone = matchMedia('(max-width: 720px)');
  const tablet = matchMedia('(max-width: 900px)');
  const sectionMotion = createSectionMotion(signal);
  const header = document.querySelector('.header');
  const building = document.querySelector('.hero-image');
  const layout = scenes.map(scene => {
    const target = document.querySelector(scene.selector);
    const host = target.querySelector(scene.host) || target;
    return {
      target,
      host,
      requires: scene.requires,
      tracks: scene.tracks.map(track => ({
        ...track,
        element: host.querySelector(track.target || '[data-motion-track="' + track.name + '"]'),
        animation: null,
        played: false,
      })),
    };
  });

  let frame = 0;
  let previousScroll = scrollY;
  let motionAllowed = false;

  function draw() {
    frame = 0;
    const viewport = window.visualViewport?.height || innerHeight;
    const scrollDelta = Math.abs(scrollY - previousScroll);
    previousScroll = scrollY;
    const scrolled = scrollY > 8;
    if (header.hasAttribute('data-scrolled') !== scrolled) header.toggleAttribute('data-scrolled', scrolled);
    const offset = reduced.matches ? 0 : Math.min(Math.max(0, scrollY) * (tablet.matches ? .032 : .052), tablet.matches ? 18 : 34);
    const shift = offset ? 'translate3d(0, ' + offset.toFixed(2) + 'px, 0)' : '';
    if (building.style.getPropertyValue('--facade-shift') !== shift) building.style.setProperty('--facade-shift', shift);
    if (reduced.matches || document.hidden ||
        document.querySelector('dialog[open], .estimate form :focus')) {
      for (const scene of layout) scene.tracks.forEach(stopTrack);
      sectionMotion.clear();
      return;
    }
    const mobile = phone.matches;
    const visualTop = window.visualViewport?.offsetTop || 0;
    const phases = sectionMotion.measure(viewport, visualTop);
    const visible = layout.filter(scene => scene.target.dataset.sceneReadiness === 'ready').map(scene => ({
      scene,
      bounds: scene.host.getBoundingClientRect(),
      labels: mobile ? [] : scene.tracks.map(track => track.target && track.element.getBoundingClientRect()),
    }));
    for (const { scene, bounds, labels } of visible) {
      const phase = phases.get(sectionMotion.chapterFor(scene.host));
      if (bounds.bottom <= visualTop || bounds.top >= viewport + visualTop) {
        for (const track of scene.tracks) {
          stopTrack(track);
          track.played = false;
        }
        continue;
      }
      for (const [index, track] of scene.tracks.entries()) {
        if (phase === null) {
          stopTrack(track);
          continue;
        }
        if (mobile && !track.mobileScrub) {
          if (!track.mobile || track.played) continue;
          const [focus, duration] = track.mobile;
          const anchor = bounds.top + focus * bounds.height - visualTop;
          if (anchor > viewport * .78 || anchor < viewport * .18) continue;
          track.played = true;
          if (!motionAllowed || scrollDelta > viewport * .8) continue;
          track.animation = track.element.animate(track.frames, { duration, easing, fill: 'both' });
          continue;
        }
        const label = labels[index];
        const anchor = (label ? label.top + label.height / 2 : bounds.top + track.focus * bounds.height) - visualTop;
        const onset = .31 + (track.focus - .35) * .33;
        const progress = phase == null
          ? trackProgress(anchor, viewport, track.span, tablet.matches)
          : Math.max(0, Math.min(1, (phase - onset) / (.21 + track.span * .17)));
        if (!progress || progress === 1) {
          stopTrack(track);
          continue;
        }
        if (!track.animation) {
          track.animation = track.element.animate(track.frames, { duration: timeScale, fill: 'both', easing: scrollEasing });
          track.animation.pause();
        }
        track.animation.currentTime = progress * timeScale;
      }
    }
    sectionMotion.draw(viewport, visualTop, tablet.matches, phases, motionAllowed);
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function scroll() {
    motionAllowed = true;
    schedule();
  }

  function refresh() {
    for (const scene of layout) {
      for (const track of scene.tracks) {
        stopTrack(track);
        track.played = false;
      }
    }
    motionAllowed = false;
    schedule();
  }

  async function prepare(scene) {
    const images = [...scene.target.querySelectorAll('[data-scene-image]')];
    scene.target.dataset.sceneReadiness = 'loading';
    const timer = deadline(signal, 7000);
    const results = await Promise.all(images.map(async img => {
      img.loading = 'eager';
      img.srcset = img.dataset.sceneSrcset;
      img.src = img.dataset.sceneSrc;
      try {
        await decodeImage(img, timer.signal);
        if (!signal.aborted) delete img.parentElement.dataset.poster;
        return { img, ready: true };
      } catch {
        if (!signal.aborted) img.parentElement.dataset.poster = 'fallback';
        return { img, ready: false };
      }
    }));
    timer.dispose();
    if (signal.aborted) return;
    const required = results.filter(({ img }) => !scene.requires || img.closest(scene.requires));
    scene.target.dataset.sceneReadiness = required.every(({ ready }) => ready) ? 'ready' : 'fallbackReady';
    schedule();
  }

  const near = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      near.unobserve(entry.target);
      prepare(layout.find(scene => scene.target === entry.target));
    }
  }, { rootMargin: '55% 0px' });
  layout.forEach(scene => near.observe(scene.target));

  const options = { signal };
  window.addEventListener('scroll', scroll, { ...options, passive: true });
  window.addEventListener('resize', refresh, { ...options, passive: true });
  window.addEventListener('hashchange', refresh, options);
  window.addEventListener('pageshow', refresh, options);
  window.visualViewport?.addEventListener('resize', refresh, options);
  phone.addEventListener('change', refresh, options);
  tablet.addEventListener('change', refresh, options);
  reduced.addEventListener('change', refresh, options);
  document.addEventListener('visibilitychange', refresh, options);
  document.addEventListener('focusin', schedule, options);
  document.addEventListener('focusout', schedule, options);
  document.addEventListener('close', schedule, { ...options, capture: true });
  signal.addEventListener('abort', () => {
    near.disconnect();
    cancelAnimationFrame(frame);
    for (const scene of layout) scene.tracks.forEach(stopTrack);
    sectionMotion.destroy();
  }, { once: true });
}

export function MotionController() {
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const hero = document.querySelector('.hero');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const narrow = matchMedia('(max-width: 900px)');
    const fine = matchMedia('(min-width: 901px) and (hover: hover) and (pointer: fine)');
    const root = document.documentElement;
    const options = { passive: true, signal };
    function pointer(event) {
      if (fine.matches && event.pointerType === 'mouse') {
        if (root.dataset.pointer !== 'mouse') root.dataset.pointer = 'mouse';
      } else {
        delete root.dataset.pointer;
      }
    }
    if (fine.matches) {
      window.addEventListener('pointerover', pointer, options);
      window.addEventListener('pointerdown', pointer, options);
    }
    fine.addEventListener('change', () => {
      delete root.dataset.pointer;
      if (fine.matches) {
        window.addEventListener('pointerover', pointer, options);
        window.addEventListener('pointerdown', pointer, options);
      } else {
        window.removeEventListener('pointerover', pointer);
        window.removeEventListener('pointerdown', pointer);
      }
    }, { signal });
    if (root.dataset.opening === 'pending') {
      document.addEventListener('site-opening-released', () => createAnimator(signal, reduced), { once: true, signal });
      startOpening(hero, () => renderHero(hero, reduced, narrow, signal), signal);
    } else {
      createAnimator(signal, reduced);
    }
    return () => {
      controller.abort();
      delete root.dataset.pointer;
    };
  }, []);
  return null;
}
