import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
gsap.registerPlugin(ScrollTrigger);
const q=(p,s)=>[...p.querySelectorAll(s)];
const fine='(min-width:901px) and (min-height:680px) and (hover:hover) and (pointer:fine)';
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));

export function createSectionMotion(signal) {
  const root=document.documentElement, story=document.querySelector('.scroll-story'), stage=story.firstElementChild;
  const scenes=q(stage,'[data-story-scene]'), header=document.querySelector('.header');
  const media=gsap.matchMedia(), reduced=matchMedia('(prefers-reduced-motion:reduce)');
  let pinned=null, refreshFrame=0, anchorFrame=0, releaseFocus, pinCleanup, touchFirst=false, savedFit='';
  let configure=()=>{}, galleryOptics=null, navigating=false, refreshPending=false;
  const clear=()=>{delete root.dataset.scrollChapters;story.style.removeProperty('--story-travel');
    scenes.forEach(s=>{delete s.dataset.storyPresent;delete s.dataset.storyCurrent;s.inert=false});pinned=null;};
  function resize(){
    cancelAnimationFrame(refreshFrame);
    refreshFrame=requestAnimationFrame(()=>{
      if(navigating){refreshPending=true;return;}
      refreshPending=false;configure();ScrollTrigger.refresh();
    });
  }
  const ro=new ResizeObserver(resize);ro.observe(document.querySelector('main'));
  for(const s of scenes)ro.observe(s);
  function pinStory() {
    const reading=scenes.find(s=>{const b=s.getBoundingClientRect();return b.top<innerHeight*.45&&b.bottom>innerHeight*.45});
    root.dataset.scrollChapters='';
    const clearance=parseFloat(getComputedStyle(root).getPropertyValue('--header-clearance'))||60;
    // Be conservative for translated, zoomed or unexpectedly long content. Never
    // hold a chapter whose links or captions need more room than the viewport.
    if(scenes.some(s=>s.scrollHeight>stage.clientHeight-clearance+3)){clear();return;}
    const weights=scenes.map(s=>clamp(.65+s.innerText.trim().split(/\s+/).length*.009,.92,1.48));
    const total=weights.reduce((a,b)=>a+b,0), starts=weights.map((_,i)=>weights.slice(0,i).reduce((a,b)=>a+b,0));
    story.style.setProperty('--story-travel',total*100+'svh');
    const master=gsap.timeline({paused:true,defaults:{ease:'power2.inOut'}});
    master.to({},{duration:total},0);
    const [compare,service,gallery]=scenes;
    const halves=q(compare,'.comparison-photo>div');
    halves.forEach((e,i)=>{
      master.fromTo(e,{xPercent:i?8:-8},{xPercent:0,duration:weights[0]*.25,immediateRender:true},0)
       .to(e,{xPercent:i?31:-31,opacity:0,duration:weights[0]*.27},weights[0]*.78);
    });
    master.to(q(compare,'.rail,.balanced,.comparison-text,.client-note'),{opacity:0,duration:weights[0]*.19},weights[0]*.73);
    const cards=q(service,'.service-line>div');
    cards.forEach((e,i)=>{
      const x=i===0?-33:i===cards.length-1?33:0;
      master.fromTo(e,{x,y:x?0:22,opacity:0},{x:0,y:0,opacity:1,duration:weights[1]*.22,immediateRender:true},starts[1]-weights[0]*.185+i*.024)
       .to(e,{opacity:0,y:i===1?-15:0,duration:weights[1]*.19},starts[1]+weights[1]*(i===1?.79:.90)+i*.012);
    });
    const disclosure=service.querySelector('.client-note');
    if(disclosure)master.fromTo(disclosure,{y:8,opacity:0},{y:0,opacity:1,duration:weights[1]*.22,immediateRender:true},starts[1]-weights[0]*.185)
      .to(disclosure,{y:-8,opacity:0,duration:weights[1]*.19},starts[1]+weights[1]*.79);
    const firstGallery=starts[2];
    q(gallery,'.gallery-item').forEach((e,i)=>{
      const middle=e.classList.contains('gallery-main');
      master.fromTo(e,{xPercent:middle?0:i===0?-15:15,y:middle?20:0,opacity:0},
        {xPercent:0,y:0,opacity:1,duration:weights[2]*(middle?.23:.3),immediateRender:true},firstGallery+(middle?-.20:.012));
    });
    master.fromTo(q(gallery,'.section-sign,.balanced,.section-intro,.works>.button'),{opacity:0},
      {opacity:1,duration:weights[2]*.2,immediateRender:true},firstGallery+.04);
    q(gallery,'.gallery-item:not(.gallery-main) img[data-scene-image]').forEach((img,i)=>
      master.fromTo(img,{yPercent:i?2:-2,scale:1.07},{yPercent:i?-2:2,scale:1.07,duration:weights[2]*.77,ease:'none',immediateRender:true},firstGallery));
    function presence(pos) {galleryOptics?.progress(clamp((pos-firstGallery)/weights[2],0,1)); scenes.forEach((s,i)=>{
      const active=pos>=starts[i]&& (i===scenes.length-1||pos<starts[i+1]);
      const present=pos>=starts[i]-.24 && (i===scenes.length-1||pos<=starts[i+1]+.15);
      s.toggleAttribute('data-story-current',active);s.toggleAttribute('data-story-present',present);s.inert=!active;
    });}
    const trigger=ScrollTrigger.create({trigger:story,start:'top top',end:'bottom bottom',animation:master,scrub:true,
      onUpdate:self=>presence(self.progress*total),onRefresh:self=>presence(self.progress*total)});
    presence(trigger.progress*total);pinned={trigger,starts,weights,total};
    if(reading && !location.hash)requestAnimationFrame(()=>{if(pinned?.trigger===trigger)go(reading,false,false)});
    return ()=>{const active=scenes.find(s=>s.hasAttribute('data-story-current'));
      const inside=scrollY>trigger.start+12 && scrollY<trigger.end-12;
      trigger.kill();master.revert();clear();
      if(active&&inside&&!signal.aborted)requestAnimationFrame(()=>{if(!pinned)go(active,false,false)});
    };
  }
  media.add({motion:'(prefers-reduced-motion:no-preference)',desktop:fine},ctx=>{
    if(!ctx.conditions.motion){clear();return;}
    // Geometry and focus tracking are independent of cards' styles. Use GSAP
    // context ownership so mode changes remove inline values and native flow wins.
    let pinContext;
    const g=q(document,'.gallery-main [data-motion-track^="glass"]'),desk=document.querySelector('[data-motion-track="desk"]');
    galleryOptics=gsap.timeline({paused:true}).to({},{duration:1},0)
      .fromTo(g,{strokeDashoffset:5,opacity:0},{strokeDashoffset:-27,opacity:.72,duration:.14,stagger:.042},.22)
      .to(g,{strokeDashoffset:-63,opacity:0,duration:.13,stagger:.042},.39)
      .fromTo(desk,{strokeDashoffset:0,opacity:0},{strokeDashoffset:-29,opacity:.78,duration:.13},.60)
      .to(desk,{strokeDashoffset:-67,opacity:0,duration:.17},.74);
    const local=({progress})=>{if(!pinned)galleryOptics?.progress(progress)};
    ScrollTrigger.create({trigger:'.gallery-main .gallery-photo',start:'top 78%',end:'bottom 40%',onUpdate:local,onRefresh:local});
    function evaluateFit(){
      const key=[innerWidth,innerHeight,touchFirst,document.fonts.status,...scenes.map(s=>s.textContent.length)].join(':');
      if(key===savedFit)return;savedFit=key;
      if(pinContext){pinContext.revert();pinContext=null;}
      pinCleanup?.();pinCleanup=null;
      if(ctx.conditions.desktop&&!touchFirst)pinContext=gsap.context(()=>{pinCleanup=pinStory()||null;});
    }
    configure=evaluateFit;savedFit='';evaluateFit();
    const profile=document.querySelector('.material-object'), board=document.querySelector('.material-bg'), detail=document.querySelector('.material-detail');
    const assembly=gsap.timeline({scrollTrigger:{trigger:profile.closest('.material-scene'),start:'top 89%',end:'center 56%',scrub:true}});
    assembly.fromTo(board,{scaleX:.80,transformOrigin:'50% 92%'},{scaleX:1,ease:'power2.out',duration:.72},0)
      .fromTo(profile,{scale:.94,transformOrigin:'48% 91%'},{scale:1,duration:.85,ease:'sine.out'},.08)
      .fromTo(detail,{clipPath:'inset(0 40% 0 0 round 18px)'},{clipPath:'inset(0 0% 0 0 round 18px)',duration:.62,ease:'sine.inOut'},.40);
    // In natural flow the diptych opens at its real centre joint. No texts move.
    const art=story.querySelector('.comparison-photo'),imgs=q(art,'img[data-scene-image]');
    const joint=gsap.timeline({scrollTrigger:{trigger:art,start:'top 90%',end:'center 58%',scrub:true}});
    imgs.forEach((img,i)=>joint.fromTo(img,{scale:1.11,xPercent:i?2.5:-2.5},{scale:1,xPercent:0,duration:.85,ease:'power2.out'},i*.12));
    // Masked glass profiles receive one local inspection when their own pixels
    // are visible, not when a distant section heading enters the viewport.
    [ ['.material-object','.profile-light path'] ].forEach(([host,sel])=>{
      const edges=q(document,sel);
      gsap.timeline({scrollTrigger:{trigger:host,start:'top 71%',end:'bottom 51%',scrub:true}})
        .fromTo(edges,{strokeDashoffset:4,opacity:0},{strokeDashoffset:-27,opacity:.65,duration:.5,stagger:.15},0)
        .to(edges,{strokeDashoffset:-65,opacity:0,duration:.5,stagger:.15},.5);
    });
    return ()=>{galleryOptics=null;configure=()=>{};savedFit='';pinContext?.revert();pinCleanup?.();pinCleanup=null;clear();};
  });
  const point=e=>{const t=e.pointerType==='touch';if(t!==touchFirst){touchFirst=t;resize()}};
  window.addEventListener('pointerdown',point,{signal,passive:true});
  window.addEventListener('pointermove',e=>{if(touchFirst&&e.pointerType==='mouse')point(e)},{signal,passive:true});
  function destination(anchor){
    if(anchor.id==='top')return 0;
    const i=scenes.indexOf(anchor.closest('[data-story-scene]'));
    if(pinned&&i>=0){const {trigger,starts,weights,total}=pinned;
      return trigger.start+(trigger.end-trigger.start)*(starts[i]+weights[i]*.48)/total;}
    return scrollY+anchor.getBoundingClientRect().top-(parseFloat(getComputedStyle(root).scrollPaddingTop)||0);
  }
  function focusAfter(el,y,smooth){
    let timer;
    function clean(){clearTimeout(timer);window.removeEventListener('scrollend',arrive);releaseFocus=null;
      navigating=false;if(refreshPending)resize();
    }
    function arrive(){if(Math.abs(scrollY-y)>3)return;clean();if(!el.hasAttribute('tabindex')){el.tabIndex=-1;el.addEventListener('blur',()=>el.removeAttribute('tabindex'),{once:true})}el.focus({preventScroll:true});}
    releaseFocus=clean;window.addEventListener('scrollend',arrive);timer=setTimeout(()=>{arrive();clean()},1800);requestAnimationFrame(arrive);
  }
  function go(el,smooth,focus){
    releaseFocus?.();
    const y=clamp(destination(el),0,document.documentElement.scrollHeight-innerHeight);
    navigating=Boolean(focus&&smooth&&!reduced.matches&&Math.abs(scrollY-y)>3);
    window.scrollTo({top:y,behavior:smooth&&!reduced.matches?'smooth':'instant'});if(focus)focusAfter(el,y,smooth&&!reduced.matches);}
  function hash(){cancelAnimationFrame(anchorFrame);anchorFrame=requestAnimationFrame(()=>{const el=document.getElementById(location.hash.slice(1));if(el)go(el,false,false)});}
  document.addEventListener('click',e=>{
    const a=e.target.closest('a[href^="#"]');if(!a||e.defaultPrevented||e.button!==0||e.ctrlKey||e.shiftKey||e.metaKey||e.altKey)return;
    const el=document.getElementById(a.hash.slice(1));if(!el)return;e.preventDefault();
    if(location.hash!==a.hash)history.pushState(null,'',a.hash);go(el,true,true);
  },{signal});
  window.addEventListener('hashchange',hash,{signal});window.addEventListener('pageshow',hash,{signal});
  document.fonts.ready.then(()=>{if(!signal.aborted){resize();if(location.hash)hash();}});
  if(location.hash)hash();
  signal.addEventListener('abort',()=>{ro.disconnect();cancelAnimationFrame(refreshFrame);cancelAnimationFrame(anchorFrame);releaseFocus?.();media.revert();clear();},{once:true});
  return {refresh:resize};
}
