'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { contacts } from './contacts';
import { prices, packages } from './content';
import { Icon } from './pictogram';

const sections = [
  ['services', 'Услуги'],
  ['works', 'Портфолио'],
  ['prices', 'Цены'],
  ['process', 'Этапы'],
  ['contacts', 'Контакты'],
];

export function Menu() {
  const panel = useRef(null);
  const mobileTrigger = useRef(null);
  const desktopMenu = useRef(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    desktopMenu.current.dataset.controlsReady = 'true';
    document.dispatchEvent(new Event('site-controls-ready'));
    const wide = window.matchMedia('(min-width: 901px)');

    function closeMobileMenu() {
      if (wide.matches) panel.current.close();
    }

    wide.addEventListener('change', closeMobileMenu);
    return () => wide.removeEventListener('change', closeMobileMenu);
  }, []);

  return <>
    <div className="desktop-menu" ref={desktopMenu}>
      <nav id="desktop-navigation" aria-label="Разделы сайта" data-menu-navigation>
        {sections.map(([id, title]) => <a key={id} href={'#' + id}>{title}</a>)}
      </nav>
    </div>
    <button ref={mobileTrigger} className="menu-toggle mobile-menu-toggle" onClick={() => { panel.current.showModal(); setMobileOpen(true); }} aria-haspopup="dialog" aria-expanded={mobileOpen}>
      <span><Icon family="menu" /></span> Меню
    </button>
    <dialog ref={panel} className="menu-panel" aria-label="Навигация" onClose={() => {
      setMobileOpen(false);
      const active = document.activeElement;
      if ((active === document.body || panel.current.contains(active)) && mobileTrigger.current.getClientRects().length) {
        mobileTrigger.current.focus({ preventScroll: true });
      }
    }}>
      <button className="close" type="button" aria-label="Закрыть меню" onClick={() => panel.current.close()}><Icon family="close" /></button>
      <nav aria-label="Разделы сайта" data-menu-navigation>
        {sections.map(([id, title]) => <a key={id} href={'#' + id} onClick={() => panel.current.close()}>{title}<Icon /></a>)}
      </nav>
    </dialog>
  </>;
}

export function MoreWorks({ records, site }) {
  const panel=useRef(null), trigger=useRef(null);
  return <>
    <button className="button dark-button" ref={trigger} type="button" aria-haspopup="dialog" onClick={()=>panel.current.showModal()}>Ещё {records.length} работы <Icon /></button>
    <dialog className="portfolio-dialog" ref={panel} aria-labelledby="portfolio-title" onClose={()=>trigger.current.focus({preventScroll:true})}>
      <button type="button" className="close" aria-label="Закрыть проекты" onClick={()=>panel.current.close()}><Icon family="close"/></button>
      <h2 id="portfolio-title">Другие варианты из портфолио</h2>
      <p>Проекты с официального сайта компании; адреса объектов и актуальность смет не указаны.</p>
      <div className="portfolio-grid">{records.map(record=><figure key={record.id} className="portfolio-card">
        <Image src={record.src} width={480} height={480} alt={record.alt} sizes="(max-width:680px) 85vw, 260px" />
        <figcaption><strong>{record.title}</strong><span>{record.text}</span><small>{record.budget}</small></figcaption>
      </figure>)}</div>
      <a className="inline-action" href={site} target="_blank" rel="noopener noreferrer">Источник: официальный сайт <Icon/></a>
    </dialog>
  </>;
}

const intents = ['Рассчитать стоимость', 'Записаться на замер', 'Подобрать остекление', 'Получить консультацию'];
const options = ['Пока не определился', ...new Set([...prices, ...packages].map(([label]) => label).concat('Холодное остекление','Тёплое остекление','Панорамное остекление'))];

export function Estimate({profile=null,options:scopedOptions}={}) {
  const actualOptions=profile?scopedOptions:options;
  const form = useRef(null);
  const dialog = useRef(null);
  const submit = useRef(null);
  const summaryField = useRef(null);
  const [summary, setSummary] = useState('');
  const [status, setStatus] = useState('');

  useEffect(() => {
    form.current.dataset.controlsReady = 'true';
    document.dispatchEvent(new Event('site-controls-ready'));
    function applySelection(event) {
      const action = event.target.closest('a[data-intent], a[data-service]');
      if (!action) return;
      const fields = form.current.elements;
      if (intents.includes(action.dataset.intent)) fields.intent.value = action.dataset.intent;
      if (actualOptions.includes(action.dataset.service)) fields.service.value = action.dataset.service;
    }

    document.addEventListener('click', applySelection);
    return () => document.removeEventListener('click', applySelection);
  }, [actualOptions]);

  function prepare(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const dimensions = ['width', 'depth'].map(key => data.get(key));
    const details = data.get('details').trim();
    setSummary([
      profile?'Здравствуйте! Хочу обсудить балкон с '+profile.name+'.':'Здравствуйте! Хочу обсудить балкон.',
      'Цель: ' + data.get('intent'),
      'Работы: ' + data.get('service'),
      dimensions[0] && 'Ширина: ' + dimensions[0] + ' м',
      dimensions[1] && 'Глубина: ' + dimensions[1] + ' м',
      details && 'Комментарий: ' + details,
      profile&&data.get('service').includes(' · пример')&&'Это демонстрационный вариант. Наличие и условия нужно уточнить.',
    ].filter(Boolean).join('\n'));
    setStatus('');
    dialog.current.showModal();
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(summary);
      setStatus('Заявка скопирована');
    } catch {
      summaryField.current.focus();
      summaryField.current.select();
      setStatus('Текст выделен. Скопируйте его с клавиатуры.');
    }
  }

  return <>
    <form ref={form} onSubmit={prepare}>
      <label>Цель обращения<select name="intent">{intents.map(intent => <option key={intent}>{intent}</option>)}</select></label>
      <label>Планируемые работы<select name="service">{actualOptions.map(option => <option key={option}>{option}</option>)}</select></label>
      <div className="dimensions">
        <label>Ширина, м<input name="width" type="number" inputMode="decimal" min="0.01" step="0.01" placeholder="Например, 3" /></label>
        <label>Глубина, м<input name="depth" type="number" inputMode="decimal" min="0.01" step="0.01" placeholder="Например, 1,2" /></label>
      </div>
      <label>Комментарий<textarea name="details" rows="3" maxLength="600" placeholder="Что хотите изменить на балконе?" /></label>
      <button ref={submit} className="button filled" type="submit">Подготовить заявку <Icon /></button>
    </form>
    <dialog ref={dialog} className="contact-panel" onClose={() => submit.current.focus({ preventScroll: true })} aria-labelledby="contact-title">
      <button className="close" aria-label="Закрыть окно связи" type="button" onClick={() => dialog.current.close()}><Icon family="close" /></button>
      <h2 id="contact-title">Как вам удобнее связаться?</h2>
      <textarea ref={summaryField} readOnly aria-label="Текст заявки" rows="6" value={summary} />
      <button className="button filled" type="button" onClick={copy}>Скопировать заявку <Icon family="copy" /></button>
      <p className="status" role="status">{status}</p>
      {profile?<><p className="demo-note">Демонстрация: ничего не отправлено. Скопируйте текст и используйте проверенный канал компании самостоятельно.</p><div className="channels">{profile.channels?profile.channels.map(({name,href})=><a key={name} href={href} target={href.startsWith("https:")?"_blank":undefined} rel="noopener noreferrer">{name} <Icon /></a>):["Telegram","WhatsApp","MAX"].map(name=><span key={name}>{name} · пример</span>)}</div></>:<>{contacts.demo && <p className="demo-note">Демонстрационные переходы. Контакты компании уточняются.</p>}
      <div className="channels">{contacts.links.map(({ name, href }) => <a key={name} href={href} target="_blank" rel="noopener noreferrer">{name} <Icon /></a>)}</div></>}
    </dialog>
  </>;
}
