import { gsap } from 'gsap';

export function facadeMotion(signal) {
  const root = document.querySelector('.hero');
  const media = gsap.matchMedia();
  media.add({ motion: '(prefers-reduced-motion: no-preference)', fine: '(min-width:901px) and (hover:hover) and (pointer:fine)' }, context => {
    if (!context.conditions.motion) return;
    const lifecycle = new AbortController();
    const opts = { passive:true, signal:lifecycle.signal };
    const camera = root.querySelector('.facade-camera'), room = root.querySelector('.room-sightline');
    const sight = { gaze:0, inspection:0 };
    const compact = !context.conditions.fine;
    // The foundation stays registered. Looking across the glazing uncovers more of
    // the room behind it; walls, frames, the rail and the wordmark do not float.
    camera.style.transformOrigin='54% 96%';
    const draw = () => {
      const n=sight.inspection, g=sight.gaze;
      // One write per physical plane; GSAP owns the two numeric driver tracks.
      // A compound "scale" alias is not a single DOM quickSetter property.
      camera.style.transform='scale('+(1+n*(compact?.026:.038)).toFixed(5)+') skewX('+(g*.58).toFixed(4)+'deg)';
      room.style.transform='translate('+((compact?.95:1.04)*n+g*.88).toFixed(4)+'%,'+(-n*.19).toFixed(4)+'%)';
    };
    const aim = gsap.quickTo(sight,'gaze',{duration:.44,ease:'power2.out',onUpdate:draw});
    const opening = gsap.timeline({paused:true,onUpdate:draw})
      .to(sight,{inspection:1,duration:1.75,ease:'sine.inOut'},.16)
      .to(sight,{inspection:0,duration:1.85,ease:'sine.inOut'},2.5);
    function settle() {if(!opening.isActive()&&!aim.tween.isActive()&&!sight.gaze&&!sight.inspection)return;opening.pause();aim.tween.pause();sight.gaze=0;sight.inspection=0;draw();}
    if (!location.hash && scrollY<12 && !document.hidden && document.documentElement.dataset.opening==='ready') opening.play();
    if (context.conditions.fine) {
      root.addEventListener('pointermove',ev=>{
        if(ev.pointerType!=='mouse'||document.hidden)return;
        const b=root.getBoundingClientRect();aim(Math.max(-1,Math.min(1,((ev.clientX-b.left)/b.width-.5)*2.8)));
      },opts);
      root.addEventListener('pointerleave',()=>aim(0),opts);
      root.addEventListener('pointerdown',ev=>{if(ev.pointerType!=='mouse')aim(0)},opts);
    }
    let away=scrollY>innerHeight*.7;
    const leave=()=>{
      if(document.hidden){settle();return;}
      if(scrollY>innerHeight*.7){away=true;settle();}
      // Another deliberate visit gets a fresh finite view, not an unattended loop.
      else if(away && scrollY<8){away=false;opening.restart();}
    };
    document.addEventListener('visibilitychange',leave,opts);
    window.addEventListener('scroll',leave,opts);
    window.addEventListener('hashchange',settle,opts);
    return ()=>{lifecycle.abort();opening.kill();aim.tween.kill();camera.style.removeProperty('transform');camera.style.removeProperty('transform-origin');room.style.removeProperty('transform');};
  });
  signal.addEventListener('abort',()=>media.revert(),{once:true});
}
