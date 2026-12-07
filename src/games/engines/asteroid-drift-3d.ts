import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Asteroid Drift 3D — original GameVerse Studio Three.js space survival.
   Steer a ship through a 3D asteroid field, collect cores, survive waves.
   Software-projected fallback when WebGL is unavailable (headless tests). */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Rock = { x: number; y: number; z: number; r: number; hit: boolean; spin: number };
type Core = { x: number; y: number; z: number; got: boolean };

const engine: EngineModule = {
  start(canvas, hooks) {
    let gl: WebGLRenderingContext | WebGL2RenderingContext | null = null;
    try {
      if (typeof canvas.getContext === 'function') {
        gl = (canvas.getContext('webgl2') as WebGLRenderingContext | null)
          || (canvas.getContext('webgl') as WebGLRenderingContext | null);
      }
    } catch { gl = null; }

    let ctx2d: CanvasRenderingContext2D | null = null;
    if (!gl) ctx2d = setupCanvas(canvas);
    canvas.width = W;
    canvas.height = H;

    let shipX = 0, shipY = 0, tx = 0, ty = 0;
    let rocks: Rock[] = [];
    let cores: Core[] = [];
    let score = 0, best = bestScore.get('asteroid-drift-3d');
    let wave = 1, waveT = 0, spawnT = 0.8, coreT = 2;
    let lives = 3, invuln = 0;
    let paused = false, ended = false, started = false, stopped = false, disposed = false;
    let elapsed = 0;
    let three: any = null, renderer: any = null, scene: any = null, camera: any = null;
    let shipMesh: any = null;
    let rockMeshes: { mesh: any; ref: Rock }[] = [];
    let coreMeshes: { mesh: any; ref: Core }[] = [];

    const CAM_Z = 9;

    const reset = () => {
      shipX = 0; shipY = 0; tx = 0; ty = 0;
      rocks = []; cores = [];
      score = 0; wave = 1; waveT = 0; spawnT = 0.8; coreT = 2;
      lives = 3; invuln = 1.2;
      paused = false; ended = false; started = false;
      elapsed = 0;
      hooks.onScore(0);
      if (scene) {
        for (const r of rockMeshes) scene.remove(r.mesh);
        for (const c of coreMeshes) scene.remove(c.mesh);
      }
      rockMeshes = []; coreMeshes = [];
    };

    const die = () => {
      if (ended) return;
      ended = true;
      audio.chord([330, 247, 196], 0.2, 'sawtooth', 0.05);
      if (score > best) { best = score; bestScore.submit('asteroid-drift-3d', score); }
      hooks.onScore(score);
      hooks.onEnd(score);
    };

    const hit = () => {
      if (invuln > 0 || ended) return;
      lives--;
      invuln = 1.6;
      audio.chord([220, 175, 140], 0.16, 'square', 0.05);
      if (lives <= 0) die();
      else hooks.onScore(score);
    };

    const steer = (dx: number, dy: number) => {
      if (!started || paused || ended) return;
      tx = Math.max(-5.5, Math.min(5.5, tx + dx));
      ty = Math.max(-3, Math.min(3.4, ty + dy));
    };

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (e.key === 'p' || e.key === 'P') { paused = !paused; return; }
      const step = 1.4;
      if (e.key === 'ArrowLeft' || e.key === 'a') steer(-step, 0);
      if (e.key === 'ArrowRight' || e.key === 'd') steer(step, 0);
      if (e.key === 'ArrowUp' || e.key === 'w') steer(0, step * 0.7);
      if (e.key === 'ArrowDown' || e.key === 's') steer(0, -step * 0.7);
      e.preventDefault?.();
    };
    let stickId: number | null = null, sx0 = 0, sy0 = 0;
    const onDown = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      stickId = e.pointerId;
      sx0 = e.clientX; sy0 = e.clientY;
    };
    const onMove = (e: PointerEvent) => {
      if (stickId !== e.pointerId || paused || ended) return;
      const dx = (e.clientX - sx0) / 28;
      const dy = -(e.clientY - sy0) / 28;
      sx0 = e.clientX; sy0 = e.clientY;
      steer(dx, -dy);
    };
    const onUp = (e: PointerEvent) => { if (stickId === e.pointerId) stickId = null; };
    window.addEventListener('keydown', key);
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);

    if (gl) {
      import('three').then((T) => {
        if (disposed || stopped) return;
        try {
          three = T;
          renderer = new T.WebGLRenderer({ canvas, context: gl as any, antialias: true });
          renderer.setSize(W, H, false);
          renderer.setPixelRatio(1);
          scene = new T.Scene();
          scene.background = new T.Color(0x02030a);
          scene.fog = new T.FogExp2(0x02030a, 0.02);
          camera = new T.PerspectiveCamera(60, W / H, 0.1, 140);
          camera.position.set(0, 1.5, CAM_Z);
          camera.lookAt(0, 0.5, -20);

          // starfield points
          const starGeo = new T.BufferGeometry();
          const n = 400;
          const pos = new Float32Array(n * 3);
          for (let i = 0; i < n; i++) {
            pos[i * 3] = (Math.random() - 0.5) * 90;
            pos[i * 3 + 1] = (Math.random() - 0.5) * 50;
            pos[i * 3 + 2] = -Math.random() * 120;
          }
          starGeo.setAttribute('position', new T.BufferAttribute(pos, 3));
          scene.add(new T.Points(starGeo, new T.PointsMaterial({ color: 0x94a3b8, size: 0.18 })));

          const hull = new T.Mesh(
            new T.OctahedronGeometry(0.7, 0),
            new T.MeshStandardMaterial({ color: 0x34d399, emissive: 0x065f46, metalness: 0.7, roughness: 0.25 })
          );
          shipMesh = hull;
          scene.add(hull);
          const light = new T.DirectionalLight(0xffffff, 1.5);
          light.position.set(3, 6, 8);
          scene.add(light);
          scene.add(new T.AmbientLight(0x4466aa, 0.6));
        } catch { three = null; renderer = null; }
      }).catch(() => { three = null; });
    }

    const spawnRock = () => {
      const r: Rock = {
        x: (Math.random() - 0.5) * 12,
        y: (Math.random() - 0.5) * 7,
        z: -80,
        r: 0.7 + Math.random() * 1.3,
        hit: false,
        spin: Math.random() * Math.PI
      };
      rocks.push(r);
      if (three && scene) {
        const mesh = new three.Mesh(
          new three.IcosahedronGeometry(r.r, 0),
          new three.MeshStandardMaterial({ color: 0x94a3b8, flatShading: true, metalness: 0.2, roughness: 0.9 })
        );
        mesh.position.set(r.x, r.y, r.z);
        scene.add(mesh);
        rockMeshes.push({ mesh, ref: r });
      }
    };

    const spawnCore = () => {
      const c: Core = {
        x: (Math.random() - 0.5) * 10,
        y: (Math.random() - 0.5) * 5,
        z: -80,
        got: false
      };
      cores.push(c);
      if (three && scene) {
        const mesh = new three.Mesh(
          new three.TetrahedronGeometry(0.55),
          new three.MeshStandardMaterial({ color: 0xfde047, emissive: 0xb45309, metalness: 0.9, roughness: 0.2 })
        );
        mesh.position.set(c.x, c.y, c.z);
        scene.add(mesh);
        coreMeshes.push({ mesh, ref: c });
      }
    };

    const loop = rafLoop((dt) => {
      if (stopped || disposed) return;
      if (!paused && !ended && started) {
        elapsed += dt;
        invuln = Math.max(0, invuln - dt);
        waveT += dt;
        if (waveT > 18) {
          wave++;
          waveT = 0;
          audio.beep(660, 0.1, 'triangle', 0.05, 990);
        }
        const approach = 22 + wave * 3;

        shipX += (tx - shipX) * Math.min(1, dt * 10);
        shipY += (ty - shipY) * Math.min(1, dt * 10);

        spawnT -= dt;
        if (spawnT <= 0) {
          spawnRock();
          if (wave > 2 && Math.random() < 0.35) spawnRock();
          spawnT = Math.max(0.35, 1.1 - wave * 0.08);
        }
        coreT -= dt;
        if (coreT <= 0) {
          spawnCore();
          coreT = 3 + Math.random() * 2.5;
        }

        for (const r of rocks) {
          r.z += approach * dt;
          r.spin += dt * 1.5;
          if (!r.hit && r.z > CAM_Z - 2 && r.z < CAM_Z + 1) {
            const dx = r.x - shipX, dy = r.y - shipY;
            if (Math.hypot(dx, dy) < r.r + 0.75) {
              r.hit = true;
              hit();
            }
          }
        }
        rocks = rocks.filter((r) => r.z < CAM_Z + 4);

        for (const c of cores) {
          c.z += approach * dt;
          if (!c.got && c.z > CAM_Z - 1.8 && c.z < CAM_Z + 1) {
            const d = Math.hypot(c.x - shipX, c.y - shipY);
            if (d < 1.3) {
              c.got = true;
              score += 80;
              audio.beep(1040, 0.08, 'triangle', 0.05, 1560);
              hooks.onScore(score);
            }
          }
        }
        cores = cores.filter((c) => c.z < CAM_Z + 4 && !c.got);

        score += Math.floor(dt * 4);
        hooks.onScore(score);

        if (shipMesh) {
          shipMesh.position.set(shipX, shipY + 0.6, CAM_Z - 1.4);
          shipMesh.rotation.y += dt * 1.4;
          shipMesh.rotation.z = (tx - shipX) * -0.12;
          shipMesh.visible = invuln <= 0 || Math.floor(elapsed * 12) % 2 === 0;
        }
        for (const { mesh, ref } of rockMeshes) {
          mesh.position.set(ref.x, ref.y, ref.z);
          mesh.rotation.x = ref.spin;
          mesh.rotation.y = ref.spin * 0.7;
          if (ref.z > CAM_Z + 4 && mesh.parent) scene.remove(mesh);
        }
        rockMeshes = rockMeshes.filter((m) => m.ref.z < CAM_Z + 4);
        for (const { mesh, ref } of coreMeshes) {
          mesh.position.set(ref.x, ref.y, ref.z);
          mesh.rotation.y += dt * 3;
          if (ref.got || ref.z > CAM_Z + 4) { if (mesh.parent) scene.remove(mesh); }
        }
        coreMeshes = coreMeshes.filter((m) => m.ref.z < CAM_Z + 4 && !m.ref.got);
      }

      if (renderer && scene && camera) renderer.render(scene, camera);
      else if (ctx2d) render2D();
    });

    const project = (x: number, y: number, z: number) => {
      const f = 430;
      const dz = CAM_Z - z;
      if (dz <= 0.3) return null;
      const s = f / dz;
      return { x: W / 2 + x * s, y: H / 2 - y * s + 30, s };
    };

    const render2D = () => {
      const c = ctx2d!;
      c.fillStyle = '#02030a';
      c.fillRect(0, 0, W, H);
      c.fillStyle = 'rgba(148,163,184,.7)';
      for (let i = 0; i < 60; i++) {
        const px = (i * 137 + ((elapsed * 30) % W)) % W;
        const py = (i * 89) % H;
        c.fillRect(px, py, 1.5, 1.5);
      }
      for (const r of rocks) {
        const p = project(r.x, r.y, r.z);
        if (!p) continue;
        const rad = r.r * p.s;
        c.fillStyle = '#94a3b8';
        c.shadowColor = '#64748b';
        c.shadowBlur = 8;
        c.beginPath();
        c.arc(p.x, p.y, Math.max(2, rad), 0, Math.PI * 2);
        c.fill();
        c.shadowBlur = 0;
      }
      for (const cd of cores) {
        const p = project(cd.x, cd.y, cd.z);
        if (!p) continue;
        c.fillStyle = '#fde047';
        c.shadowColor = '#facc15';
        c.shadowBlur = 14;
        c.beginPath();
        c.moveTo(p.x, p.y - 8);
        c.lineTo(p.x + 7, p.y);
        c.lineTo(p.x, p.y + 8);
        c.lineTo(p.x - 7, p.y);
        c.closePath();
        c.fill();
        c.shadowBlur = 0;
      }
      const sp = project(shipX, shipY, CAM_Z - 1.4);
      if (sp && (invuln <= 0 || Math.floor(elapsed * 12) % 2 === 0)) {
        c.fillStyle = '#34d399';
        c.shadowColor = '#34d399';
        c.shadowBlur = 16;
        c.beginPath();
        c.moveTo(sp.x, sp.y - 16);
        c.lineTo(sp.x + 14, sp.y + 12);
        c.lineTo(sp.x, sp.y + 6);
        c.lineTo(sp.x - 14, sp.y + 12);
        c.closePath();
        c.fill();
        c.shadowBlur = 0;
      }
      c.fillStyle = '#e2e8f0';
      c.font = '700 17px system-ui, sans-serif';
      c.textAlign = 'left';
      c.textBaseline = 'alphabetic';
      c.fillText(`SCORE ${score}`, 18, 32);
      c.textAlign = 'center';
      c.fillStyle = '#94a3b8';
      c.font = '700 14px system-ui, sans-serif';
      c.fillText(`WAVE ${wave}`, W / 2, 32);
      c.textAlign = 'right';
      c.fillStyle = lives <= 1 ? '#f43f5e' : '#94a3b8';
      c.font = '700 16px system-ui, sans-serif';
      c.fillText('♥'.repeat(Math.max(0, lives)), W - 18, 32);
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
        c.fillText('ASTEROID DRIFT 3D', W / 2, H / 2 - 8);
        c.fillStyle = '#94a3b8';
        c.font = '15px system-ui, sans-serif';
        c.fillText('Steer with arrows / drag · collect gold cores · avoid rocks', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        c.fillStyle = 'rgba(4,7,20,.72)';
        c.fillRect(0, 0, W, H);
        c.fillStyle = '#fff';
        c.font = 'bold 30px system-ui, sans-serif';
        c.textAlign = 'center';
        c.fillText(ended ? `Lost in Space — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        c.fillStyle = '#94a3b8';
        c.font = '15px system-ui, sans-serif';
        c.fillText(ended ? `Wave ${wave} · Space / Restart` : 'Press P to resume', W / 2, H / 2 + 26);
      }
    };

    let hud: HTMLDivElement | null = null;
    const paintHud = () => {
      if (!three || typeof document === 'undefined') return;
      if (!hud) {
        const parent = canvas.parentElement;
        if (!parent) return;
        if (getComputedStyle(parent).position === 'static') parent.style.position = 'relative';
        hud = document.createElement('div');
        hud.style.cssText = 'position:absolute;inset:0;pointer-events:none;font-family:system-ui,sans-serif;color:#e2e8f0';
        parent.appendChild(hud);
      }
      hud.innerHTML = !started
        ? `<div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:rgba(4,7,20,.7);text-align:center"><div style="font:bold 30px system-ui">ASTEROID DRIFT 3D</div><div style="color:#94a3b8;font:15px system-ui;margin-top:8px">Steer with arrows / drag · collect gold cores</div></div>`
        : ended
        ? `<div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:rgba(4,7,20,.72);text-align:center"><div style="font:bold 30px system-ui">Lost in Space — Score ${score}</div><div style="color:#94a3b8;font:15px system-ui;margin-top:8px">Wave ${wave} · tap to restart</div></div>`
        : paused
        ? `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(4,7,20,.72)"><div style="font:bold 30px system-ui">Paused</div></div>`
        : `<div style="position:absolute;left:18px;top:12px;font:700 17px system-ui">SCORE ${score}</div>
           <div style="position:absolute;left:50%;top:12px;transform:translateX(-50%);color:#94a3b8;font:700 14px system-ui">WAVE ${wave}</div>
           <div style="position:absolute;right:18px;top:12px;color:${lives <= 1 ? '#f43f5e' : '#94a3b8'};font:700 16px system-ui">${'♥'.repeat(Math.max(0, lives))}</div>
           <div style="position:absolute;right:14px;bottom:10px;color:rgba(148,163,184,.55);font:500 11px system-ui">${CREDIT}</div>`;
    };

    reset();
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
        canvas.removeEventListener('pointermove', onMove);
        canvas.removeEventListener('pointerup', onUp);
        canvas.removeEventListener('pointercancel', onUp);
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
        if (action === 'left') steer(-1.4, 0);
        else if (action === 'right') steer(1.4, 0);
        else if (action === 'jump') steer(0, 1);
      }
    };
  }
};
export default engine;
