const clamp = (n: number) => Math.max(0, Math.min(1, n));
const ease = (n: number) => 1 - (1 - clamp(n)) ** 3;
const smooth = (n: number) => clamp(n) ** 2 * (3 - 2 * clamp(n));
const colors = ['#ffc5ff', '#b8a5ff', '#ffe38f', '#f4eaff'];

export function revealSale(banner: HTMLElement, hero: boolean) {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  if (motion.matches || !('IntersectionObserver' in window)) return () => {};

  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:absolute;pointer-events:none;left:0;top:-44px;width:100%;height:calc(100% + 88px)';
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  let frame = 0;
  function finish() {
    observer.disconnect();
    cancelAnimationFrame(frame);
    motion.removeEventListener('change', finish);
    banner.removeEventListener('focusin', finish);
    canvas.remove();
    canvas.width = 0;
    delete banner.dataset.reveal;
    banner.style.removeProperty('--shape');
  }

  // The pricing link scrolls up from the bottom edge. Wait for the whole banner.
  const threshold = hero ? 0.9 : 1;
  const nav = document.querySelector('.navbar')?.getBoundingClientRect().height ?? 0;
  const observer = new IntersectionObserver(([entry]) => {
    // At high zoom the full banner may never fit below the header.
    if (entry.rootBounds && entry.rootBounds.height < entry.boundingClientRect.height) return finish();
    if (entry.intersectionRatio < threshold) return;
    observer.disconnect();
    banner.dataset.reveal = 'playing';
    banner.append(canvas);
    const {width, height} = banner.getBoundingClientRect();
    const scale = Math.min(devicePixelRatio, 2);
    canvas.width = width * scale;
    canvas.height = (height + 88) * scale;
    ctx.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height / 2);
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.max(0, now - start);
      if (t >= 1600) return finish();
      drawFlash(ctx, banner, hero, width, height, t);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  }, {threshold, rootMargin: `-${nav}px 0px 0px`});

  banner.dataset.reveal = 'waiting';
  motion.addEventListener('change', finish);
  banner.addEventListener('focusin', finish);
  observer.observe(banner);
  return finish;
}

function drawFlash(ctx: CanvasRenderingContext2D, banner: HTMLElement, hero: boolean,
                   width: number, height: number, t: number) {
  ctx.clearRect(-width / 2, -height / 2 - 44, width, height + 88);

  function glow(x: number, radius: number, aspect: number, color: string, alpha: number) {
    if (alpha < .001) return;
    ctx.save();
    ctx.translate(x, 0);
    ctx.scale(1, aspect);
    const light = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
    light.addColorStop(0, color);
    light.addColorStop(.28, color + '80');
    light.addColorStop(1, color + '00');
    ctx.fillStyle = light;
    ctx.globalAlpha = clamp(alpha);
    ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
    ctx.restore();
  }

  function spark(x: number, y: number, size: number, angle: number, color: string, alpha: number) {
    if (alpha < .001) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(size, size);
    ctx.globalAlpha = clamp(alpha);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -1);
    ctx.quadraticCurveTo(.12, -.12, 1, 0);
    ctx.quadraticCurveTo(.12, .12, 0, 1);
    ctx.quadraticCurveTo(-.12, .12, -1, 0);
    ctx.quadraticCurveTo(-.12, -.12, 0, -1);
    ctx.fill();
    ctx.restore();
  }

  // Bloom into a circle, stretch into a capsule, then settle into the final corners.
  const dt = t - 365;
  const u = clamp((dt - 145) / 520);
  const stretch = 1 - (1 - smooth(u)) ** 1.65;
  const diameter = Math.min(43, height * .88) * ease(dt / 165);
  const h = diameter + (height - diameter) * smooth((dt - 150) / 295);
  const w = h + (width + (hero ? height : 0) - h) * stretch;
  const radius = hero ? h / 2 : h / 2 + (14 - h / 2) * smooth((u - .56) / .44);
  banner.style.setProperty('--shape', u === 1 ? 'none' :
    `inset(${(height - h) / 2}px ${(width - w) / 2}px round ${radius}px)`);

  const flash = clamp(t / 365) ** 1.75 * (1 - ease(dt / 206));
  const heat = smooth(t / 375) * (1 - smooth((t - 350) / 620));
  glow(0, 110 + stretch * 190, .30, '#803cff', .5 * heat);
  glow(0, 42, .68, '#d66dff', flash);
  glow(0, 120, .038, '#ffe8ff', flash);
  glow(0, 28, .95, '#ffb36b', flash);
  spark(0, 0, 18 * flash, t * .004, '#fffada', flash * 2.7);
  const bloom = smooth(dt / 105) * (1 - smooth((dt - 105) / 260));
  if (bloom && ctx.roundRect) {
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, radius);
    ctx.strokeStyle = `rgba(255,235,255,${.78 * bloom})`;
    ctx.stroke();
  }
  spark(0, 0, 9, 1.57 * smooth(dt / 240), '#fff4c4', bloom);
  for (const side of [-1, 1]) {
    glow(side * w / 2, 24, 1, '#dca2ff', .65 * Math.sin(Math.PI * u));
  }

  // Deterministic paths keep each particle continuous between frames.
  for (let i = 0; i < 29; i++) {
    const color = colors[i % 4];
    const side = i % 2 ? -1 : 1;
    const delay = i * 37 % 140;
    const k = clamp((t - delay) / (365 - delay));
    const distance = 1 - k * k;
    const x = side * (26 + i * 29 % 101) * distance;
    const y = (i * 17 % 65 - 32 + Math.sin(k * 4 + i) * 6) * distance;
    spark(x, y, 1.3 + i % 6 * .43, t * .005 + i, color, Math.sin(k * Math.PI));

    const out = clamp((t - 566 - i * 21 % 100) / (510 + i * 23 % 420));
    const dx = side * (.15 + (i * 37 % 100) * .0089) * width * .55 * ease(out);
    const dy = (i % 4 < 2 ? 1 : -1) * ease(out) * (height / 2 + 6 + i * 31 % 25) + out * out * 8;
    spark(dx, dy, 1.2 + i * 3 % 7 * .46, out * 3 + i, color, clamp(out * 12) * (1 - smooth((out - .25) / .75)));
  }
}
