export function HeroLight() {
  return <svg className="motion-light hero-light" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
    <path data-hero-light="wide" pathLength="100" d="M351 318 Q355 301 382 291 L790 155 Q838 140 854 166" />
    <path data-hero-light="narrow" pathLength="100" d="M147 585 Q157 565 189 561 L748 480 Q814 468 852 498" />
  </svg>;
}

export function GalleryLight() {
  return <svg className="motion-light" viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <path data-motion-track="glass" pathLength="100" d="M644 101 L644 453 Q646 484 668 499 L871 554" />
    <path className="secondary-light" data-motion-track="glass-inner" pathLength="100" d="M784 89 L784 497 Q786 515 808 521 L888 545" />
    <path className="secondary-light" data-motion-track="glass-outer" pathLength="100" d="M953 124 L953 526 Q955 554 978 563" />
    <path className="warm-light" data-motion-track="desk" pathLength="100" d="M459 520 Q492 520 520 547 L771 731 Q819 770 895 776 L1000 776" />
  </svg>;
}

export function ProfileLight() {
  return <svg className="motion-light profile-light" viewBox="0 0 1000 1500" aria-hidden="true">
    <path data-motion-track="profile-glass" pathLength="100" d="M546 111 L670 361 L675 1059" />
    <path className="profile-metal" data-motion-track="profile-metal" pathLength="100" d="M684 1061 L724 1081 L727 1133 L656 1157 L726 1185 L726 1259 L663 1286" />
  </svg>;
}

export function OpeningScreen({ children }) {
  return <div id="opening-screen" aria-labelledby="opening-label">
    <div className="opening-content">
      {children}
      <p id="opening-label" role="status">Подготавливаем первый экран</p>
      <div className="opening-actions">
        <button type="button" data-opening-retry>Повторить загрузку</button>
        <button type="button" data-opening-continue>Перейти на сайт</button>
      </div>
    </div>
  </div>;
}
