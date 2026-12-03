/* The site's only script: small, progressive, and safe to run on every page. */

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const canHover = matchMedia('(hover: hover) and (pointer: fine)').matches;

/* ───────── reveal on scroll ───────── */
const revealer = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (e.isIntersecting) {
        e.target.classList.add('in');
        revealer.unobserve(e.target);
      }
    }
  },
  { rootMargin: '0px 0px -6% 0px', threshold: 0.06 },
);
document.querySelectorAll('.reveal').forEach((el) => revealer.observe(el));

/* ───────── silent moving thumbnails ───────── */
function load(v: HTMLVideoElement) {
  if (!v.getAttribute('src') && v.dataset.src) v.src = v.dataset.src;
}
function play(v: HTMLVideoElement) {
  load(v);
  const p = v.play();
  if (p) p.catch(() => {});
}
const previews = Array.from(document.querySelectorAll<HTMLVideoElement>('video[data-preview]'));
// a moving cover fades in over its poster only once frames are actually playing
for (const v of document.querySelectorAll<HTMLVideoElement>('video[data-preview], video[data-ambient]')) {
  v.addEventListener('playing', () => v.classList.add('on'));
  v.addEventListener('pause', () => v.classList.remove('on'));
}
if (!reduceMotion) {
  if (canHover) {
    // desktop: a card moves when you point at it
    for (const v of previews) {
      const host = v.closest<HTMLElement>('[data-preview-host]') ?? v;
      host.addEventListener('pointerenter', () => play(v));
      host.addEventListener('focusin', () => play(v));
      host.addEventListener('pointerleave', () => v.pause());
      host.addEventListener('focusout', () => v.pause());
    }
  } else {
    // phones: cards move while they are on screen
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const v = e.target as HTMLVideoElement;
          if (e.isIntersecting) play(v);
          else v.pause();
        }
      },
      { threshold: 0.6 },
    );
    previews.forEach((v) => io.observe(v));
  }
}

/* ───────── ambient video (the hero loop) ───────── */
// a loop is decoration: never with reduced motion, and not on a phone that asked to save data
const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
const ambient = Array.from(document.querySelectorAll<HTMLVideoElement>('video[data-ambient]'));
if (!reduceMotion && !saveData) {
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const v = e.target as HTMLVideoElement;
        if (e.isIntersecting) play(v);
        else v.pause();
      }
    },
    { threshold: 0.1 },
  );
  ambient.forEach((v) => io.observe(v));
}

/* ───────── reels: tap to watch with sound ───────── */
const reels = Array.from(document.querySelectorAll<HTMLElement>('[data-reel]'));
for (const box of reels) {
  const v = box.querySelector('video')!;
  const btn = box.querySelector<HTMLButtonElement>('[data-reel-play]')!;
  btn.addEventListener('click', () => {
    for (const other of reels) {
      if (other !== box) other.querySelector('video')?.pause();
    }
    v.muted = false;
    v.controls = true;
    box.classList.add('playing');
    play(v);
  });
  v.addEventListener('ended', () => {
    box.classList.remove('playing');
    v.controls = false;
    v.currentTime = 0;
  });
}

/* ───────── menu ───────── */
const menuBtn = document.querySelector<HTMLButtonElement>('[data-menu-toggle]');
const menu = document.querySelector<HTMLElement>('[data-menu]');
if (menuBtn && menu) {
  const set = (open: boolean) => {
    menuBtn.setAttribute('aria-expanded', String(open));
    menu.hidden = !open;
    document.documentElement.classList.toggle('menu-open', open);
  };
  menuBtn.addEventListener('click', () => set(menuBtn.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !menu.hidden) {
      set(false);
      menuBtn.focus();
    }
  });
  menu.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('a')) set(false);
  });
}

/* ───────── lightbox ───────── */
const triggers = Array.from(document.querySelectorAll<HTMLAnchorElement>('a[data-lightbox]'));
if (triggers.length) {
  const dlg = document.createElement('dialog');
  dlg.className = 'lightbox';
  dlg.setAttribute('aria-label', 'תמונה');
  dlg.innerHTML = `
    <figure>
      <img alt="" />
      <figcaption><span class="lb-alt"></span><span class="lb-count"></span></figcaption>
    </figure>
    <button class="lb-btn lb-close" type="button" aria-label="סגירה"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
    <button class="lb-btn lb-prev" type="button" aria-label="התמונה הקודמת"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg></button>
    <button class="lb-btn lb-next" type="button" aria-label="התמונה הבאה"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button>`;
  document.body.append(dlg);
  const im = dlg.querySelector('img')!;
  const altEl = dlg.querySelector<HTMLElement>('.lb-alt')!;
  const countEl = dlg.querySelector<HTMLElement>('.lb-count')!;
  let set: HTMLAnchorElement[] = [];
  let i = 0;
  const show = (k: number) => {
    i = (k + set.length) % set.length;
    const a = set[i];
    im.src = a.href;
    im.alt = a.dataset.alt ?? '';
    altEl.textContent = a.dataset.alt ?? '';
    countEl.textContent = `${i + 1} / ${set.length}`;
    countEl.setAttribute('dir', 'ltr');
    // warm the neighbours
    [set[(i + 1) % set.length], set[(i - 1 + set.length) % set.length]].forEach((n) => {
      const pre = new Image();
      pre.src = n.href;
    });
  };
  for (const a of triggers) {
    a.addEventListener('click', (e) => {
      e.preventDefault();
      set = triggers.filter((t) => t.dataset.lightbox === a.dataset.lightbox);
      show(set.indexOf(a));
      dlg.showModal();
    });
  }
  // RTL: "next" sits on the left
  dlg.querySelector('.lb-next')!.addEventListener('click', () => show(i + 1));
  dlg.querySelector('.lb-prev')!.addEventListener('click', () => show(i - 1));
  dlg.querySelector('.lb-close')!.addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) dlg.close();
  });
  dlg.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') show(i + 1);
    if (e.key === 'ArrowRight') show(i - 1);
  });
  let x0: number | null = null;
  dlg.addEventListener('touchstart', (e) => (x0 = e.touches[0].clientX), { passive: true });
  dlg.addEventListener('touchend', (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0;
    // swipe right = next in an RTL gallery
    if (Math.abs(dx) > 45) show(dx > 0 ? i + 1 : i - 1);
    x0 = null;
  });
}
