S[8] = {
  dur: 14,
  label: 'Why it pays',
  foot: 'Hypothesis: +6 yes per 100 on 1,756 late offers · 25% margin · €60k budget',
  css: `
.s8 article{display:grid;grid-template-columns:44% 1fr;column-gap:4cqw}
.s8 .copy{display:flex;flex-direction:column;justify-content:space-between}
.s8 .copy h1{font-size:4.8cqw}
.s8 .bars{position:relative;height:25cqw}
.s8 .scene{position:absolute;left:0;top:0;width:100%;height:19cqw;perspective:70cqw}
.s8 .rig{position:absolute;inset:0;transform-style:preserve-3d}
.s8 .bar{position:absolute;bottom:0;width:11cqw;height:19cqw;transform-origin:50% 100%;transform-style:preserve-3d;background:#fff;border:.08cqw solid var(--ink-b,var(--encre));border-radius:.5cqw;box-shadow:var(--ombre-carte)}
.s8 .bar.a{left:4cqw;--ink-b:var(--encre);height:19cqw;background:var(--encre)}.s8 .bar.a:before{background:#3F3F46}.s8 .bar.a:after{background:#2C2C31}
.s8 .bar.b{left:20cqw;--ink-b:var(--trait);height:14cqw;background:var(--actif)}
.s8 .bar:before{content:'';position:absolute;left:100%;top:-.08cqw;width:3cqw;height:calc(100% + .16cqw);background:var(--bulle);border:.08cqw solid inherit;border-color:var(--ink-b);transform-origin:0 50%;transform:rotateY(90deg)}
.s8 .bar:after{content:'';position:absolute;left:-.08cqw;bottom:100%;width:calc(100% + .16cqw);height:3cqw;background:var(--toile);border:.08cqw solid var(--ink-b);transform-origin:50% 100%;transform:rotateX(90deg)}
.s8 .lab{position:absolute;top:19.8cqw;width:16cqw;text-align:left}
.s8 .lab.a{left:3.5cqw}.s8 .lab.b{left:20cqw}
.s8 .lab .n{font-size:2.9cqw;font-weight:500;letter-spacing:-.03em;line-height:1}
.s8 .lab .n small{font-size:1.5cqw;color:var(--discret);font-weight:400;letter-spacing:0}
.s8 .lab .t{font-size:1.3cqw;color:var(--discret);margin-top:.5cqw;line-height:1.25}
.s8 .stats{display:flex;flex-direction:column;justify-content:center}
.s8 .stat{display:flex;align-items:baseline;gap:2cqw;padding:2.4cqw 0;border-top:.08cqw solid var(--ligne)}
.s8 .stat:first-child{border-top:0}
.s8 .stat .v{font-size:6.2cqw;font-weight:500;letter-spacing:-.05em;line-height:1;min-width:19cqw;color:var(--encre)}
.s8 .stat .l{font-size:1.9cqw;color:var(--encre-2);letter-spacing:-.01em;line-height:1.25}
.s8 .stat:last-child .v{color:var(--ok-texte)}
`,
  html: `
<div class="copy">
  <div><h1>Faster prices<br>win more jobs.</h1></div>
  <div class="bars" data-manual>
    <div class="scene"><div class="rig">
      <div class="bar a"></div><div class="bar b"></div>
    </div></div>
    <div class="lab a"><div class="n mono"><span class="c">0</span><small> of 100</small></div><div class="t">Price sent within 3 days</div></div>
    <div class="lab b"><div class="n mono"><span class="c">0</span><small> of 100</small></div><div class="t">Price sent after 3 days</div></div>
  </div>
</div>
<div class="stats" data-manual>
  <div class="stat"><div class="v mono"><span class="c">+0</span></div><div class="l">jobs</div></div>
  <div class="stat"><div class="v mono"><span class="c">€0.00M</span></div><div class="l">in sales</div></div>
  <div class="stat"><div class="v mono"><span class="c">0th</span></div><div class="l">job pays for<br>the year</div></div>
</div>`,
  motion(s, stage) {
    const e = window.ease, k = window.clamp
    const q = (sel) => stage.querySelector(sel)
    const a = q('.bar.a'), b = q('.bar.b'), rig = q('.rig')
    const ga = e((s - 0.9) / 2.2), gb = e((s - 1.6) / 2.2)
    a.style.transform = 'scaleY(' + Math.max(0.001, ga) + ')'
    b.style.transform = 'scaleY(' + Math.max(0.001, gb) + ')'
    rig.style.transform = 'rotateX(' + (12 + 2 * Math.sin(s * 0.5)) + 'deg) rotateY(' + (-24 + 5 * Math.sin(s * 0.45)) + 'deg)'
    const labs = stage.querySelectorAll('.lab')
    labs[0].querySelector('.c').textContent = Math.round(42 * ga)
    labs[1].querySelector('.c').textContent = Math.round(31 * gb)
    labs[0].style.opacity = k((s - 0.9) / 0.8)
    labs[1].style.opacity = k((s - 1.6) / 0.8)
    const rows = stage.querySelectorAll('.stat')
    const t0 = [5, 7.2, 9.4]
    rows.forEach((r, i) => {
      const p = e((s - t0[i]) / 1.8), o = k((s - t0[i]) / 0.6)
      r.style.opacity = o
      r.style.transform = 'translateY(' + (1.6 * (1 - o)) + 'cqw)'
      const c = r.querySelector('.c')
      if (i === 0) c.textContent = '+' + Math.round(105 * p)
      if (i === 1) c.textContent = '€' + (1.16 * p).toFixed(2) + 'M'
      if (i === 2) {
        const n = Math.max(1, Math.round(22 * p))
        c.textContent = n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th')
      }
    })
  }
}
