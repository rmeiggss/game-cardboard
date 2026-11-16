/**
 * generator.js - Generador Procedural de Laberintos 100% Solubles (v0.1)
 * Principio KISS: Algoritmo DFS + BFS con Verificación de Solvencia (< 300 líneas).
 */
class MazeGenerator {
  constructor(cols = 9, rows = 14) {
    this.cols = cols;
    this.rows = rows;
  }

  // Genera un nivel 100% ganable con dificultad progresiva
  generate(levelNum = 1) {
    let level = null;
    let attempts = 0;
    while (!level && attempts < 25) {
      attempts++;
      level = this.tryGenerate(levelNum);
    }
    return level;
  }

  tryGenerate(levelNum) {
    const start = { col: 1, row: 1 };
    const passages = this.createSpanningTree(start);
    const { distances, parents, maxCell } = this.solveBFS(start, passages);

    let goal = maxCell;
    if (levelNum <= 2) {
      const candidates = [];
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          const d = distances[r][c];
          if (d >= 8 && d <= 16) candidates.push({ col: c, row: r });
        }
      }
      if (candidates.length > 0) {
        goal = candidates[Math.floor(Math.random() * candidates.length)];
      }
    }

    // Identificar camino crítico hacia la meta
    const criticalPath = new Set();
    let curr = `${goal.col},${goal.row}`;
    while (curr) {
      criticalPath.add(curr);
      curr = parents.get(curr);
    }

    const walls = this.buildWallsFromPassages(passages, levelNum);

    // Ubicar agujeros verificando que nunca corten el camino de victoria
    const holes = this.placeFairHoles(criticalPath, walls, start, goal, levelNum);

    // Validación final: garantiza matemáticamente que hay paso libre
    if (!this.isSolvable(start, goal, walls, holes)) return null;

    return {
      id: `proc_lvl_${levelNum}`,
      name: `Caja #${levelNum}`,
      levelNum,
      start,
      goal,
      walls,
      holes
    };
  }

  // Árbol generador sin ciclos con Recursive Backtracker
  createSpanningTree(start) {
    const visited = Array.from({ length: this.rows }, () => Array(this.cols).fill(false));
    const passages = new Set();
    const stack = [{ col: start.col, row: start.row }];
    visited[start.row][start.col] = true;

    const dirs = [{ dc: 0, dr: -1 }, { dc: 1, dr: 0 }, { dc: 0, dr: 1 }, { dc: -1, dr: 0 }];

    while (stack.length > 0) {
      const current = stack[stack.length - 1];
      const neighbors = [];
      for (const d of dirs) {
        const nc = current.col + d.dc, nr = current.row + d.dr;
        if (nc >= 0 && nc < this.cols && nr >= 0 && nr < this.rows && !visited[nr][nc]) {
          neighbors.push({ col: nc, row: nr });
        }
      }

      if (neighbors.length > 0) {
        const next = neighbors[Math.floor(Math.random() * neighbors.length)];
        visited[next.row][next.col] = true;
        passages.add(`${current.col},${current.row}-${next.col},${next.row}`);
        passages.add(`${next.col},${next.row}-${current.col},${current.row}`);
        stack.push(next);
      } else {
        stack.pop();
      }
    }
    return passages;
  }

  // Búsqueda en anchura para calcular camino y distancias
  solveBFS(start, passages) {
    const distances = Array.from({ length: this.rows }, () => Array(this.cols).fill(-1));
    const parents = new Map();
    const queue = [start];
    distances[start.row][start.col] = 0;
    parents.set(`${start.col},${start.row}`, null);

    let maxDist = 0, maxCell = start;
    const dirs = [{ dc: 0, dr: -1 }, { dc: 1, dr: 0 }, { dc: 0, dr: 1 }, { dc: -1, dr: 0 }];

    while (queue.length > 0) {
      const u = queue.shift();
      const uDist = distances[u.row][u.col];
      if (uDist > maxDist) { maxDist = uDist; maxCell = u; }

      for (const d of dirs) {
        const nc = u.col + d.dc, nr = u.row + d.dr;
        if (nc >= 0 && nc < this.cols && nr >= 0 && nr < this.rows) {
          if (distances[nr][nc] === -1 && passages.has(`${u.col},${u.row}-${nc},${nr}`)) {
            distances[nr][nc] = uDist + 1;
            parents.set(`${nc},${nr}`, `${u.col},${u.row}`);
            queue.push({ col: nc, row: nr });
          }
        }
      }
    }
    return { distances, parents, maxCell };
  }

  // Convierte pasajes en paredes físicas
  buildWallsFromPassages(passages, levelNum) {
    const walls = [];
    const loopProb = Math.max(0.06, 0.35 - levelNum * 0.03);

    for (let c = 0; c < this.cols - 1; c++) {
      for (let r = 0; r < this.rows; r++) {
        if (!passages.has(`${c},${r}-${c + 1},${r}`) && Math.random() > loopProb) {
          walls.push({ c1: c + 1, r1: r, c2: c + 1, r2: r + 1 });
        }
      }
    }
    for (let r = 0; r < this.rows - 1; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (!passages.has(`${c},${r}-${c},${r + 1}`) && Math.random() > loopProb) {
          walls.push({ c1: c, r1: r + 1, c2: c + 1, r2: r + 1 });
        }
      }
    }
    return walls;
  }

  // Agujeros trampa: nunca en camino crítico, nunca pegados entre sí, y probados con BFS
  placeFairHoles(criticalPath, walls, start, goal, levelNum) {
    const holes = [];
    const targetCount = Math.min(1 + Math.floor(levelNum * 0.8), 8);

    const candidates = [];
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const key = `${c},${r}`;
        if (!criticalPath.has(key) && !(c === start.col && r === start.row) && !(c === goal.col && r === goal.row)) {
          candidates.push({ col: c, row: r });
        }
      }
    }

    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }

    for (const cand of candidates) {
      if (holes.length >= targetCount) break;
      // No colocar hoyos pegados entre sí para no tapar pasillos
      const tooClose = holes.some(h => Math.abs(h.col - cand.col) + Math.abs(h.row - cand.row) <= 1);
      if (tooClose) continue;

      // Verificar que el laberinto siga teniendo camino libre
      holes.push(cand);
      if (!this.isSolvable(start, goal, walls, holes)) {
        holes.pop(); // Revertir si corta el paso
      }
    }
    return holes;
  }

  // Validador matemático de camino libre de Start a Goal
  isSolvable(start, goal, walls, holes) {
    const holeSet = new Set(holes.map(h => `${h.col},${h.row}`));
    const visited = new Set();
    const queue = [start];
    visited.add(`${start.col},${start.row}`);

    const dirs = [{ dc: 0, dr: -1 }, { dc: 1, dr: 0 }, { dc: 0, dr: 1 }, { dc: -1, dr: 0 }];

    while (queue.length > 0) {
      const u = queue.shift();
      if (u.col === goal.col && u.row === goal.row) return true;

      for (const d of dirs) {
        const nc = u.col + d.dc, nr = u.row + d.dr;
        if (nc < 0 || nc >= this.cols || nr < 0 || nr >= this.rows) continue;
        if (holeSet.has(`${nc},${nr}`) || visited.has(`${nc},${nr}`)) continue;

        let blocked = false;
        if (d.dc === 1) {
          blocked = walls.some(w => w.c1 === u.col + 1 && w.c2 === u.col + 1 && Math.min(w.r1, w.r2) <= u.row && Math.max(w.r1, w.r2) >= u.row + 1);
        } else if (d.dc === -1) {
          blocked = walls.some(w => w.c1 === u.col && w.c2 === u.col && Math.min(w.r1, w.r2) <= u.row && Math.max(w.r1, w.r2) >= u.row + 1);
        } else if (d.dr === 1) {
          blocked = walls.some(w => w.r1 === u.row + 1 && w.r2 === u.row + 1 && Math.min(w.c1, w.c2) <= u.col && Math.max(w.c1, w.c2) >= u.col + 1);
        } else if (d.dr === -1) {
          blocked = walls.some(w => w.r1 === u.row && w.r2 === u.row && Math.min(w.c1, w.c2) <= u.col && Math.max(w.c1, w.c2) >= u.col + 1);
        }

        if (!blocked) {
          visited.add(`${nc},${nr}`);
          queue.push({ col: nc, row: nr });
        }
      }
    }
    return false;
  }
}

// Instancia global
window.mazeGenerator = new MazeGenerator(9, 14);
