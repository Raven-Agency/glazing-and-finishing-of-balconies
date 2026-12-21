export function Icon({ family = 'arrow' }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {family === 'arrow' && <path d="M5 19 19 5M8 5h11v11" />}
    {family === 'right' && <path d="M5 12h14m0 0-6-6m6 6-6 6" />}
    {family === 'left' && <path d='M19 12H5m0 0 6 6m-6-6 6-6' />}
    {family === 'menu' && <path d="M4 9h16M4 15h16" />}
    {family === 'close' && <path d="m6 6 12 12M18 6 6 18" />}
    {family === 'window' && <path d="M3 4h18v16H3zM12 4v16" />}
    {family === 'measure' && <path d="m4 15 11-11 5 5L9 20zM8 11l2 2m1-5 2 2m1-5 2 2" />}
    {family === 'copy' && <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></>}
  </svg>;
}
