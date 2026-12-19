S[5] = (() => {
  // Route: corners on the street grid, resampled into ~20 segments.
  const corners = [[60,270],[60,200],[150,200],[150,130],[260,130],[260,70],[450,70]];
  const pts = [corners[0]];
  for (let k = 1; k < corners.length; k++) {
    const a = corners[k-1], b = corners[k];
    const n = Math.max(1, Math.round(Math.hypot(b[0]-a[0], b[1]-a[1]) / 29));
    for (let i = 1; i <= n; i++) pts.push([a[0]+(b[0]-a[0])*i/n, a[1]+(b[1]-a[1])*i/n]);
  }
  const N = pts.length - 1;
  const seg = (i, w, c) => `<line class="${c}" x1="${pts[i][0]}" y1="${pts[i][1]}" x2="${pts[i+1][0]}" y2="${pts[i+1][1]}" stroke-width="${w}" stroke-linecap="round" style="opacity:0"/>`;
  let casing = '', ink = '';
  for (let i = 0; i < N; i++) casing += seg(i, 11, 'cs');
  for (let i = 0; i < N; i++) ink += seg(i, 6, 'ik');
  const st = (a) => a.map(v => `<line x1="${v[0]}" y1="${v[1]}" x2="${v[2]}" y2="${v[3]}"/>`).join('');
  const V = [60,150,260,370,450].map(x => [x,-10,x,340]);
  const H = [70,130,200,270].map(y => [-10,y,530,y]);
  const minor = [[105,-10,105,340],[205,-10,205,340],[315,-10,315,340],[410,-10,410,340],[-10,100,530,100],[-10,165,530,165],[-10,235,530,235],[-10,300,530,300]];
  const diag = [[0,320,200,160],[300,300,520,180]];
  const map = `<svg viewBox="0 0 520 330" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect width="520" height="330" fill="#F3F4F6"/>
    <path d="M335 -10 C335 90 200 190 220 340" fill="none" stroke="#D3DCE4" stroke-width="30" stroke-linecap="round"/>
    <g stroke="#E4E5E9" stroke-width="3" fill="none">${st(minor)}${st(diag)}</g>
    <g stroke="#FFFFFF" stroke-width="9" fill="none">${st(V)}${st(H)}</g>
    <g stroke="#E4E5E9" stroke-width="1" fill="none">${st(V)}${st(H)}</g>
    <g stroke="#fff" fill="none">${casing}</g>
    <g stroke="#18181B" fill="none">${ink}</g>
    <g id="s5a" style="opacity:0"><circle cx="${pts[0][0]}" cy="${pts[0][1]}" r="9" fill="#18181B"/><circle cx="${pts[0][0]}" cy="${pts[0][1]}" r="3.2" fill="#fff"/></g>
    <g id="s5b" style="opacity:0"><rect x="${pts[N][0]-9}" y="${pts[N][1]-9}" width="18" height="18" fill="#18181B"/><rect x="${pts[N][0]-3.4}" y="${pts[N][1]-3.4}" width="6.8" height="6.8" fill="#fff"/></g>
    <g id="s5v" style="opacity:0"><circle r="9.5" fill="#fff" stroke="#18181B" stroke-width="2.5"/><circle r="3.4" fill="#18181B"/></g>
    <g id="s5e" style="opacity:0"><path d="M${pts[N][0]-6} 53 L${pts[N][0]} 60 L${pts[N][0]+6} 53 Z" fill="#18181B"/><rect x="${pts[N][0]-40}" y="22" width="80" height="32" rx="16" fill="#18181B"/><text x="${pts[N][0]}" y="43" text-anchor="middle" font-family="Inter,sans-serif" font-size="15" font-weight="600" fill="#fff">18 min</text></g>
  </svg>`;

  return {
    dur: 12,
    label: 'Right tech, right slot',
    foot: 'Sample route across Lyon',
    css: `
.s5 article{display:flex;align-items:center;gap:4cqw}
.s5 .copy{width:35cqw;flex:none}
.s5 .copy h1{font-size:4.6cqw}
.s5 .copy p{margin-top:2cqw}
.s5 .visual{position:relative;flex:1;height:100%;perspective:110cqw}
.s5 .tilt{position:absolute;left:0;right:0;top:50%;height:32cqw;margin-top:-17cqw;transform-style:preserve-3d;will-change:transform}
.s5 .mapcard{position:absolute;inset:0;overflow:hidden;padding:0}
.s5 .tech{position:absolute;right:-1cqw;bottom:1.6cqw;width:19.5cqw;padding:1.3cqw;display:flex;flex-direction:column;gap:1.1cqw;will-change:transform,opacity}
.s5 .tech .badge{align-self:flex-start}
.s5 .tech .row{display:flex;align-items:center;gap:1cqw}
.s5 .av{width:3.6cqw;height:3.6cqw;border-radius:50%;background:var(--actif);color:var(--discret);display:grid;place-items:center;font-size:1.6cqw;font-weight:600;flex:none}
.s5 .tech b{font-size:1.3cqw;font-weight:600;letter-spacing:-.01em;line-height:1.2}
`,
    html: `<div class="copy"><h1>The right technician. The right slot.</h1><p>Sample route across Lyon: 18 minutes without traffic.</p></div>
<div class="visual" data-manual><div class="tilt"><div class="card mapcard">${map}</div></div>
<div class="card tech"><div class="row"><div class="av">T</div><b>Technician available</b></div><span class="badge ok">Assigned</span></div></div>`,
    motion(s, stage) {
      const E = window.ease, C = window.clamp;
      const q = (sel) => stage.querySelector(sel);
      const tilt = q('.tilt'), tech = q('.tech');
      // Map card: fade/slide in, then slow 3D drift.
      const m = E(s / 1.2);
      tilt.style.opacity = m;
      tilt.style.transform = `translateY(${(1 - m) * 2}cqw) rotateY(${-9 + s * 0.35}deg) rotateX(${5 - s * 0.15}deg)`;
      const t = E((s - 0.9) / 1.0);
      tech.style.opacity = t;
      tech.style.transform = `translateY(${(1 - t) * 2}cqw)`;
      // Markers
      q('#s5a').style.opacity = E((s - 1.2) / 0.6);
      q('#s5b').style.opacity = E((s - 1.6) / 0.6);
      // Route progress 0..1 over 1.8s -> 8.6s (linear-ish, soft ends)
      const p = C((s - 1.8) / 6.8);
      const f = p * N;
      const segs = stage.querySelectorAll('.cs'), inks = stage.querySelectorAll('.ik');
      for (let i = 0; i < N; i++) {
        const o = C(f - i);
        segs[i].style.opacity = o; inks[i].style.opacity = o;
      }
      const i = Math.min(N - 1, Math.floor(f)), u = f - i;
      const x = pts[i][0] + (pts[i+1][0] - pts[i][0]) * u;
      const y = pts[i][1] + (pts[i+1][1] - pts[i][1]) * u;
      const v = q('#s5v');
      v.style.transform = `translate(${x}px,${y}px)`;
      v.style.opacity = s < 1.8 ? 0 : E((s - 1.8) / 0.4) * (1 - E((s - 8.5) / 0.5));
      // ETA bubble at the end
      const e = E((s - 9.0) / 0.7);
      const eb = q('#s5e');
      eb.style.opacity = e;
      eb.style.transform = `translateY(${(1 - e) * 8}px)`;
    }
  };
})();
