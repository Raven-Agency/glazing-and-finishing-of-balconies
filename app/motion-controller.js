'use client';
import { useEffect } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { deadline, decodeImage, startOpening } from './opening';
import { createSectionMotion } from './section-motion';
import { facadeMotion } from './facade-motion';

function mount(signal) {
  createSectionMotion(signal);
  facadeMotion(signal);
  const media=gsap.matchMedia();
  const building=document.querySelector('.hero-image'),header=document.querySelector('.header');
  media.add('(prefers-reduced-motion:no-preference)',()=>{
    // This small independent channel is absolute document travel: a sticky
    // element cannot serve as its own origin after a deep link / restoration.
    const place=()=>{const compact=innerWidth<=900;
      const offset=Math.min(compact?18:34,Math.max(0,scrollY)*(compact?.032:.052));
      const value='translate3d(0,'+offset.toFixed(2)+'px,0)';
      if(building.style.getPropertyValue('--facade-shift')!==value)building.style.setProperty('--facade-shift',value);
    };
    let frame=0;const schedule=()=>{if(!frame)frame=requestAnimationFrame(()=>{frame=0;place()})};
    place();window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('resize',schedule);
    ScrollTrigger.addEventListener('refresh',schedule);
    return ()=>{cancelAnimationFrame(frame);window.removeEventListener('scroll',schedule);window.removeEventListener('resize',schedule);
      ScrollTrigger.removeEventListener('refresh',schedule);building.style.removeProperty('--facade-shift')};
  });
  const gutter=()=>{if(!document.querySelector('dialog[open]'))document.documentElement.style.setProperty('--scroll-gap',Math.max(0,innerWidth-document.documentElement.clientWidth)+'px')};
  gutter();window.addEventListener('resize',gutter,{signal,passive:true});
  const scrolled=()=>{if(scrollY>30)header.setAttribute('data-scrolled','');else if(scrollY<8)header.removeAttribute('data-scrolled')};
  scrolled();window.addEventListener('scroll',scrolled,{signal,passive:true});
  const pointer=e=>{if(e.pointerType==='mouse'&&matchMedia('(hover:hover) and (pointer:fine)').matches)document.documentElement.dataset.pointer='mouse';else delete document.documentElement.dataset.pointer;};
  window.addEventListener('pointerover',pointer,{signal,passive:true});window.addEventListener('pointerdown',pointer,{signal,passive:true});
  const layout=[
    [document.querySelector('.comparison-photo'),null],
    [document.querySelector('.gallery'),'.gallery-main'],
    [document.querySelector('.material-grid'),'.material-object'],
  ];
  async function prepare([host,required]){
    host.dataset.sceneReadiness='loading';const timer=deadline(signal,7000);
    const results=await Promise.all([...host.querySelectorAll('[data-scene-image]')].map(async img=>{
      img.loading='eager';img.srcset=img.dataset.sceneSrcset;img.src=img.dataset.sceneSrc;
      try{await decodeImage(img,timer.signal);if(!signal.aborted)delete img.parentElement.dataset.poster;return [img,true];}
      catch{if(!signal.aborted)img.parentElement.dataset.poster='fallback';return [img,false];}
    }));timer.dispose();if(signal.aborted)return;
    host.dataset.sceneReadiness=results.filter(([el])=>!required||el.closest(required)).every(([,ok])=>ok)?'ready':'fallbackReady';
    // All staged images have reserved frame geometry. ResizeObserver refreshes
    // actual changes without interrupting a native smooth link on image decode.
  }
  const near=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){
    near.unobserve(entry.target);prepare(layout.find(([el])=>el===entry.target));
  }},{rootMargin:'65% 0px'});
  layout.forEach(([el])=>near.observe(el));
  signal.addEventListener('abort',()=>{near.disconnect();media.revert();delete document.documentElement.dataset.pointer},{once:true});
}
export function MotionController() {
  useEffect(()=>{
    const controller=new AbortController(), {signal}=controller;
    if(document.documentElement.dataset.opening==='pending'){
      document.addEventListener('site-opening-released',()=>mount(signal),{once:true,signal});
      startOpening(document.querySelector('.hero'),()=>{},signal);
    }else mount(signal);
    return ()=>controller.abort();
  },[]);
  return null;
}
