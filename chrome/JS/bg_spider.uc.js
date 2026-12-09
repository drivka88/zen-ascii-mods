(function() {
  function init() {
    const wrapper = document.getElementById("zen-tabbox-wrapper") || document.getElementById("tabbrowser-tabbox");
    if (!wrapper || document.getElementById("zen-bg-spider-canvas")) return;

    const canvas = document.createElement("canvas");
    canvas.id = "zen-bg-spider-canvas";
    Object.assign(canvas.style, {
      position: "absolute",
      inset: "0",
      width: "100%",
      height: "100%",
      backgroundColor: "#000000",
      zIndex: "1",
      pointerEvents: "none"
    });

    if (getComputedStyle(wrapper).position === "static") {
      wrapper.style.position = "relative";
    }
    wrapper.insertBefore(canvas, wrapper.firstChild);

    const ctx = canvas.getContext("2d");
    const cw = 9;
    const ch = 13;
    const aspect = ch / cw;
    const ramp = " .,:;i17jodpS8Z$#@";

    let W = 0;
    let H = 0;
    let cols = 0;
    let rows = 0;

    function resize() {
      const rect = wrapper.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = rect.width;
      H = rect.height;
      canvas.width = Math.floor(W * dpr);
      canvas.height = Math.floor(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = '13px "Courier New", monospace';
      ctx.textBaseline = "top";
      cols = Math.ceil(W / cw);
      rows = Math.ceil(H / ch);
    }

    resize();
    window.addEventListener("resize", resize);

    const legDefs = [
      { hip: [ 2.2, -1.9, 2.2], foot: [ 14.5,  -7.8], aMin: -0.74, aMax: -0.34, rMin: 11.5, rMax: 17.5, phaseOff: 0.75 },
      { hip: [ 1.0, -2.4, 2.2], foot: [  6.2, -15.0], aMin: -1.42, aMax: -0.96, rMin: 12.0, rMax: 17.5, phaseOff: 0.50 },
      { hip: [-0.3, -2.4, 2.2], foot: [ -4.8, -14.8], aMin: -2.06, aMax: -1.62, rMin: 12.0, rMax: 17.5, phaseOff: 0.25 },
      { hip: [-1.5, -1.9, 2.2], foot: [-14.2,  -9.6], aMin: -2.74, aMax: -2.28, rMin: 12.0, rMax: 18.0, phaseOff: 0.00 },
      { hip: [ 2.2,  1.9, 2.2], foot: [ 14.5,   7.8], aMin:  0.34, aMax:  0.74, rMin: 11.5, rMax: 17.5, phaseOff: 0.25 },
      { hip: [ 1.0,  2.4, 2.2], foot: [  6.2,  15.0], aMin:  0.96, aMax:  1.42, rMin: 12.0, rMax: 17.5, phaseOff: 0.00 },
      { hip: [-0.3,  2.4, 2.2], foot: [ -4.8,  14.8], aMin:  1.62, aMax:  2.06, rMin: 12.0, rMax: 17.5, phaseOff: 0.75 },
      { hip: [-1.5,  1.9, 2.2], foot: [-14.2,   9.6], aMin:  2.28, aMax:  2.74, rMin: 12.0, rMax: 18.0, phaseOff: 0.50 }
    ];

    const spider = {
      x: (cols || 100) * 0.5,
      y: (rows || 50) * 0.5 * aspect,
      angle: Math.PI / 5,
      gaitClock: 0,
      curl: 0,
      curlHold: 0
    };

    const mouse = { x: spider.x, y: spider.y };
    let waypoint = null;
    let hunt = false;
    const tracks = [];

    function toWorld(fx, fy, fz = 0) {
      const c = Math.cos(spider.angle);
      const s = Math.sin(spider.angle);
      return { x: spider.x + fx * c - fy * s, y: spider.y + fx * s + fy * c, z: fz };
    }

    function toLocal(wx, wy) {
      const dx = wx - spider.x;
      const dy = wy - spider.y;
      const c = Math.cos(spider.angle);
      const s = Math.sin(spider.angle);
      return { fx: dx * c + dy * s, fy: -dx * s + dy * c };
    }

    function clampFoot(leg, wx, wy) {
      const loc = toLocal(wx, wy);
      const ca = Math.max(leg.aMin, Math.min(leg.aMax, Math.atan2(loc.fy, loc.fx)));
      const cr = Math.max(leg.rMin, Math.min(leg.rMax, Math.hypot(loc.fx, loc.fy)));
      return toWorld(Math.cos(ca) * cr, Math.sin(ca) * cr, 0);
    }

    const legs = legDefs.map((d) => {
      const w = toWorld(d.foot[0], d.foot[1], 0);
      return { ...d, wx: w.x, wy: w.y, wz: 0, sx: w.x, sy: w.y, tx: w.x, ty: w.y, t: 1 };
    });

    function recenter() {
      spider.x = cols * 0.5;
      spider.y = rows * 0.5 * aspect;
      mouse.x = spider.x;
      mouse.y = spider.y;
      waypoint = null;
      hunt = false;
      for (const l of legs) {
        const w = toWorld(l.foot[0], l.foot[1], 0);
        l.wx = l.sx = l.tx = w.x;
        l.wy = l.sy = l.ty = w.y;
        l.wz = 0;
        l.t = 1;
      }
    }

    function clientToWorld(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (clientX - rect.left) / cw,
        y: ((clientY - rect.top) / ch) * aspect,
        inside: clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom
      };
    }

    window.addEventListener("pointermove", (e) => {
      const p = clientToWorld(e.clientX, e.clientY);
      const moved = Math.hypot(p.x - mouse.x, p.y - mouse.y);
      mouse.x = p.x;
      mouse.y = p.y;
      if (moved > 2.4) {
        waypoint = null;
        hunt = false;
      }
    }, { passive: true });

    window.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || canvas.style.display === "none") return;
      const p = clientToWorld(e.clientX, e.clientY);
      if (!p.inside) return;
      if (Math.hypot(p.x - spider.x, p.y - spider.y) < 12) {
        spider.curlHold = 50;
        waypoint = null;
        hunt = false;
      }
    });

    window.addEventListener("dblclick", (e) => {
      if (e.button !== 0 || canvas.style.display === "none") return;
      const p = clientToWorld(e.clientX, e.clientY);
      if (!p.inside) return;
      if (Math.hypot(p.x - spider.x, p.y - spider.y) >= 12) {
        waypoint = { x: p.x, y: p.y };
        hunt = true;
        spider.curlHold = 0;
      }
    });

    function project(p) {
      const camX = spider.x;
      const camY = spider.y;
      const tilt = 0.78;
      const persp = 1 + p.z * 0.018;
      return {
        c: camX + (p.x - camX) * persp,
        r: (camY + (p.y - camY) * tilt * persp - p.z * 0.62) / aspect,
        z: p.z + (p.y - camY) * 0.04
      };
    }

    function putCell(zbuf, chbuf, colbuf, c, r, z, chChar, color) {
      if (c < 0 || c >= cols || r < 0 || r >= rows) return;
      const i = r * cols + c;
      if (z > zbuf[i]) {
        zbuf[i] = z;
        chbuf[i] = chChar;
        colbuf[i] = color;
      }
    }
    function drawEllipsoid(zbuf, chbuf, colbuf, center, rx, ry, rz, rimBoost) {
      const cos = Math.cos(spider.angle);
      const sin = Math.sin(spider.angle);
      const stepsU = 28;
      const stepsV = 18;

      for (let iu = 0; iu <= stepsU; iu++) {
        const theta = (iu / stepsU) * Math.PI * 2;
        const ct = Math.cos(theta);
        const st = Math.sin(theta);

        for (let iv = 0; iv <= stepsV; iv++) {
          const phi = (iv / stepsV) * Math.PI * 2;
          const lx = ct * Math.cos(phi) * rx;
          const ly = ct * Math.sin(phi) * ry;
          const lz = st * rz;
          if (lz < -rz * 0.25) continue;

          const wx = center.x + lx * cos - ly * sin;
          const wy = center.y + lx * sin + ly * cos;
          const wz = center.z + lz;

          const nx = (lx / (rx * rx)) * cos - (ly / (ry * ry)) * sin;
          const ny = (lx / (rx * rx)) * sin + (ly / (ry * ry)) * cos;
          const nz = lz / (rz * rz);
          const nlen = Math.hypot(nx, ny, nz) || 1;

          const light = Math.max(0, (-0.38 * nx - 0.32 * ny + 0.87 * nz) / nlen);
          const pr = project({ x: wx, y: wy, z: wz });
          const c = Math.round(pr.c);
          const r = Math.round(pr.r);

          const idx = Math.min(ramp.length - 1, Math.max(2, Math.floor((0.2 + light * 0.8) * ramp.length)));
          const color = rimBoost && ct < 0.45 ? "#dcecdc" : light > 0.55 ? "#b4b4b4" : "#6a6a6a";
          putCell(zbuf, chbuf, colbuf, c, r, pr.z, ramp[idx], color);
        }
      }
    }

    function drawTube(zbuf, chbuf, colbuf, a, b, radA, radB) {
      const steps = Math.max(4, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) * 2.2));
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const px = a.x + (b.x - a.x) * u;
        const py = a.y + (b.y - a.y) * u;
        const pz = a.z + (b.z - a.z) * u;
        const rad = radA + (radB - radA) * u;
        const joint = u < 0.14 || u > 0.86;

        for (let k = 0; k < 6; k++) {
          const ang = (k / 6) * Math.PI * 2;
          const pr = project({
            x: px + Math.cos(ang) * rad * 0.65,
            y: py + Math.sin(ang) * rad * 0.65,
            z: pz + Math.sin(ang) * rad
          });
          const topness = 0.5 + 0.5 * Math.sin(ang);
          const idx = Math.min(ramp.length - 1, Math.max(2, Math.floor((0.25 + topness * 0.68) * ramp.length)));
          const color = joint ? "#f0f0f0" : topness > 0.55 ? "#a4a4a4" : "#5e5e5e";
          putCell(zbuf, chbuf, colbuf, Math.round(pr.c), Math.round(pr.r), pr.z, ramp[idx], color);
        }
      }
    }

    function drawTrack(zbuf, chbuf, colbuf, tr) {
      const dir = tr.angle;
      const fx = Math.cos(dir);
      const fy = Math.sin(dir);
      const sx = -fy;
      const sy = fx;

      const marks = [
        { dx: 0, dy: 0, ch: "o" },
        { dx: -fx * 1.15, dy: -fy * 1.15, ch: ":" },
        { dx: fx * 1.05 + sx * 0.75, dy: fy * 1.05 + sy * 0.75, ch: "'" },
        { dx: fx * 1.05 - sx * 0.75, dy: fy * 1.05 - sy * 0.75, ch: "`" }
      ];

      const color = tr.life > 0.7 ? "#666666" : tr.life > 0.4 ? "#444444" : "#242424";
      for (const m of marks) {
        const c = Math.round(tr.x + m.dx);
        const r = Math.round((tr.y + m.dy) / aspect);
        putCell(zbuf, chbuf, colbuf, c, r, -10, m.ch, color);
      }
    }

    function stepPhysics() {
      if (spider.curlHold > 0) {
        spider.curlHold--;
        spider.curl = Math.min(1, spider.curl + 0.22);
      } else {
        spider.curl = Math.max(0, spider.curl - 0.12);
      }

      const targetPos = waypoint || mouse;
      const dx = targetPos.x - spider.x;
      const dy = targetPos.y - spider.y;
      const dist = Math.hypot(dx, dy);

      if (waypoint && dist <= 2.6) {
        waypoint = null;
        hunt = false;
      }

      const frozen = spider.curl > 0.15;
      let diff = 0;
      if (!frozen && dist > 2.2) {
        diff = Math.atan2(dy, dx) - spider.angle;
        while (diff < -Math.PI) diff += Math.PI * 2;
        while (diff > Math.PI) diff -= Math.PI * 2;
      }

      const maxTurn = hunt ? 0.14 : 0.032;
      const omega = !frozen && dist > 2.2 ? Math.max(-maxTurn, Math.min(maxTurn, diff * (hunt ? 0.24 : 0.12))) : 0;
      spider.angle += omega;

      let vx = 0;
      let vy = 0;
      if (!frozen && dist > 2.6 && Math.abs(diff) < (hunt ? 1.45 : 1.1)) {
        const maxSpeed = hunt ? 1.35 : 0.32;
        const speed = Math.min(maxSpeed, (dist - 2.2) * (hunt ? 0.095 : 0.024)) * Math.max(0, Math.cos(diff));
        vx = Math.cos(spider.angle) * speed;
        vy = Math.sin(spider.angle) * speed;
        spider.x += vx;
        spider.y += vy;
      }

      spider.gaitClock = (spider.gaitClock + (Math.hypot(vx, vy) + Math.abs(omega) * 7.5) * (hunt ? 0.075 : 0.055)) % 1;

      for (const l of legs) {
        const rest = toWorld(l.foot[0], l.foot[1], 0);
        const inSwing = (spider.gaitClock + l.phaseOff) % 1 < (hunt ? 0.38 : 0.30);

        if (frozen) {
          l.t = 1;
          l.wz = 0;
        } else if (l.t < 1) {
          l.t = Math.min(1, l.t + (hunt ? 0.48 : 0.22));
          const s = l.t * l.t * (3 - 2 * l.t);
          l.wx = l.sx + (l.tx - l.sx) * s;
          l.wy = l.sy + (l.ty - l.sy) * s;
          l.wz = Math.sin(l.t * Math.PI) * (hunt ? 2.5 : 3.4);
          if (l.t === 1) {
            const p = project({ x: l.wx, y: l.wy, z: 0 });
            tracks.push({ x: p.c, y: p.r * aspect, angle: spider.angle, life: 1 });
            if (tracks.length > 600) tracks.shift();
          }
        } else {
          const loc = toLocal(l.wx, l.wy);
          const ang = Math.atan2(loc.fy, loc.fx);
          const stretch = Math.hypot(l.wx - rest.x, l.wy - rest.y);
          if ((inSwing && stretch > (hunt ? 1.2 : 1.7)) || stretch > (hunt ? 3.8 : 4.6) || ang < l.aMin || ang > l.aMax) {
            const rx = rest.x - spider.x;
            const ry = rest.y - spider.y;
            const lead = hunt ? 6.4 : 5.2;
            const target = clampFoot(l, rest.x + (vx - ry * omega) * lead, rest.y + (vy + rx * omega) * lead);
            l.t = 0;
            l.sx = l.wx;
            l.sy = l.wy;
            l.tx = target.x;
            l.ty = target.y;
          }
          l.wz = 0;
        }

        const clamped = clampFoot(l, l.wx, l.wy);
        l.wx = clamped.x;
        l.wy = clamped.y;
      }

      for (let i = tracks.length - 1; i >= 0; i--) {
        tracks[i].life -= 0.0045;
        if (tracks[i].life <= 0) tracks.splice(i, 1);
      }
    }

    let lastStep = 0;
    let centered = false;

    function render(now) {
      const activeTab = document.querySelector(".tabbrowser-tab[selected='true']");
      const isEmpty = !activeTab || activeTab.hasAttribute("zen-empty-tab");

      if (isEmpty) {
        canvas.style.display = "block";
        if (W !== wrapper.clientWidth || H !== wrapper.clientHeight) {
          resize();
          if (!centered && cols > 0 && rows > 0) {
            recenter();
            centered = true;
          }
        }

        if (now - lastStep >= 33) {
          stepPhysics();
          lastStep = now;
        }

        const size = cols * rows;
        const zbuf = new Float32Array(size).fill(-1e9);
        const chbuf = new Array(size).fill(" ");
        const colbuf = new Array(size).fill("#000");

        for (const tr of tracks) {
          drawTrack(zbuf, chbuf, colbuf, tr);
        }

        const drop = spider.curl * 1.15;
        drawEllipsoid(zbuf, chbuf, colbuf, toWorld(-5.0, 0, 3.3 - drop), 4.8, 3.9, 3.2, false);
        drawEllipsoid(zbuf, chbuf, colbuf, toWorld(1.5, 0, 2.7 - drop), 3.4, 2.9, 2.3, true);
        drawEllipsoid(zbuf, chbuf, colbuf, toWorld(4.8, 0, 2.1 - drop), 1.6, 1.5, 1.3, false);

        for (const l of legs) {
          const hip = toWorld(l.hip[0], l.hip[1], l.hip[2] - drop);
          const pull = 1 - spider.curl * 0.56;
          const foot = {
            x: hip.x + (l.wx - hip.x) * pull,
            y: hip.y + (l.wy - hip.y) * pull,
            z: l.wz * (1 - spider.curl) + spider.curl * 0.4
          };
          const knee = {
            x: hip.x * 0.56 + foot.x * 0.44,
            y: hip.y * 0.56 + foot.y * 0.44,
            z: 6.2 + l.wz * 0.5 + spider.curl * 2.2
          };
          const meta = {
            x: knee.x * 0.48 + foot.x * 0.52,
            y: knee.y * 0.48 + foot.y * 0.52,
            z: 3.1 + l.wz * 0.35 + spider.curl * 1.1
          };

          drawTube(zbuf, chbuf, colbuf, hip, knee, 1.15, 0.96);
          drawTube(zbuf, chbuf, colbuf, knee, meta, 0.96, 0.78);
          drawTube(zbuf, chbuf, colbuf, meta, foot, 0.76, 0.42);
        }

        ctx.fillStyle = "#000";
        ctx.fillRect(0, 0, W, H);

        for (let r = 0; r < rows; r++) {
          const base = r * cols;
          for (let c = 0; c < cols; c++) {
            const chCell = chbuf[base + c];
            if (chCell === " ") continue;
            ctx.fillStyle = colbuf[base + c];
            ctx.fillText(chCell, c * cw, r * ch);
          }
        }
      } else {
        canvas.style.display = "none";
      }

      requestAnimationFrame(render);
    }

    requestAnimationFrame(render);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
