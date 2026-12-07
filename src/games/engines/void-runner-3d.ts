import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Void Runner 3D — original GameVerse Studio Three.js lane runner.
   Dodge obstacles across three neon lanes in true perspective 3D.
   Falls back to a software-projected 2D view where WebGL is unavailable
   (headless tests, ancient GPUs). Logic is pure 3D math either way. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Obstacle = { lane: number; z: number; hit: boolean };
type Star = { lane: number; z: number; got: boolean };

const LANES = [-2.4, 0, 2.4];
const engine: EngineModule = {
  start(canvas, hooks) {
    // ---- detect WebGL without locking a context we may not use ----
    let gl: WebGLRenderingContext | WebGL2RenderingContext | null = null;
    try {
      if (typeof canvas.getContext === 'function') {
        gl = (canvas.getContext('webgl2') as WebGLRenderingContext | null)
          || (canvas.getContext('webgl') as WebGLRenderingContext | null);
      }
    } catch { gl = null; }

    let ctx2d: CanvasRenderingContext2D | null = null;
    if (!gl) {
      ctx2d = setupCanvas(canvas);
      canvas.width = W;
      canvas.height = H;
    } else {
      canvas.width = W;
      canvas.height = H;
    }

    // ---- shared pure-3D state ----
    let lane = 1;              // 0 | 1 | 2
    let targetX = 0;
    let shipX = 0;
    let shipY = 0, vy = 0, grounded = true;
    let obstacles: Obstacle[] = [];
    let stars: Star[] = [];
    let score = 0, best = bestScore.get('void-runner-3d');
    let distance = 0, speed = 14, spawnT = 1, starT = 1.6;
    let paused = false, ended = false, started = false, stopped = false;
    let elapsed = 0, shake = 0;
    let three: any = null;
    let renderer: any = null, scene: any = null, camera: any = null;
    let shipMesh: any = null;
    let obsMeshes: { mesh: any; ref: Obstacle }[] = [];
    let starMeshes: { mesh: any; ref: Star }[] = [];
    let disposed = false;

    const reset = () => {
      lane = 1; targetX = 0; shipX = 0;
      shipY = 0; vy = 0; grounded = true;
      obstacles = []; stars = [];
      score = 0; distance = 0; speed = 14; spawnT = 1; starT = 1.6;
      paused = false; ended = false; started = false;
      elapsed = 0; shake = 0;
      hooks.onScore(0);
      // clear three objects
      if (scene) {
        for (const o of obsMeshes) scene.remove(o.mesh);
        for (const s of starMeshes) scene.remove(s.mesh);
      }
      obsMeshes = [];
      starMeshes = [];
    };

    const die = () => {
      if (ended) return;
      ended = true;
      shake = 0.5;
      audio.chord([330, 247, 196], 0.2, 'sawtooth', 0.05);
      if (score > best) { best = score; bestScore.submit('void-runner-3d', score); }
      hooks.onScore(score);
      hooks.onEnd(score);
    };

    const move = (dir: -1 | 1) => {
      if (!started || paused || ended) return;
      const next = Math.max(0, Math.min(2, lane + dir));
      if (next !== lane) {
        lane = next;
        targetX = LANES[lane];
        audio.beep(480, 0.05, 'triangle', 0.035);
      }
    };

    const jump = () => {
      if (!started || paused || ended) return;
      if (grounded) {
        vy = 9.5;
        grounded = false;
        audio.beep(620, 0.07, 'sine', 0.04, 880);
      }
    };

    // ---- input ----
    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown' && e.type !== 'keyup') return;
      const down = e.type === 'keydown';
      if (!down) return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (e.key === 'p' || e.key === 'P') { paused = !paused; return; }
      if (e.key === 'ArrowLeft' || e.key === 'a') move(-1);
      if (e.key === 'ArrowRight' || e.key === 'd') move(1);
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w') { jump(); e.preventDefault?.(); }
    };
    let touchX: number | null = null;
    const onDown = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      touchX = e.clientX;
      const rect = canvas.getBoundingClientRect();
      const rel = (e.clientX - rect.left) / (rect.width || rect.width);
      if (rel < 0.33) move(-1);
      else if (rel > 0.67) move(1);
      else jump();
    };
    const onUp = () => { touchX = null; };
    window.addEventListener('keydown', key);
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointerup', onUp);

    // ---- three.js scene (async; skipped headless) ----
    if (gl) {
      import('three').then((T) => {
        if (disposed || stopped) return;
        try {
          three = T;
          renderer = new T.WebGLRenderer({ canvas, context: gl as any, antialias: true });
          renderer.setSize(W, H, false);
          renderer.setPixelRatio(1);
          scene = new T.Scene();
          scene.background = new T.Color(0x05060f);
          scene.fog = new T.Fog(0x05060f, 20, 70);
          camera = new T.PerspectiveCamera(62, W / H, 0.1, 120);
          camera.position.set(0, 3.4, 8);
          camera.lookAt(0, 1, -12);

          // lane strips
          for (let i = 0; i < 3; i++) {
            const g = new T.PlaneGeometry(2.1, 90);
            const m = new T.MeshBasicMaterial({ color: i === 1 ? 0x14b8a6 : 0x1e3a8a });
            const p = new T.Mesh(g, m);
            p.rotation.x = -Math.PI / 2;
            p.position.set(LANES[i], 0, -35);
            scene.add(p);
          }
          // ship
          const hull = new T.Mesh(
            new T.ConeGeometry(0.55, 1.6, 6),
            new T.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x0e7490, metalness: 0.6, roughness: 0.3 })
          );
          hull.rotation.x = -Math.PI / 2;
          shipMesh = hull;
          scene.add(hull);
          const light = new T.DirectionalLight(0xffffff, 1.4);
          light.position.set(4, 8, 6);
          scene.add(light);
          scene.add(new T.AmbientLight(0x8888ff, 0.55));
        } catch { three = null; renderer = null; }
      }).catch(() => { three = null; });
    }

    const spawnObstacle = () => {
      const l = (Math.random() * 3) | 0;
      const o: Obstacle = { lane: l, z: -70, hit: false };
      obstacles.push(o);
      if (three && scene) {
        const mesh = new three.Mesh(
          new three.BoxGeometry(1.8, 2.2, 1.4),
          new three.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0x881337, metalness: 0.4, roughness: 0.5 })
        );
        mesh.position.set(LANES[l], 1.1, -70);
        scene.add(mesh);
        obsMeshes.push({ mesh, ref: o });
      }
    };

    const spawnStar = () => {
      const l = (Math.random() * 3) | 0;
      const s: Star = { lane: l, z: -70, got: false };
      stars.push(s);
      if (three && scene) {
        const mesh = new three.Mesh(
          new three.OctahedronGeometry(0.45),
          new three.MeshStandardMaterial({ color: 0xfde047, emissive: 0xb45309, metalness: 0.8, roughness: 0.2 })
        );
        mesh.position.set(LANES[l], 1.4, -70);
        scene.add(mesh);
        starMeshes.push({ mesh, ref: s });
      }
    };

    const loop = rafLoop((dt) => {
      if (stopped || disposed) return;
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt);
        speed = Math.min(34, 14 + distance * 0.004);
        distance += speed * dt;
        score += Math.floor(speed * dt * 2);

        // ship lateral ease + gravity
        shipX += (targetX - shipX) * Math.min(1, dt * 14);
        if (!grounded) {
          vy -= 26 * dt;
          shipY += vy * dt;
          if (shipY <= 0) { shipY = 0; vy = 0; grounded = true; }
        }

        spawnT -= dt;
        if (spawnT <= 0) {
          spawnObstacle();
          spawnT = Math.max(0.55, 1.3 - distance * 0.0004);
        }
        starT -= dt;
        if (starT <= 0) {
          spawnStar();
          starT = 1.8 + Math.random() * 1.4;
        }

        const cz = 6; // camera z
        for (const o of obstacles) {
          o.z += speed * dt;
          if (!o.hit && o.z > cz - 1.6 && o.z < cz + 1.2) {
            if (Math.abs(LANES[o.lane] - shipX) < 1.15 && shipY < 1.35) {
              o.hit = true;
              die();
            }
          }
        }
        obstacles = obstacles.filter((o) => o.z < 14);

        for (const s of stars) {
          s.z += speed * dt;
          if (!s.got && s.z > cz - 1.4 && s.z < cz + 1.2) {
            if (Math.abs(LANES[s.lane] - shipX) < 1.2 && Math.abs(shipY - 0.4) < 1.6) {
              s.got = true;
              score += 50;
              audio.beep(880, 0.07, 'triangle', 0.05, 1320);
              hooks.onScore(score);
            }
          }
        }
        stars = stars.filter((s) => s.z < 14);

        // sync three meshes
        if (shipMesh) {
          shipMesh.position.set(shipX, shipY + 1, cz);
          shipMesh.rotation.z = (targetX - shipX) * -0.18;
        }
        for (const { mesh, ref } of obsMeshes) {
          mesh.position.z = ref.z;
          if (ref.z > 14 && mesh.parent) scene.remove(mesh);
        }
        obsMeshes = obsMeshes.filter((m) => m.ref.z < 14);
        for (const { mesh, ref } of starMeshes) {
          mesh.position.z = ref.z;
          mesh.rotation.y += dt * 3;
          if (ref.got || ref.z > 14) { if (mesh.parent) scene.remove(mesh); }
        }
        starMeshes = starMeshes.filter((m) => m.ref.z < 14 && !m.ref.got);

        hooks.onScore(score);
      }

      if (renderer && scene && camera) {
        renderer.render(scene, camera);
      } else if (ctx2d) {
        render2D();
      }
    });

    // ---- software projection fallback (headless / no WebGL) ----
    const project = (x: number, y: number, z: number) => {
      const f = 420;
      const camZ = 6;
      const dz = camZ - z;
      if (dz <= 0.2) return null;
      const s = f / dz;
      return { x: W / 2 + x * s, y: H * 0.55 - y * s, s, dz };
    };

    const render2D = () => {
      const c = ctx2d!;
      c.fillStyle = '#05060f';
      c.fillRect(0, 0, W, H);
      // lane strips projected
      for (let i = 0; i < 3; i++) {
        c.fillStyle = i === 1 ? 'rgba(20,184,166,.35)' : 'rgba(30,58,138,.5)';
        for (let z = -70; z < 8; z += 4) {
          const a = project(LANES[i] - 0.9, 0, z);
          const b = project(LANES[i] + 0.9, 0, z);
          const a2 = project(LANES[i] - 0.9, 0, z + 3.6);
          const b2 = project(LANES[i] + 0.9, 0, z + 3.6);
          if (!a || !b || !a2 || !b2) continue;
          c.beginPath();
          c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.lineTo(b2.x, b2.y); c.lineTo(a2.x, a2.y);
          c.closePath();
          c.fill();
        }
      }
      // obstacles
      for (const o of obstacles) {
        const p = project(LANES[o.lane], 1.1, o.z);
        if (!p) continue;
        const w = 1.8 * p.s, h = 2.2 * p.s;
        c.fillStyle = '#f43f5e';
        c.shadowColor = '#f43f5e';
        c.shadowBlur = 12;
        c.fillRect(p.x - w / 2, p.y - h, w, h);
        c.shadowBlur = 0;
      }
      // stars
      for (const s of stars) {
        const p = project(LANES[s.lane], 1.4, s.z);
        if (!p) continue;
        c.fillStyle = '#fde047';
        c.shadowColor = '#facc15';
        c.shadowBlur = 14;
        c.beginPath();
        c.arc(p.x, p.y, Math.max(3, 0.45 * p.s), 0, Math.PI * 2);
        c.fill();
        c.shadowBlur = 0;
      }
      // ship
      const sp = project(shipX, 1 + shipY, 6);
      if (sp) {
        c.fillStyle = '#22d3ee';
        c.shadowColor = '#22d3ee';
        c.shadowBlur = 18;
        c.beginPath();
        c.moveTo(sp.x, sp.y - 26);
        c.lineTo(sp.x - 18, sp.y + 16);
        c.lineTo(sp.x + 18, sp.y + 16);
        c.closePath();
        c.fill();
        c.shadowBlur = 0;
      }
      // HUD
      c.fillStyle = '#e2e8f0';
      c.font = '700 17px system-ui, sans-serif';
      c.textAlign = 'left';
      c.textBaseline = 'alphabetic';
      c.fillText(`SCORE ${score}`, 18, 32);
      c.textAlign = 'center';
      c.fillStyle = '#94a3b8';
      c.font = '700 14px system-ui, sans-serif';
      c.fillText(`${Math.floor(distance)}m`, W / 2, 32);
      c.textAlign = 'right';
      c.fillStyle = '#94a3b8';
      c.font = '600 13px system-ui, sans-serif';
      c.fillText(`BEST ${best}`, W - 18, 32);
      c.textAlign = 'right';
      c.font = '500 11px system-ui, sans-serif';
      c.fillStyle = 'rgba(148,163,184,.55)';
      c.fillText(CREDIT, W - 14, H - 10);

      if (!started) {
        c.fillStyle = 'rgba(4,7,20,.7)';
        c.fillRect(0, 0, W, H);
        c.fillStyle = '#fff';
        c.font = 'bold 30px system-ui, sans-serif';
        c.textAlign = 'center';
        c.fillText('VOID RUNNER 3D', W / 2, H / 2 - 8);
        c.fillStyle = '#94a3b8';
        c.font = '15px system-ui, sans-serif';
        c.fillText('←/→ or tap sides to switch lanes · space to jump · grab stars', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        c.fillStyle = 'rgba(4,7,20,.72)';
        c.fillRect(0, 0, W, H);
        c.fillStyle = '#fff';
        c.font = 'bold 30px system-ui, sans-serif';
        c.textAlign = 'center';
        c.fillText(ended ? `Wrecked — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        c.fillStyle = '#94a3b8';
        c.font = '15px system-ui, sans-serif';
        c.fillText(ended ? `${Math.floor(distance)}m · Space / Restart` : 'Press P to resume', W / 2, H / 2 + 26);
      }
    };

    // when WebGL is active the HUD/overlays are drawn as DOM-less canvas overlay:
    // reuse a 2D layer only if renderer absent — with three, draw HUD via same canvas is
    // impossible (context locked), so overlays render through an injected sibling div.
    let hud: HTMLDivElement | null = null;
    const ensureHud = () => {
      if (hud || typeof document === 'undefined') return hud;
      const parent = canvas.parentElement;
      if (!parent) return null;
      hud = document.createElement('div');
      hud.style.cssText = 'position:absolute;inset:0;pointer-events:none;font-family:system-ui,sans-serif;color:#e2e8f0';
      if (getComputedStyle(parent).position === 'static') parent.style.position = 'relative';
      parent.appendChild(hud);
      return hud;
    };
    const paintHud = () => {
      if (!three) return;
      const el = ensureHud();
      if (!el) return;
      const state = !started
        ? `<div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:rgba(4,7,20,.7);text-align:center">
             <div style="font:bold 30px system-ui">VOID RUNNER 3D</div>
             <div style="color:#94a3b8;font:15px system-ui;margin-top:8px">←/→ switch lanes · space jump · grab stars</div>
           </div>`
        : ended
        ? `<div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:rgba(4,7,20,.72);text-align:center">
             <div style="font:bold 30px system-ui">Wrecked — Score ${score}</div>
             <div style="color:#94a3b8;font:15px system-ui;margin-top:8px">${Math.floor(distance)}m · tap / space to restart</div>
           </div>`
        : paused
        ? `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(4,7,20,.72)">
             <div style="font:bold 30px system-ui">Paused</div>
           </div>`
        : `<div style="position:absolute;left:18px;top:12px;font:700 17px system-ui">SCORE ${score}</div>
           <div style="position:absolute;left:50%;top:12px;transform:translateX(-50%);color:#94a3b8;font:700 14px system-ui">${Math.floor(distance)}m</div>
           <div style="position:absolute;right:18px;top:12px;color:#94a3b8;font:600 13px system-ui">BEST ${best}</div>
           <div style="position:absolute;right:14px;bottom:10px;color:rgba(148,163,184,.55);font:500 11px system-ui">${CREDIT}</div>`;
      el.innerHTML = state;
    };
    // hook HUD paint into the loop
    const origLoopHook = () => { if (three) paintHud(); };

    reset();
    // piggy-back HUD refresh via raf: wrap by polling score changes cheaply
    const hudTimer = setInterval(() => { if (!stopped && three) paintHud(); }, 120);

    return {
      restart: reset,
      stop() {
        stopped = true;
        disposed = true;
        clearInterval(hudTimer);
        loop.stop();
        window.removeEventListener('keydown', key);
        canvas.removeEventListener('pointerdown', onDown);
        canvas.removeEventListener('pointerup', onUp);
        try {
          if (renderer) renderer.dispose?.();
          if (hud && hud.parentElement) hud.parentElement.removeChild(hud);
        } catch { /* ignore */ }
      },
      pause() { paused = !paused; },
      input(action, down) {
        if (!down) return;
        if (!started) { if (action === 'jump') started = true; return; }
        if (ended) { if (action === 'jump') reset(); return; }
        if (action === 'left') move(-1);
        else if (action === 'right') move(1);
        else if (action === 'jump') jump();
      }
    };
  }
};
export default engine;
