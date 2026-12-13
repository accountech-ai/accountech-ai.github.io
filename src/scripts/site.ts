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

/* ───────── photo strips: arrows for mouse and trackpad (touch scrolls them natively) ───────── */
for (const wrap of document.querySelectorAll<HTMLElement>('[data-strip]')) {
  const track = wrap.querySelector<HTMLElement>('.strip');
  const nav = wrap.querySelector<HTMLElement>('.strip-nav');
  const prev = wrap.querySelector<HTMLButtonElement>('[data-strip-prev]');
  const next = wrap.querySelector<HTMLButtonElement>('[data-strip-next]');
  if (!track || !nav || !prev || !next) continue;
  const items = Array.from(track.children) as HTMLElement[];
  const rtl = getComputedStyle(track).direction === 'rtl';
  // how far the strip has scrolled from its start edge, in either writing direction
  const pos = () => Math.abs(track.scrollLeft);
  const max = () => track.scrollWidth - track.clientWidth;
  const pad = () => parseFloat(getComputedStyle(track).scrollPaddingInlineStart) || 0;
  // where each photo starts along the scrolled content
  const starts = () => {
    const t = track.getBoundingClientRect();
    return items.map((li) => {
      const r = li.getBoundingClientRect();
      return { s: (rtl ? t.right - r.right : r.left - t.left) + pos(), w: r.width };
    });
  };
  let pending: number | null = null; // where a click already sent the strip, so quick clicks add up
  const settle = () => {
    pending = null;
    nav.hidden = max() <= 2;
    const atStart = pos() <= 2;
    const atEnd = pos() >= max() - 2;
    // an arrow that goes away hands its focus to the other one
    if (atStart && document.activeElement === prev) next.focus();
    if (atEnd && document.activeElement === next) prev.focus();
    prev.disabled = atStart;
    next.disabled = atEnd;
  };
  const go = (dir: 1 | -1) => {
    const from = pending ?? pos();
    const p = pad();
    const view = track.clientWidth - 2 * p;
    const list = starts();
    let to: number;
    if (dir > 0) {
      // the first photo cut off at the far edge leads the next page
      const cut = list.find((x) => x.s + x.w > from + p + view + 1);
      to = cut ? cut.s - p : max();
    } else {
      // the photo leading this page closes the previous one
      const lead = list.find((x) => x.s >= from + p - 1) ?? list[0];
      const first = list.find((x) => x.s >= lead.s - view - 1) ?? list[0];
      to = first.s - p;
    }
    to = Math.max(0, Math.min(max(), to));
    // already there: no scroll will run, so settle now
    if (Math.abs(to - pos()) < 1) return settle();
    pending = to;
    track.scrollTo({ left: rtl ? -to : to, behavior: reduceMotion ? 'auto' : 'smooth' });
  };
  prev.addEventListener('click', () => go(-1));
  next.addEventListener('click', () => go(1));
  if ('onscrollend' in window) track.addEventListener('scrollend', settle);
  else {
    let t = 0;
    track.addEventListener('scroll', () => {
      clearTimeout(t);
      t = window.setTimeout(settle, 140);
    }, { passive: true });
  }
  new ResizeObserver(settle).observe(track);
  addEventListener('load', settle, { once: true });
}

/* ───────── lightbox: page through a set of photos by swipe, arrows or keys ───────── */
const triggers = Array.from(document.querySelectorAll<HTMLAnchorElement>('a[data-lightbox]'));
if (triggers.length) {
  const arrow = (d: string) =>
    `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const dlg = document.createElement('dialog');
  dlg.className = 'lightbox';
  dlg.setAttribute('aria-label', 'תמונה');
  dlg.innerHTML = `
    <div class="lb-stage"><div class="lb-track">
      <div class="lb-slot"><img alt="" draggable="false" /></div>
      <div class="lb-slot"><img alt="" draggable="false" /></div>
      <div class="lb-slot"><img alt="" draggable="false" /></div>
    </div></div>
    <p class="lb-cap"><span class="lb-alt"></span><span class="lb-count" dir="ltr"></span></p>
    <p class="sr-only" role="status" aria-live="polite"></p>
    <button class="lb-btn lb-close" type="button" aria-label="סגירה"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
    <button class="lb-btn lb-prev" type="button" aria-label="התמונה הקודמת">${arrow('M9 5l7 7-7 7')}</button>
    <button class="lb-btn lb-next" type="button" aria-label="התמונה הבאה">${arrow('M15 5l-7 7 7 7')}</button>`;
  document.body.append(dlg);
  const stage = dlg.querySelector<HTMLElement>('.lb-stage')!;
  const track = dlg.querySelector<HTMLElement>('.lb-track')!;
  const slots = Array.from(dlg.querySelectorAll<HTMLElement>('.lb-slot')); // [previous, current, next]
  const altEl = dlg.querySelector<HTMLElement>('.lb-alt')!;
  const countEl = dlg.querySelector<HTMLElement>('.lb-count')!;
  const status = dlg.querySelector<HTMLElement>('[role="status"]')!;
  const prevBtn = dlg.querySelector<HTMLButtonElement>('.lb-prev')!;
  const nextBtn = dlg.querySelector<HTMLButtonElement>('.lb-next')!;
  const GAP = 24;
  // RTL: the next photo waits on the left, so pulling the photo to the right brings it in
  const s = getComputedStyle(document.documentElement).direction === 'rtl' ? 1 : -1;
  let set: HTMLAnchorElement[] = [];
  let i = 0;
  const D = () => stage.clientWidth + GAP;
  const at = (k: number) => set[((k % set.length) + set.length) % set.length];

  // a slot shows the thumbnail the page already has at once, then the sharp photo once it is decoded
  const fill = (slot: HTMLElement, k: number) => {
    const a = at(k);
    const img = slot.querySelector('img')!;
    const thumb = a.querySelector('img');
    const w = Number(thumb?.getAttribute('width'));
    const h = Number(thumb?.getAttribute('height'));
    if (w && h) img.style.setProperty('--ar', String(w / h));
    else img.style.removeProperty('--ar');
    const low = thumb?.currentSrc ?? '';
    slot.dataset.src = a.href;
    img.alt = a.dataset.alt ?? '';
    img.src = low || a.href;
    if (low && low !== a.href) {
      const hi = new Image();
      hi.src = a.href;
      const swap = () => {
        if (slot.dataset.src === a.href) img.src = a.href;
      };
      hi.decode().then(swap, swap);
    }
  };

  /* the track moves; the three slots sit beside each other at fixed offsets */
  let x = 0;
  let v = 0; // px/s
  let raf = 0;
  let heading: -1 | 0 | 1 = 0; // the page a running animation is turning to
  const setX = (val: number) => {
    x = val;
    track.style.transform = `translate3d(${x}px,0,0)`;
  };
  const place = () => {
    const d = D();
    slots.forEach((el, k) => {
      el.style.transform = `translate3d(${(1 - k) * s * d}px,0,0)`;
      if (k === 1) el.removeAttribute('aria-hidden');
      else el.setAttribute('aria-hidden', 'true');
    });
  };
  const caption = (announce: boolean) => {
    altEl.textContent = at(i).dataset.alt ?? '';
    countEl.textContent = `${i + 1} / ${set.length}`;
    if (announce) status.textContent = `תמונה ${i + 1} מתוך ${set.length}`;
  };
  // the page has turned: the slots shift one place and the track keeps its visual position
  const turn = (dir: 1 | -1, carry = 0) => {
    i = (((i + dir) % set.length) + set.length) % set.length;
    if (dir > 0) slots.push(slots.shift()!);
    else slots.unshift(slots.pop()!);
    place();
    setX(carry);
    fill(slots[dir > 0 ? 2 : 0], i + dir);
    caption(true);
  };

  // after release a spring takes over, starting at the finger's speed, so the photo leaves the hand as it moved
  const springTo = (target: number, bounce: boolean, done?: () => void) => {
    cancelAnimationFrame(raf);
    if (reduceMotion) {
      setX(target);
      v = 0;
      done?.();
      return;
    }
    const k = 280; // stiffness
    const c = 2 * Math.sqrt(k) * (bounce ? 0.8 : 1); // a touch of bounce after a fling, none from a button
    let last = performance.now();
    const tick = (now: number) => {
      let dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      let pos = x;
      while (dt > 0) {
        const h = Math.min(dt, 1 / 240);
        v += (-k * (pos - target) - c * v) * h;
        pos += v * h;
        dt -= h;
      }
      if (Math.abs(pos - target) < 0.4 && Math.abs(v) < 12) {
        setX(target);
        v = 0;
        done?.();
        return;
      }
      setX(pos);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  };
  const commit = (dir: -1 | 0 | 1, bounce: boolean) => {
    heading = dir;
    if (dir === 0) springTo(0, bounce);
    else
      springTo(s * dir * D(), bounce, () => {
        heading = 0;
        turn(dir);
      });
  };
  // arrows and keys: a page still sliding turns at once, keeping its motion, then the next one slides in
  const step = (dir: 1 | -1) => {
    if (set.length < 2 || drag) return;
    if (heading) {
      const h = heading;
      cancelAnimationFrame(raf);
      heading = 0;
      turn(h, x - s * h * D());
    }
    commit(dir, false);
  };
  // where a drag lands: a flick goes the way it was thrown, and a flick back cancels it;
  // a slow release lands on the photo that is more than 40% of the way in
  const decide = () => {
    const pos = s * x; // > 0: on the way to the next photo
    const vel = s * v;
    if (vel > 400) return pos > 12 ? 1 : 0;
    if (vel < -400) return pos < -12 ? -1 : 0;
    const d = D();
    return pos > d * 0.4 ? 1 : pos < -d * 0.4 ? -1 : 0;
  };

  /* while the finger is down the photo is the finger: no easing, no spring */
  let drag: { id: number; x0: number; y0: number; base: number; was: -1 | 0 | 1; axis: '' | 'x' | 'y'; trail: [number, number][] } | null = null;
  let dragged = false;
  stage.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    cancelAnimationFrame(raf); // catch a sliding page mid-way
    let was = heading;
    // caught past halfway: the photo mostly in view is the current one from here on
    if (heading && Math.abs(x) > D() / 2) {
      turn(heading, x - s * heading * D());
      was = 0;
    }
    heading = 0;
    dragged = false;
    drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, base: x, was, axis: '', trail: [[e.timeStamp, e.clientX]] };
  });
  stage.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x0;
    const dy = e.clientY - drag.y0;
    if (!drag.axis) {
      if (Math.hypot(dx, dy) < 8) return;
      drag.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      if (drag.axis === 'x') {
        try {
          stage.setPointerCapture(e.pointerId);
        } catch {}
        stage.classList.add('dragging');
      }
    }
    if (drag.axis !== 'x') return;
    dragged = true;
    // a single photo gives a little and resists
    setX(drag.base + (set.length < 2 ? dx * 0.2 : dx));
    drag.trail.push([e.timeStamp, e.clientX]);
    if (drag.trail.length > 8) drag.trail.shift();
  });
  const release = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const g = drag;
    drag = null;
    stage.classList.remove('dragging');
    v = 0;
    if (g.axis !== 'x') {
      // a tap or a vertical pan that caught a sliding page lets it carry on; a plain tap is the click handler's
      if (x !== 0) commit(g.was, false);
      return;
    }
    // the finger's speed over its last ~100ms
    const recent = g.trail.filter(([t]) => e.timeStamp - t < 100);
    if (recent.length > 1) {
      const [ta, xa] = recent[0];
      const [tb, xb] = recent[recent.length - 1];
      if (tb > ta) v = ((xb - xa) / (tb - ta)) * 1000;
    }
    commit(set.length < 2 ? 0 : decide(), true);
  };
  stage.addEventListener('pointerup', release);
  stage.addEventListener('pointercancel', release);

  // a tap on the dark around the photo closes it; the end of a drag does not
  dlg.addEventListener('click', (e) => {
    if (dragged) {
      dragged = false;
      return;
    }
    if ((e.target as HTMLElement).closest('img, button, .lb-cap')) return;
    dlg.close();
  });
  dlg.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      step(s > 0 ? 1 : -1);
    }
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      step(s > 0 ? -1 : 1);
    }
  });
  prevBtn.addEventListener('click', () => step(-1));
  nextBtn.addEventListener('click', () => step(1));
  dlg.querySelector('.lb-close')!.addEventListener('click', () => dlg.close());
  dlg.addEventListener('close', () => {
    cancelAnimationFrame(raf);
    heading = 0;
    drag = null;
    status.textContent = '';
  });
  new ResizeObserver(() => {
    if (!dlg.open || drag) return;
    cancelAnimationFrame(raf);
    if (heading) {
      const h = heading;
      heading = 0;
      turn(h);
    }
    place();
    setX(0);
  }).observe(stage);

  for (const a of triggers) {
    a.addEventListener('click', (e) => {
      e.preventDefault();
      set = triggers.filter((t) => t.dataset.lightbox === a.dataset.lightbox);
      i = set.indexOf(a);
      const many = set.length > 1;
      prevBtn.hidden = nextBtn.hidden = !many;
      slots[0].hidden = slots[2].hidden = !many;
      fill(slots[1], i);
      if (many) {
        fill(slots[0], i - 1);
        fill(slots[2], i + 1);
      }
      status.textContent = '';
      caption(false);
      dlg.showModal();
      place();
      setX(0);
    });
  }
}
