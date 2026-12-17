(() => {
  const image = document.querySelector('.projects-art');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  if (!image || reducedMotion.matches) return;

  const hero = image.closest('.hero-stage') ?? image.closest('.intro') ?? document.querySelector('main');
  async function build() {
    try {
      await image.decode();
    } catch {
      return;
    }
    if (reducedMotion.matches) return;

    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) return;
    canvas.className = 'projects-art masonry-animation';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;

    const rows = 13;
    const columns = 10;
    const rowHeight = Math.ceil(canvas.height / rows);
    const brickWidth = Math.ceil(canvas.width / columns);
    const bricks = [];
    for (let row = 0; row < rows; row++) {
      for (let column = -1; column <= columns; column++) {
        const x = Math.max(0, column * brickWidth + (row % 2) * brickWidth / 2);
        const right = Math.min(canvas.width, (column + 1) * brickWidth + (row % 2) * brickWidth / 2);
        if (right <= x) continue;
        const y = row * rowHeight;
        const height = Math.min(rowHeight, canvas.height - y);
        const delay = (rows - 1 - row) * 185 + Math.abs(column - 4) * 48;
        bricks.push({ x, y, width: right - x, height, delay, direction: column % 2 ? 1 : -1 });
      }
    }

    image.after(canvas);
    image.classList.add('masonry-source');
    let start;
    let frameId = 0;
    let hover;
    let click;
    let building = true;

    function showArtwork() {
      image.classList.remove('masonry-source');
      canvas.hidden = true;
    }

    function schedule() {
      if (!frameId) frameId = requestAnimationFrame(frame);
    }

    function getPoint(event) {
      const rect = image.getBoundingClientRect();
      const scale = Math.min(rect.width / canvas.width, rect.height / canvas.height);
      if (!scale) return;
      const x = (event.clientX - rect.left - (rect.width - scale * canvas.width) / 2) / scale;
      const y = (event.clientY - rect.top - (rect.height - scale * canvas.height) / 2) / scale;
      if (x >= canvas.width * .16 && x <= canvas.width * .84 && y >= 0 && y <= canvas.height) return { x, y };
    }

    hero.addEventListener('pointermove', (event) => {
      if (event.pointerType === 'touch' || reducedMotion.matches) return;
      hover = getPoint(event);
      schedule();
    }, { passive: true });
    hero.addEventListener('pointerleave', () => {
      hover = undefined;
      schedule();
    });
    hero.addEventListener('click', (event) => {
      if (reducedMotion.matches || event.target.closest('a, button')) return;
      const point = getPoint(event);
      if (point) {
        click = { ...point, started: performance.now() };
        schedule();
      }
    });

    function frame(now) {
      frameId = 0;
      if (reducedMotion.matches) {
        hover = click = undefined;
        building = false;
        showArtwork();
        return;
      }
      if (click && now - click.started > 660) click = undefined;
      if (!building && !hover && !click && bricks.every((brick) => Math.abs(brick.lift ?? 0) < .08)) {
        showArtwork();
        return;
      }
      image.classList.add('masonry-source');
      canvas.hidden = false;
      start ??= now;
      const elapsed = now - start;
      context.clearRect(0, 0, canvas.width, canvas.height);
      let settled = true;
      for (const brick of bricks) {
        const age = building ? elapsed - brick.delay : Infinity;
        const fallTime = 540;
        const progress = Math.min(1, age / fallTime);
        if (age < fallTime + 240) settled = false;
        if (progress <= 0) continue;
        const remaining = 1 - progress;
        const fall = 1 - progress ** 2;
        const approach = progress < 1 ? fall * 94 : 0;
        const centerX = brick.x + brick.width / 2;
        const centerY = brick.y + brick.height / 2;
        const hoverDistance = hover ? Math.hypot(centerX - hover.x, centerY - hover.y) : Infinity;
        const clickDistance = click ? Math.hypot(centerX - click.x, centerY - click.y) : Infinity;
        const waveTime = click ? now - click.started - clickDistance * 1.25 : -1;
        const pulse = clickDistance < 220 && waveTime > 0 && waveTime < 320
          ? Math.sin(Math.PI * waveTime / 320) * (1 - clickDistance / 245) : 0;
        const targetLift = progress === 1 ? 14 * Math.max(0, 1 - hoverDistance / 180) + 24 * pulse : 0;
        brick.lift = (brick.lift ?? 0) * .72 + targetLift * .28;
        context.globalAlpha = Math.min(1, progress * 3);
        context.drawImage(image, brick.x, brick.y, brick.width, brick.height,
          brick.x + 31 * brick.direction * remaining ** 2, brick.y - approach - brick.lift,
          brick.width, brick.height);
        const contact = age - fallTime;
        if (contact >= 0 && contact < 240) {
          context.save();
          context.globalCompositeOperation = 'source-atop';
          context.globalAlpha = .22 * Math.sin(Math.PI * contact / 240);
          context.fillStyle = '#7f654d';
          context.fillRect(brick.x, brick.y + brick.height - 2, brick.width, 2);
          context.fillRect(brick.x, brick.y + 4, 2, brick.height - 6);
          context.restore();
        }
      }
      if (settled) building = false;
      // Render no more frames once the artwork and every lifted brick are still.
      if (building || click || bricks.some((brick) => Math.abs(brick.lift ?? 0) >= .08)) {
        const hoverChanged = hover && bricks.some((brick) => {
          const distance = Math.hypot(brick.x + brick.width / 2 - hover.x, brick.y + brick.height / 2 - hover.y);
          return Math.abs(brick.lift - 14 * Math.max(0, 1 - distance / 180)) > .08;
        });
        if (building || click || !hover || hoverChanged) schedule();
      } else if (!hover) {
        showArtwork();
      }
    }
    schedule();
  }

  build();
})();
