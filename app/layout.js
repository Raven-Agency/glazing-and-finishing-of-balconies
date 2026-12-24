import '@fontsource-variable/onest';
import './style.css';
import './motion.css';
import './scene-posters.css';
import './client-scope.css';

const openingBootstrap = `(() => {
  const nav = performance.getEntriesByType('navigation')[0];
  if (!(location.pathname==='/' || new RegExp('^/clients/[0-9]+-[a-z0-9-]+$').test(location.pathname)) || location.hash || nav?.type === 'back_forward') return;
  const root = document.documentElement;
  root.dataset.opening = 'pending';
  window.siteOpeningWatchdog = setTimeout(() => {
    if (root.dataset.opening === 'pending') {
      root.dataset.opening = 'unavailable';
      document.dispatchEvent(new Event('site-opening-released'));
    }
  }, 7500);
})();`;

export const metadata = {
  title: 'БАЛКОН — остекление и отделка балконов',
  description: 'Холодное и тёплое остекление, утепление, отделка и ремонт балконов под ключ. Подберите комплектацию и подготовьте заявку на замер.',
};

export default function Layout({ children }) {
  return <html lang="ru" suppressHydrationWarning>
    <head><script dangerouslySetInnerHTML={{ __html: openingBootstrap }} /></head>
    <body>{children}</body>
  </html>;
}

