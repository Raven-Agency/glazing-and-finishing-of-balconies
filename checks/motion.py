from playwright.sync_api import sync_playwright
from pathlib import Path
import json,sys,os,tempfile,traceback
D=Path(os.environ.get('QA_OUTPUT',tempfile.mkdtemp(prefix='balcony-motion-')));D.mkdir(parents=True,exist_ok=True)
URL=os.environ.get('QA_BASE_URL','http://127.0.0.1:3000/').rstrip('/')+'/'
profiles=[(1440,900,0,'wide'),(390,844,1,'phone'),(1920,1080,0,'xl'),(1366,768,0,'lap'),(1280,720,0,'hd'),(1024,768,0,'small'),(768,1024,1,'tab'),(430,932,1,'maxph'),(360,740,1,'minph'),(901,686,0,'edge'),(960,530,0,'short'),(844,390,1,'rot')]
def run(b,w,h,t,name):
 c=b.new_context(viewport=dict(width=w,height=h),is_mobile=bool(t),has_touch=bool(t))
 p=c.new_page();p.set_default_timeout(12000);errors=[];p.on('pageerror',lambda e: errors.append(str(e)))
 try:
  p.goto(URL+'#services',wait_until='domcontentloaded',timeout=60000)
  p.wait_for_function("document.querySelector('[data-controls-ready]')&&document.querySelector('.comparison-photo').dataset.sceneReadiness",timeout=35000)
  p.wait_for_timeout(290)
  def ev(expr,arg=None):return p.evaluate(expr,arg)
  def seek(y):ev("y=>window.scrollTo({top:y,behavior:'instant'})",y);p.wait_for_timeout(75)
  def state():return ev("""()=>({pin:document.documentElement.hasAttribute('data-scroll-chapters'),stage:document.querySelector('.scroll-story-stage').getBoundingClientRect().top,stageHeight:document.querySelector('.scroll-story-stage').offsetHeight,top:scrollY+document.querySelector('.scroll-story').getBoundingClientRect().top,travel:document.querySelector('.scroll-story').offsetHeight-document.querySelector('.scroll-story-stage').offsetHeight,active:[...document.querySelectorAll('[data-story-scene]')].findIndex(x=>x.hasAttribute('data-story-current')),inert:[...document.querySelectorAll('[data-story-scene]')].filter(e=>e.inert).length,overflow:document.documentElement.scrollWidth-innerWidth,header:getComputedStyle(document.querySelector('header')).position,hero:getComputedStyle(document.querySelector('.hero')).position,fc:getComputedStyle(document.querySelector('.hero-image')).transform,fine:matchMedia('(hover:hover) and (pointer:fine)').matches,heights:[...document.querySelectorAll('[data-story-scene]')].map(e=>[e.clientHeight,e.scrollHeight]),clearance:getComputedStyle(document.documentElement).scrollPaddingTop})""")
  init=state();print(name,'init',init,flush=True)
  assert init['overflow']<=1 and init['header']=='fixed',init
  pin=init['pin'];assert (not t and w>=901 and h>=680) or not pin
  if w>=1280:assert pin,init
  if pin:
   snap=[]
   for ix in (.14,.48,.85,.66,.48):
    seek(init['top']+ix*init['travel']);snap.append(state())
   assert [s['active'] for s in snap[:3]]==[0,1,2],snap
   assert all(abs(s['stage'])<2 and s['inert']==2 for s in snap)
   assert snap[1]['active']==snap[-1]['active']
   seek(init['top']+init['travel']+h*.3);assert state()['stage']<-10
   seek(h*.71);cas=ev("""()=>[document.querySelector('.hero').getBoundingClientRect().bottom,document.querySelector('.dark').getBoundingClientRect().top]""");assert cas[0]-cas[1]>h*.07
  else:
   assert not init['inert'];snap=[];cas=None
  seek(0);assert p.locator('#desktop-navigation').is_visible()==(w>900)
  if w<=900:
   menu=p.locator('.mobile-menu-toggle');menu.click();assert menu.get_attribute('aria-expanded')=='true';p.keyboard.press('Escape');p.wait_for_timeout(200)
   assert ev("document.activeElement===document.querySelector('.mobile-menu-toggle')")
   menu.click();link=p.locator('.menu-panel a[href="#works"]');link.click()
  else:p.locator('#desktop-navigation a[href="#works"]').click()
  p.wait_for_function("location.hash==='#works'");p.wait_for_timeout(1000)
  assert ev("!document.querySelector('#works').inert")
  p.locator('#works .button').click();p.wait_for_timeout(950);assert p.locator('select[name=intent]').input_value()=='Получить консультацию'
  p.locator('.packages a').nth(1).click();p.wait_for_timeout(1000);assert p.locator('[name=service]').input_value()=='Остекление с отделкой'
  p.locator('[name=width]').fill('3.25');p.locator('[name=depth]').fill('1.2');p.locator('[name=details]').fill('Синтетическая проверка');p.locator('form button').click()
  modal=p.locator('.contact-panel');assert modal.is_visible();out=modal.locator('textarea').input_value();assert '3.25' in out and '1.2' in out and 'Синтетическая' in out
  modal.locator('button.filled').click();assert modal.locator('[role=status]').inner_text()
  assert modal.locator('.channels a').count()==3
  p.keyboard.press('Escape');p.wait_for_timeout(210);assert ev("document.activeElement===document.querySelector('form button')")
  p.locator('form button').click();modal.locator('.close').click();assert not modal.evaluate('e=>e.open');modal.wait_for(state='hidden',timeout=2000)
  p.locator('.footer-rail a').click();p.wait_for_function('scrollY<3',timeout=6500)
  if name=='wide':
   p.wait_for_function("new DOMMatrix(getComputedStyle(document.querySelector('.facade-camera')).transform).m11>1.007",timeout=4500)
   p.wait_for_function("Math.abs(new DOMMatrix(getComputedStyle(document.querySelector('.facade-camera')).transform).m11-1)<.0002",timeout=8000)
  seek(h*.34);old=state()['fc'];assert old not in ['none','matrix(1, 0, 0, 1, 0, 0)'],old
  p.emulate_media(reduced_motion='reduce');p.wait_for_timeout(160);reduced=state();assert not reduced['pin'] and not reduced['inert'] and (reduced['fc'] in ['none','matrix(1, 0, 0, 1, 0, 0)'])
  p.emulate_media(reduced_motion='no-preference');p.wait_for_timeout(130);p.wait_for_function("expected=>document.documentElement.hasAttribute('data-scroll-chapters')===expected",arg=pin,timeout=4000)
  if name=='wide':
   p.set_viewport_size(dict(width=390,height=844));p.wait_for_timeout(260);assert not state()['pin'] and not state()['inert']
   p.set_viewport_size(dict(width=w,height=h));p.wait_for_timeout(260);assert state()['pin']
   # Hybrid: preserve fine pointer capabilities while directly emulating a touch event.
   sess=c.new_cdp_session(p);sess.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':620,'y':210}]});sess.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});p.wait_for_timeout(200);touchHybrid=state()
   p.mouse.move(714,310);p.wait_for_function("document.documentElement.hasAttribute('data-scroll-chapters')",timeout=3500);assert not touchHybrid['pin']
  else:touchHybrid=None
  assert not errors,errors
  r=dict(name=name,w=w,h=h,t=t,pin=pin,header=init['header'],cascade=cas,active=[s['active'] for s in snap],errors=errors,output=out,hybrid=touchHybrid)
  (D/(name+'.json')).write_text(json.dumps(r,ensure_ascii=False));print(name,'PASS',flush=True)
 finally:c.close()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking'])
 failed=[]
 for a in profiles:
  if len(sys.argv)>1 and a[-1] not in sys.argv[1:]:continue
  try:run(b,*a)
  except Exception as e:failed.append(a[-1]);print(a[-1],'FAIL',repr(e),flush=True);(D/(a[-1]+'.err')).write_text(traceback.format_exc())
 b.close()
 if failed:raise SystemExit('Failed: '+', '.join(failed))
