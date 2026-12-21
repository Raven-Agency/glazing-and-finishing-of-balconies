'use client';

import { useEffect, useRef, useState } from 'react';
import { contacts } from './contacts';
import { prices } from './content';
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
  const desktopTrigger = useRef(null);
  const desktopMenu = useRef(null);
  const [desktopOpen, setDesktopOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpened, setMenuOpened] = useState(false);

  useEffect(() => {
    desktopMenu.current.dataset.controlsReady = 'true';
    document.dispatchEvent(new Event('site-controls-ready'));
    const wide = window.matchMedia('(min-width: 901px)');

    function closeInactiveMenu() {
      if (wide.matches) panel.current.close();
      else setDesktopOpen(false);
    }

    wide.addEventListener('change', closeInactiveMenu);
    return () => wide.removeEventListener('change', closeInactiveMenu);
  }, []);

  useEffect(() => {
    if (!desktopOpen) return;

    function closeOnEscape(event) {
      if (event.key !== 'Escape' || !desktopTrigger.current.getClientRects().length) return;
      setDesktopOpen(false);
      desktopTrigger.current.focus();
    }

    function closeOutside(event) {
      if (desktopMenu.current.getClientRects().length && !desktopMenu.current.contains(event.target)) setDesktopOpen(false);
    }

    document.addEventListener('keydown', closeOnEscape);
    document.addEventListener('pointerdown', closeOutside);
    return () => {
      document.removeEventListener('keydown', closeOnEscape);
      document.removeEventListener('pointerdown', closeOutside);
    };
  }, [desktopOpen]);

  return <>
    <div className="desktop-menu" ref={desktopMenu} data-open={desktopOpen} data-animate-open={menuOpened}>
      <button ref={desktopTrigger} className="menu-toggle" onClick={() => { setMenuOpened(true); setDesktopOpen(!desktopOpen); }} aria-controls="desktop-navigation" aria-expanded={desktopOpen}>
        <span><Icon family={desktopOpen ? "right" : "left"} /></span> Меню
      </button>
      <nav id="desktop-navigation" aria-label="Разделы сайта" data-menu-navigation hidden={!desktopOpen}>
        {sections.map(([id, title]) => <a key={id} href={'#' + id} onClick={() => setDesktopOpen(false)}>{title}</a>)}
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

const intents = ['Рассчитать стоимость', 'Записаться на замер', 'Подобрать остекление', 'Получить консультацию'];
const options = ['Пока не определился', ...prices.map(([label]) => label), 'Базовое остекление', 'Остекление с отделкой', 'Панорамное остекление'];

export function Estimate() {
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
      if (options.includes(action.dataset.service)) fields.service.value = action.dataset.service;
    }

    document.addEventListener('click', applySelection);
    return () => document.removeEventListener('click', applySelection);
  }, []);

  function prepare(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const dimensions = ['width', 'depth'].map(key => data.get(key));
    const details = data.get('details').trim();
    setSummary([
      'Здравствуйте! Хочу обсудить балкон.',
      'Цель: ' + data.get('intent'),
      'Работы: ' + data.get('service'),
      dimensions[0] && 'Ширина: ' + dimensions[0] + ' м',
      dimensions[1] && 'Глубина: ' + dimensions[1] + ' м',
      details && 'Комментарий: ' + details,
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
      <label>Планируемые работы<select name="service">{options.map(option => <option key={option}>{option}</option>)}</select></label>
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
      {contacts.demo && <p className="demo-note">Демонстрационные переходы. Контакты компании уточняются.</p>}
      <div className="channels">{contacts.links.map(({ name, href }) => <a key={name} href={href} target="_blank" rel="noopener noreferrer">{name} <Icon /></a>)}</div>
    </dialog>
  </>;
}
