import Image, { getImageProps } from 'next/image';
import { Estimate, Menu, MoreWorks } from './interface';
import { Icon } from './pictogram';
import { demoReviews, packages, prices, steps } from './content';
import { contacts } from './contacts';
import { GalleryLight, OpeningScreen, ProfileLight } from './motion-art';
import { MotionController } from './motion-controller';

// Tracings of the clear openings, in the coordinates of the two supplied photographs.
// Keep opaque jambs, slabs and the foreground railing on the architectural plate.
const apertures = {
  wide: [900, 376.5, [
    [[392,135],[425,128],[425,239],[392,240]], [[438,126],[519,112],[519,236],[438,239]],
    [[532,110],[635,94],[635,232],[532,235]], [[647,93],[679,87],[679,230],[647,231]],
    [[688,86],[716,82],[716,229],[688,230]],
  ]],
  slim: [350,525,[
    [[98,296],[156,283],[156,337],[98,351]], [[164,283],[244,265],[244,325],[164,337]],
    [[98,358],[156,344],[156,386],[98,389]], [[176,345],[244,331],[244,381],[176,385]],
  ]],
};
function FacadeView() {
  const view = <picture><source media="(max-width: 900px)" srcSet={heroMobile.srcSet} sizes={heroMobile.sizes} /><img {...heroDesktop} /></picture>;
  return <div className="facade-camera" aria-hidden="true">{view}
    <svg className="aperture-defs" width="0" height="0"><defs>{Object.entries(apertures).map(([id,[w,h,polys]]) =>
      <clipPath key={id} id={'balcony-pane-'+id} clipPathUnits="objectBoundingBox">{polys.map((poly,i) =>
        <polygon key={i} points={poly.map(([x,y])=>[x/w,y/h].join(',')).join(' ')} />)}</clipPath>)}</defs></svg>
    <div className="facade-apertures"><div className="room-sightline">{view}</div></div>
  </div>;
}

function Brand({ labelled = false, profile = null }) {
  if (profile) return <span className="brand client-brand">{profile.logo && <img src={profile.logo} alt={profile.key==='740-plastik'&&labelled?'':profile.name} width="120" height="37" decoding="async" />}{(!profile.logo||(labelled&&profile.key==="740-plastik")) && <span>{profile.name}</span>}</span>;
  return <span className="brand">
    <svg aria-hidden="true" viewBox="0 0 48 48" fill="currentColor">
      <path d="M7 25 29 5v10L17 26l12 9v8L7 28zm16-1 16-10v27L23 30v-6zm6 2 5 4v-8z" />
    </svg>
    {labelled && <span>БАЛКОН</span>}
  </span>;
}

const scenes = {
  rest: { title: 'Зона отдыха', text: 'Мягкое сиденье и место для небольшого стола', alt: 'Лоджия с мягкой скамьёй, столом и тёмными оконными рамами' },
  work: { title: 'Рабочее место', text: 'Стол у окна и свет для работы вечером', alt: 'Тёплая лоджия с письменным столом и панорамными окнами' },
  storage: { title: 'Система хранения', text: 'Встроенные шкафы вдоль стены', alt: 'Узкая лоджия со встроенными шкафами и остеклением' },
};

function GalleryImage({ kind, main = false, sample, opticalTracks }) {
  const { title, text, alt } = sample || scenes[kind];

  return <figure className={'gallery-item ' + (main ? 'gallery-main' : '')} data-object-id={'gallery-' + kind}>
    <div className="gallery-photo" data-poster="pending" data-preview={kind} style={sample ? {'--scene-poster': `url("${sample.poster}")`} : undefined}>
      <SceneImage kind={kind} asset={sample?.src} alt={alt} sizes={main ? '(max-width: 720px) 94vw, 45vw' : '(max-width: 720px) 44vw, 19vw'} />
      {main && <GalleryLight paths={opticalTracks} />}
      {main && <div className="image-labels"><span>{sample?"Остекление":"Тёплое остекление"}</span><span>{sample?"Рабочее место":"Встроенный стол"}</span></div>}
    </div>
    <figcaption><strong>{title}</strong><span>{text}</span>{sample&&<small>{sample.budget}</small>}</figcaption>
  </figure>;
}

function SceneImage({ kind, asset, alt, sizes }) {
  const { src, srcSet, ...props } = getImageProps({
    src: asset || '/media/' + kind + '.webp', alt, fill: true, sizes, fetchPriority: 'low',
  }).props;
  return <>
    <img {...props} className="staged-image"
      src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"
      data-scene-image data-scene-src={src} data-scene-srcset={srcSet} />
    <noscript><img {...props} src={src} srcSet={srcSet} /></noscript>
  </>;
}

function PriceList({rows=prices, demo=false}={}) {
  return <dl className="price-list">{rows.map(([name, value]) => <div key={name}><dt>{name}{demo && ' · пример'}</dt><dd>{value}</dd></div>)}</dl>;
}

const heroDesktop = getImageProps({ src: '/media/hero-facade-v3.webp', alt: '', fill: true, sizes: '94vw', loading: 'eager', fetchPriority: 'high' }).props;
const heroMobile = getImageProps({ src: '/media/hero-mobile.webp', alt: '', fill: true, sizes: '(max-width: 430px) 100vw, 65vw' }).props;

function ClientNote({children}) { return <p className="client-note">{children}</p>; }
function modelFor(profile) {
  const full = profile.scope==='full', repair = profile.scope==='repair';
  const base = profile.services;
  const direct = (name) => base.includes(name);
  // Fixed representative slots; other verified choices remain available in the inquiry.
  const cold = ['Холодное остекление', direct('Холодное остекление')];
  const warm = ['Тёплое остекление', direct('Тёплое остекление')];
  const example = name => [name,false];
  const serviceCards = base.slice(0,3).map(name=>[name,true]);
  for(const name of ['Подбор окон','Согласование размеров','Комплектация']) if(serviceCards.length<3 && !serviceCards.some(s=>s[0]===name)) serviceCards.push(example(name));
  const serviceLabels = [
    ...base.map(name=>[name,true]),
    ...[cold,warm].filter(([name])=>!direct(name)),
  ];
  const samplePackages = profile.verifiedPackages || (full
    ? packages
    : repair
      ? [['Осмотр окон','Опишите проблему с существующей рамой.'],['Замена остекления','Укажите размеры и состояние проёма.'],['Комплектация окна','Уточните профиль и желаемые створки.']]
      : [['Базовое остекление','Выбор рамы и размеров остекления.'],['Профиль и стеклопакет','Обсудите материал профиля и состав стеклопакета.'],['Остекление с монтажом','Разделите стоимость конструкций и установки.']]);
  for(const [name] of samplePackages) if(!serviceLabels.some(s=>s[0]===name)) serviceLabels.push(example(name));
  const samplePrices = profile.priceRows || prices;
  return {full,repair,serviceCards,serviceLabels,samplePackages,samplePrices,cold,warm};
}
function View({profile=null}) {
  const m=profile?modelFor(profile):null;
  const sign=(entry)=>entry[0]+(entry[1]?'':' · пример');
  const select=(name)=>sign([name,profile?.services.includes(name)]);
  const activePrices=m?m.samplePrices:prices;
  const activePackages=m?m.samplePackages:packages;
  const posted=!!profile?.priceRows;
  const workSamples=profile?.workSamples;
  return <>
    <OpeningScreen><Brand labelled profile={profile}/></OpeningScreen>
    <MotionController />
    <a className="skip" href="#services">К содержанию</a>
    <header className="header" data-layer-id="hero-navigation">
      <a className="home-link" href="#top" aria-label={(profile?.name || "БАЛКОН")+", начало страницы"}><Brand labelled profile={profile}/></a>
      <a className="header-contact" href="#contacts">Контакты</a>
      <Menu />
    </header>
    <main>
      <section id="top" className="hero" data-section-id="hero" aria-labelledby="hero-title">
        <div className="hero-ground" data-layer-id="hero-sky" />
        <div className="hero-word" data-object-id="hero-wordmark" aria-hidden="true">{profile?.word || "БАЛКОН"}</div>
        <div className="hero-pavement" data-layer-id="hero-support" />
        <div className="hero-image" data-object-id="hero-architecture">
          <FacadeView />
        </div>
        <div className="hero-copy" data-object-id="hero-copy">
          <h1 id="hero-title">{profile?.heading[0]||"Остекление"}<br /><span>{profile?.heading[1]||"и отделка"}</span><br />{profile?.heading[2]||"балконов"}</h1>
          <a className="button hero-cta" href="#estimate" data-intent="Рассчитать стоимость">Рассчитать стоимость <Icon /></a>
        </div>
        <aside className="hero-extra">
          {profile?<p className="client-locality">{profile.location.startsWith('Город')?'Город уточняется':profile.location.split(',')[0].split(' — ')[0]}<br /><small>Демонстрационная страница</small></p>:<p>Тёплое и холодное<br />остекление</p>}
          <div className="quick">
            <a href="#services"><Image className="quick-icon" src="/media/window.webp" alt="" width={24} height={24} loading="eager" /><Icon family="window" />Подобрать<br />остекление</a>
            <a href="#estimate" data-intent="Записаться на замер"><Image className="quick-icon" src="/media/measure.webp" alt="" width={24} height={24} loading="eager" /><Icon family="measure" />Записаться<br />на замер</a>
          </div>
        </aside>
      </section>

      <div className="dark">
        <div className="scroll-story">
        <div className="scroll-story-stage">
        <section id="services" className="section services" data-section-id="services" data-story-scene>
          <div className="rail">{m?<><a href="#services">Сравнение окон</a><a href="#insulation">{sign(m.serviceCards[1])}</a><a href="#finish">{sign(m.serviceCards[2])}</a></>:<><a href="#services">Остекление</a><a href="#insulation">Утепление</a><a href="#finish">Отделка</a></>}</div>
          <h2 className="balanced">Холодное и тёплое <em>остекление</em></h2>
          <div className="comparison-photo" data-layer-id="glazing-diptych">
            <div data-object-id="cold-glazing" data-poster="pending" data-preview="cold"><SceneImage kind="cold" sizes="(max-width: 1100px) 46vw, 530px" alt="Лоджия с холодным остеклением и бетонным парапетом" /></div>
            <div data-object-id="warm-glazing" data-poster="pending" data-preview="warm"><SceneImage kind="warm" sizes="(max-width: 1100px) 46vw, 530px" alt="Утеплённая лоджия с отделкой пола и креслом" /></div>
          </div>
          <div className="comparison-text">
            <div><h3>Холодное{m&&!m.cold[1]?" · пример":""}</h3><p>Защищает от осадков, ветра и пыли. Подходит для хранения и сезонного использования.</p><a className="inline-action" href="#estimate" data-service={m?sign(m.cold):"Холодное остекление"} data-intent="Подобрать остекление">Подобрать холодное <Icon /></a></div>
            <div><h3>Тёплое{m&&!m.warm[1]?" · пример":""}</h3><p>В сочетании с подходящим утеплением повышает комфорт зимой. Круглогодичное использование зависит от конструкции здания и теплоизоляции.</p><a className="inline-action" href="#estimate" data-service={m?sign(m.warm):"Тёплое остекление"} data-intent="Подобрать остекление">Подобрать тёплое <Icon /></a></div>
          </div>
          {profile&&<ClientNote>Две иллюстрации для сравнения конструкций; примеры не подтверждены как услуги компании.</ClientNote>}
        </section>

        <section className="section story-services" aria-label="Виды работ" data-story-scene>
          <div className="service-line">
            {m ? m.serviceCards.map(([name,verified],i)=><div key={name} id={i===1?'insulation':i===2?'finish':undefined}><h3>{name}{!verified&&" · пример"}</h3><p>{profile.serviceDescriptions?.[name] || (i===0?profile.summary:verified?"Укажите необходимые размеры и условия для этой работы.":"Вариант для обсуждения; наличие уточняется.")}</p></div>) : <>
            <div><h3>Оконные конструкции</h3><p>Пластиковые и алюминиевые окна, панорамное остекление, демонтаж старых рам.</p></div>
            <div id="insulation"><h3>Утепление</h3><p>Стены, пол и потолок. Состав работ подбираем по состоянию балкона и его назначению.</p></div>
            <div id="finish"><h3>Отделка</h3><p>Внутренняя и наружная отделка, напольное покрытие, освещение и встроенные шкафы.</p></div></>}
          </div>
          {profile&&<ClientNote>Отмеченные варианты иллюстративны. Все подтверждённые направления доступны в выборе работ в заявке.</ClientNote>}
        </section>

        <section id="works" className="section works" data-section-id="works" data-story-scene>
          <div className="section-sign"><Brand profile={profile}/></div>
          <h2 className="balanced">Балкон <em>как часть квартиры</em></h2>
          <p className="section-intro">{workSamples?"Проекты, опубликованные компанией на её сайте. Адрес каждого объекта не указан.":profile?"Три иллюстрации возможного использования лоджии, не портфолио компании.":"Три варианта обустройства лоджии."}</p>
          <div className="gallery"><GalleryImage kind="rest" sample={workSamples?.[0]} /><GalleryImage kind="work" main sample={workSamples?.[1]} opticalTracks={profile?.opticalTracks} /><GalleryImage kind="storage" sample={workSamples?.[2]} /></div>
          {workSamples ? <div className="work-actions"><a className="button dark-button" href="#estimate" data-intent="Получить консультацию">Обсудить похожий балкон <Icon /></a><MoreWorks records={workSamples.slice(3)} site={profile.site}/></div> : <a className="button dark-button" href="#estimate" data-intent="Получить консультацию">Обсудить похожий балкон <Icon /></a>}
        </section>
        </div>
        </div>

        <section id="prices" className="section pricing" data-section-id="pricing">
          <div><h2>Комплектации<br />и <em>цены</em></h2><p>Смета зависит от размеров, профиля, количества открывающихся створок, состояния конструкций и выбранной отделки.</p></div>
          <div>
            <div className="packages">{activePackages.map(([name, description]) => <a key={name} href="#estimate" data-service={profile?select(name):name} data-intent="Рассчитать стоимость"><span><strong>{profile?select(name):name}</strong><small>{description}</small></span><Icon /></a>)}</div>
            <p className="list-heading">{posted?"Опубликованные стартовые цены":profile?"Примерные суммы · демонстрация":"Ориентиры по работам"}</p>
            <PriceList rows={activePrices} demo={!!profile && !posted}/>
            <p className="muted">{profile?.priceNote || (profile?"Все суммы — иллюстративные ориентиры, не прайс компании. Отмеченные комплектации — примеры.":"Окончательная стоимость определяется после замера и согласования комплектации.")}</p>
          </div>
        </section>

        <section id="materials" className="section materials" data-section-id="materials">
          <div className="section-sign"><Brand profile={profile}/></div>
          <h2 className="balanced">Материалы для остекления <em>и отделки</em></h2>
          <div className="material-grid">
            <div className="material-scene" data-layer-id="material-scene">
              <div className="material-bg" data-layer-id="material-background" />
              <div className="material-object" data-object-id="window-profile" data-poster="pending" data-preview="profile"><SceneImage kind="profile" alt="Разрез оконного профиля и стеклопакета на образце пола" sizes="(max-width: 720px) 84vw, 42vw" /><ProfileLight /></div>
            </div>
            <div className="material-copy"><div className="material-detail" data-object-id="window-detail" data-poster="pending" data-preview="detail"><SceneImage kind="detail" alt="Примыкание оконного профиля к образцу напольной отделки" sizes="160px" /></div><h3>Подбираем профиль под задачу</h3>{profile?<><p>{profile.summary}</p><p>{profile.materialsText || "На иллюстрации — образец оконного профиля. Уточните у компании материал, размеры, совместимость и условия гарантии."}{profile.materialsText&&" Разрез на иллюстрации — демонстрационный образец, не конкретный продукт компании."}</p></>:<><p>Смотрим на состояние основания, размеры проёмов и назначение лоджии. Створки, покрытие пола и отделку согласуем до монтажа.</p><p>Остекление, утепление и отделку можно заказать у одного подрядчика. Условия гарантии уточняются по выбранным конструкциям и составу работ.</p></>}<a className="button dark-button" href="#estimate" data-intent="Получить консультацию">Уточнить материалы и гарантию <Icon /></a></div>
          </div>
        </section>

        <section id="process" className="section process" data-section-id="process">
          <h2>От замера <em>до сдачи</em></h2>
          {profile&&<ClientNote>Иллюстративная последовательность — точный порядок работ согласуется с компанией.</ClientNote>}
          <ol>{steps.map(([name, description], index) => <li key={name}><span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span><h3>{name}</h3><p>{description}</p></li>)}</ol>
          <a className="button dark-button" href="#estimate" data-intent="Записаться на замер">Запросить замер <Icon /></a>
        </section>

        <section id="estimate" className="section estimate" data-section-id="estimate">
          <div className="estimate-inner">
            <h2>{profile?.scope==="repair"?"Подготовить запрос на ремонт окна":profile?.scope==="windows"?"Рассчитать стоимость остекления":"Рассчитать стоимость балкона"}</h2>
            <div className="estimate-grid">
              <Estimate profile={profile} options={m?['Пока не определился',...new Set(m.serviceLabels.map(sign))]:undefined} />
              <aside><h3>Ориентиры по стоимости</h3><PriceList rows={activePrices} demo={!!profile && !posted}/><p>{profile?.priceNote || (profile?"Суммы приведены для демонстрации, это не прайс компании. Выберите работы и подготовьте текст запроса.":"Укажите известные размеры и работы. Точная смета зависит от замера и комплектации.")}</p></aside>
            </div>
          </div>
        </section>

        <section id="reviews" className="section reviews" data-section-id="reviews">
          <h2>{profile?"Отзывы · примеры":"Отзывы"}</h2>
          <div className="review-grid">{demoReviews.map(review => <blockquote key={review}>«{review}»{profile&&<small> · вымышленный пример</small>}</blockquote>)}</div>{profile&&<ClientNote>Вымышленные примеры отзывов для демонстрации оформления, не отзывы реальных клиентов.</ClientNote>}
        </section>

        <footer id="contacts" className="section footer" data-section-id="contacts">
          <div className="footer-content">
            <div><Brand labelled profile={profile}/><h2>Контакты</h2>{profile&&<p>{profile.location}</p>}<a className="button dark-button" href="#estimate" data-intent="Записаться на замер">Запросить замер <Icon /></a></div>
            {profile?<div><h3>Связь</h3>{profile.channels?<><p>{profile.contactNote}</p><ul>{profile.channels.map(({name,href})=><li key={name}><a href={href} target={href.startsWith("https:")?"_blank":undefined} rel="noopener noreferrer">{href.startsWith("tel:")?profile.phone:name} <Icon /></a></li>)}</ul></>:<><p>Демонстрационные каналы, без отправки.</p><ul>{["Telegram","WhatsApp","MAX"].map(name=><li key={name}>{name} · пример</li>)}{profile.site&&<li><a href={profile.site} target="_blank" rel="noopener noreferrer">Публичная страница <Icon /></a></li>}</ul></>}</div>:<div><h3>Мессенджеры</h3>{contacts.demo && <p>Демонстрационные контакты</p>}<ul>{contacts.links.map(({ name, href }) => <li key={name}><a href={href} target="_blank" rel="noopener noreferrer">{name} <Icon /></a></li>)}</ul></div>}
            <div><h3>На сайте</h3><ul><li><a href="#services">Услуги</a></li><li><a href="#works">Портфолио</a></li><li><a href="#prices">Цены</a></li></ul></div>
          </div>
          <div className="footer-rail"><span>{profile?profile.name+" · демонстрационная страница":"Остекление и отделка балконов"}</span><a href="#top">В начало <Icon /></a></div>
        </footer>
      </div>
    </main>
  </>;
}

export function ClientView({profile}) {
 return <div className="client-scope" data-client-scope style={profile.theme||undefined}><View profile={profile}/></div>;
}
export function Home() { return <View/>; }
