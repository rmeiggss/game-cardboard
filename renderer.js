/**
 * renderer.js - Renderizador Canvas 2.5D de Alto Rendimiento (v0.1 Mobile Optimized)
 * Optimizado para GPUs móviles (Mali/Adreno): sin ctx.filter, sin shadowBlur en bucle.
 * Principio KISS (< 300 líneas).
 */
class MazeRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false }); // Optimización GPU sin canal alfa de fondo
    this.cardboardPattern = null;
    this.confetti = [];
    this.initTexture();
  }

  // Genera textura de cartón Kraft en caché
  initTexture() {
    const pCanvas = document.createElement('canvas');
    pCanvas.width = 120;
    pCanvas.height = 120;
    const pctx = pCanvas.getContext('2d');

    pctx.fillStyle = '#C89D7C';
    pctx.fillRect(0, 0, 120, 120);

    for (let y = 0; y < 120; y += 8) {
      pctx.fillStyle = 'rgba(181, 136, 99, 0.4)';
      pctx.fillRect(0, y, 120, 3);
      pctx.fillStyle = 'rgba(235, 206, 178, 0.22)';
      pctx.fillRect(0, y + 3, 120, 2);
    }

    for (let i = 0; i < 180; i++) {
      pctx.fillStyle = `rgba(90, 55, 25, ${Math.random() * 0.15 + 0.05})`;
      pctx.fillRect(Math.random() * 120, Math.random() * 120, Math.random() * 2 + 0.5, Math.random() * 2 + 0.5);
    }

    this.cardboardPattern = this.ctx.createPattern(pCanvas, 'repeat');
  }

  // Render principal a 60 FPS estable
  render(bounds, level, ball, tiltX, tiltY, mode, wallPreview, getCellCenter, getGridInter) {
    const ctx = this.ctx;
    const sx = -tiltX * 10;
    const sy = -tiltY * 10;

    this.drawFlaps(bounds, sx, sy);
    this.drawFloor(bounds);

    if (mode === 'build') this.drawGrid(bounds);

    this.drawHoles(level.holes, bounds.cellSize, sx, sy, getCellCenter);
    this.drawStartAndGoal(level.start, level.goal, bounds.cellSize, getCellCenter);
    this.drawWallsBatch(level.walls, sx, sy, getGridInter);

    if (mode === 'build' && wallPreview) this.drawPreview(wallPreview, getGridInter);

    this.drawMarble(ball, tiltX, tiltY, sx, sy);
    this.drawConfetti();
  }

  // Solapas de la caja (sin shadowBlur costoso)
  drawFlaps(bounds, sx, sy) {
    const ctx = this.ctx;
    ctx.fillStyle = '#4A3326';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    const flap = 22;
    const ox = bounds.left - flap, oy = bounds.top - flap;
    const ow = bounds.width + flap * 2, oh = bounds.height + flap * 2;

    // Sombra proyectada plana de alto rendimiento
    ctx.fillStyle = 'rgba(20, 10, 5, 0.45)';
    ctx.fillRect(ox + sx * 0.6, oy + sy * 0.6, ow, oh);

    // Borde de cartón exterior
    ctx.fillStyle = '#A77B5A';
    ctx.fillRect(ox, oy, ow, oh);

    // Pliegues en esquinas
    ctx.strokeStyle = '#8C6239';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ox, oy); ctx.lineTo(bounds.left, bounds.top);
    ctx.moveTo(ox + ow, oy); ctx.lineTo(bounds.left + bounds.width, bounds.top);
    ctx.moveTo(ox, oy + oh); ctx.lineTo(bounds.left, bounds.top + bounds.height);
    ctx.moveTo(ox + ow, oy + oh); ctx.lineTo(bounds.left + bounds.width, bounds.top + bounds.height);
    ctx.stroke();

    // Sombra interior de paredes
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.fillRect(bounds.left, bounds.top, bounds.width, 8);
    ctx.fillRect(bounds.left, bounds.top, 8, bounds.height);
  }

  // Suelo Kraft
  drawFloor(bounds) {
    this.ctx.fillStyle = this.cardboardPattern || '#C89D7C';
    this.ctx.fillRect(bounds.left, bounds.top, bounds.width, bounds.height);
  }

  // Grilla de construcción
  drawGrid(bounds) {
    const ctx = this.ctx;
    ctx.strokeStyle = 'rgba(140, 98, 57, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let c = 0; c <= 9; c++) {
      const x = bounds.left + c * bounds.cellSize;
      ctx.moveTo(x, bounds.top); ctx.lineTo(x, bounds.top + bounds.height);
    }
    for (let r = 0; r <= 14; r++) {
      const y = bounds.top + r * bounds.cellSize;
      ctx.moveTo(bounds.left, y); ctx.lineTo(bounds.left + bounds.width, y);
    }
    ctx.stroke();
  }

  // Dibuja hoyos trampa (optimizado, sin fugas de memoria)
  drawHoles(holes, cellSize, sx, sy, getCellCenter) {
    const ctx = this.ctx;
    const r = cellSize * 0.34;

    holes.forEach(h => {
      const hc = getCellCenter(h.col, h.row);
      // Fondo negro profundo
      ctx.beginPath();
      ctx.arc(hc.x, hc.y, r, 0, Math.PI * 2);
      ctx.fillStyle = '#0F0906';
      ctx.fill();

      // Sombra interior en dirección de la inclinación
      ctx.beginPath();
      ctx.arc(hc.x + sx * 0.3, hc.y + sy * 0.3, r * 0.85, 0, Math.PI * 2);
      ctx.fillStyle = '#1D120B';
      ctx.fill();

      // Borde de cartón cortado
      ctx.strokeStyle = '#8C5E35';
      ctx.lineWidth = 2;
      ctx.stroke();
    });
  }

  // Inicio y Meta
  drawStartAndGoal(start, goal, cellSize, getCellCenter) {
    const ctx = this.ctx;
    const r = cellSize * 0.34;

    // Meta Dorada
    const gc = getCellCenter(goal.col, goal.row);
    ctx.beginPath();
    ctx.arc(gc.x, gc.y, r, 0, Math.PI * 2);
    ctx.fillStyle = '#FFC048';
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = '#5A3D00';
    ctx.font = `bold ${Math.floor(cellSize * 0.42)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🏆', gc.x, gc.y + 1);

    // Inicio
    const sc = getCellCenter(start.col, start.row);
    ctx.beginPath();
    ctx.arc(sc.x, sc.y, r * 0.85, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(46, 213, 115, 0.25)';
    ctx.fill();
    ctx.strokeStyle = '#2ED573';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = `bold ${Math.floor(cellSize * 0.36)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⭐', sc.x, sc.y);
  }

  // BATCHING DE PAREDES (Máxima optimización móvil: 1 solo stroke para todas las paredes)
  drawWallsBatch(walls, sx, sy, getGridInter) {
    if (walls.length === 0) return;
    const ctx = this.ctx;

    // 1. Pase de Sombras Proyectadas (todas juntas en 1 draw call, sin Gaussian Blur)
    ctx.beginPath();
    walls.forEach(w => {
      const p1 = getGridInter(w.c1, w.r1), p2 = getGridInter(w.c2, w.r2);
      ctx.moveTo(p1.x + sx, p1.y + sy);
      ctx.lineTo(p2.x + sx, p2.y + sy);
    });
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(50, 30, 15, 0.32)';
    ctx.stroke();

    // 2. Pase de Base de Cartón Kraft
    ctx.beginPath();
    walls.forEach(w => {
      const p1 = getGridInter(w.c1, w.r1), p2 = getGridInter(w.c2, w.r2);
      ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y);
    });
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#B58863';
    ctx.stroke();

    // 3. Pase Superior Iluminado
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#D4AA85';
    ctx.stroke();

    // 4. Detalle de línea de corte
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#8C6239';
    ctx.stroke();
  }

  // Previsualización de pared en construcción
  drawPreview(preview, getGridInter) {
    const p1 = getGridInter(preview.c, preview.r);
    const p2 = preview.hover;
    this.ctx.beginPath();
    this.ctx.moveTo(p1.x, p1.y); this.ctx.lineTo(p2.x, p2.y);
    this.ctx.lineWidth = 10;
    this.ctx.lineCap = 'round';
    this.ctx.strokeStyle = 'rgba(46, 213, 115, 0.6)';
    this.ctx.stroke();
  }

  // Dibuja la canica (SIN ctx.filter = 'blur' para máxima fluidez móvil)
  drawMarble(ball, tiltX, tiltY, sx, sy) {
    const r = ball.radius * ball.scale;
    if (r <= 0.5) return;
    const ctx = this.ctx;
    const cfg = MARBLE_TYPES[ball.currentMarbleType] || MARBLE_TYPES.acero;

    // Sombra nítida translúcida (0% coste de GPU en Android)
    if (!ball.isFalling) {
      ctx.beginPath();
      ctx.arc(ball.x + sx * 0.8, ball.y + sy * 0.8, r * 0.95, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(30, 15, 5, 0.30)';
      ctx.fill();
    }

    // Cuerpo con gradiente
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, r, 0, Math.PI * 2);
    const lx = ball.x - tiltX * (r * 0.35);
    const ly = ball.y - tiltY * (r * 0.35);
    const grad = ctx.createRadialGradient(lx, ly, r * 0.1, ball.x, ball.y, r);
    grad.addColorStop(0, cfg.color1);
    grad.addColorStop(0.5, cfg.color2);
    grad.addColorStop(1, cfg.color3);
    ctx.fillStyle = grad;
    ctx.fill();

    // Brillo especular
    ctx.beginPath();
    ctx.arc(lx - r * 0.15, ly - r * 0.15, r * 0.28, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.2)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Confeti de victoria
  spawnConfetti(bounds) {
    this.confetti = [];
    const colors = ['#FF4757', '#2ED573', '#1E90FF', '#FFA502', '#FF6B81'];
    for (let i = 0; i < 50; i++) {
      this.confetti.push({
        x: bounds.left + bounds.width / 2 + (Math.random() * 80 - 40),
        y: bounds.top + bounds.height / 2 + (Math.random() * 80 - 40),
        vx: Math.random() * 10 - 5,
        vy: Math.random() * -12 - 3,
        size: Math.random() * 8 + 5,
        color: colors[Math.floor(Math.random() * colors.length)],
        rot: Math.random() * 360,
        vRot: Math.random() * 8 - 4,
        alpha: 1.0
      });
    }
  }

  drawConfetti() {
    for (let i = this.confetti.length - 1; i >= 0; i--) {
      const p = this.confetti[i];
      p.x += p.vx; p.y += p.vy; p.vy += 0.35;
      p.rot += p.vRot; p.alpha -= 0.009;

      if (p.alpha <= 0) { this.confetti.splice(i, 1); continue; }
      this.ctx.save();
      this.ctx.translate(p.x, p.y);
      this.ctx.rotate((p.rot * Math.PI) / 180);
      this.ctx.fillStyle = p.color;
      this.ctx.globalAlpha = p.alpha;
      this.ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size * 0.6);
      this.ctx.restore();
    }
  }
}
