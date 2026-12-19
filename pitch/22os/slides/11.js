S[11] = {
  dur: 16,
  label: 'The return',
  foot: '105 extra jobs × €11,036 average × 25% margin − €60,000 budget. Hypothesis to test in a pilot.',
  css: `
.s11 article{display:grid;grid-template-columns:36% 1fr;grid-template-rows:1fr auto;column-gap:4cqw}
.s11 .copy{display:flex;flex-direction:column;justify-content:flex-start;gap:1.6cqw}
.s11 .copy h1{font-size:4.8cqw}
.s11 .copy p{font-size:1.9cqw;color:var(--encre-2);line-height:1.3;margin:0}
.s11 .visual{position:relative;display:grid;grid-template-columns:36cqw 1fr;column-gap:2cqw;align-items:end}
.s11 .bars{position:relative;height:21.5cqw}
.s11 .scene{position:absolute;left:0;top:0;width:100%;height:15cqw;perspective:70cqw}
.s11 .rig{position:absolute;inset:0;transform-style:preserve-3d}
.s11 .bar{position:absolute;bottom:0;width:8cqw;transform-origin:50% 100%;transform-style:preserve-3d;background:#fff;border:.08cqw solid var(--ink-b,var(--encre));border-radius:.5cqw;box-shadow:var(--ombre-carte)}
.s11 .bar.a{left:2cqw;--ink-b:var(--encre);height:15cqw;background:var(--encre)}.s11 .bar.a:before{background:#3F3F46}.s11 .bar.a:after{background:#2C2C31}
.s11 .bar.b{left:13.5cqw;--ink-b:var(--trait);height:3.1cqw;background:var(--actif)}
.s11 .bar.c{left:25cqw;--ink-b:var(--ok);height:11.9cqw;background:#fff}
.s11 .bar:before{content:'';position:absolute;left:100%;top:-.08cqw;width:2.6cqw;height:calc(100% + .16cqw);background:var(--bulle);border:.08cqw solid inherit;border-color:var(--ink-b);transform-origin:0 50%;transform:rotateY(90deg)}
.s11 .bar:after{content:'';position:absolute;left:-.08cqw;bottom:100%;width:calc(100% + .16cqw);height:2.6cqw;background:var(--toile);border:.08cqw solid var(--ink-b);transform-origin:50% 100%;transform:rotateX(90deg)}
.s11 .lab{position:absolute;top:15.8cqw;width:11cqw}
.s11 .lab.a{left:1.6cqw}.s11 .lab.b{left:13.1cqw}.s11 .lab.c{left:24.6cqw}
.s11 .lab .n{font-size:2.3cqw;font-weight:500;letter-spacing:-.04em;line-height:1;white-space:nowrap}
.s11 .lab.c .n{color:var(--ok-texte)}
.s11 .lab .t{font-size:1.2cqw;color:var(--discret);margin-top:.5cqw;line-height:1.25}
.s11 .roi{align-self:center}
.s11 .roi .v{font-size:7.2cqw;font-weight:500;letter-spacing:-.06em;line-height:1;color:var(--encre)}
.s11 .roi .l{font-size:1.9cqw;color:var(--encre-2);margin-top:.8cqw}
.s11 .be{grid-column:1 / -1;padding-top:5.4cqw;border-top:.08cqw solid var(--ligne);margin-top:1.5cqw}
.s11 .track{position:relative;height:1.2cqw;display:flex;justify-content:space-between;align-items:center;width:100%}
.s11 .dot{width:.7cqw;height:.7cqw;border-radius:50%;background:var(--trait);flex:none}
.s11 .mark{position:absolute;top:-5cqw;left:calc(.35cqw + 21 * (100% - .7cqw) / 104);width:0;height:6.2cqw}
.s11 .mark i{position:absolute;left:-.08cqw;top:0;width:.16cqw;height:100%;background:var(--ok);display:block}
.s11 .mark .tx{position:absolute;left:1.2cqw;top:0;white-space:nowrap}
.s11 .tx b{display:block;font-size:2cqw;font-weight:500;letter-spacing:-.02em;color:var(--encre)}
.s11 .tx span{display:block;font-size:1.4cqw;color:var(--discret);margin-top:.3cqw}
`,
  html: `
<div class="copy"><h1>€1 in,<br>€4.83 back.</h1><p>Year one, with the same team.</p></div>
<div class="visual" data-manual>
  <div class="bars">
    <div class="scene"><div class="rig">
      <div class="bar a"></div><div class="bar b"></div><div class="bar c"></div>
    </div></div>
    <div class="lab a"><div class="n mono"><span class="c">€0</span></div><div class="t">Extra margin</div></div>
    <div class="lab b"><div class="n mono"><span class="c">−€0</span></div><div class="t">Year-one budget</div></div>
    <div class="lab c"><div class="n mono"><span class="c">€0</span></div><div class="t">Kept after costs</div></div>
  </div>
  <div class="roi"><div class="v mono"><span class="c">0%</span></div><div class="l">year-one ROI</div></div>
</div>
<div class="be" data-manual>
  <div class="track">${'<i class="dot"></i>'.repeat(105)}
    <div class="mark"><i></i><div class="tx"><b>Break-even: job 22 of 105</b><span>5 jobs cover the subscription alone</span></div></div>
  </div>
</div>`,
  motion(s, stage) {
    const e = window.ease, k = window.clamp
    const q = (sel) => stage.querySelector(sel)
    const fmt = (n) => Math.round(n).toLocaleString('en-US')
    const t0 = [1.0, 2.6, 4.2], bars = ['a', 'b', 'c'], vals = [289695, 60000, 229695]
    const g = t0.map((t) => e((s - t) / 1.8))
    bars.forEach((id, i) => {
      q('.bar.' + id).style.transform = 'scaleY(' + Math.max(0.001, g[i]) + ')'
      const lab = q('.lab.' + id)
      lab.style.opacity = k((s - t0[i]) / 0.8)
      lab.querySelector('.c').textContent = (i === 1 ? '−€' : '€') + fmt(vals[i] * g[i])
    })
    q('.rig').style.transform = 'rotateX(' + (12 + 2 * Math.sin(s * 0.5)) + 'deg) rotateY(' + (-24 + 5 * Math.sin(s * 0.45)) + 'deg)'
    const r = q('.roi'), p = e((s - 7) / 2.6), o = k((s - 7) / 0.7)
    r.style.opacity = o
    r.style.transform = 'translateY(' + (1.6 * (1 - o)) + 'cqw)'
    r.querySelector('.c').textContent = Math.round(383 * p) + '%'
    const be = q('.be'), ob = k((s - 9.6) / 0.8)
    be.style.opacity = ob
    be.style.transform = 'translateY(' + (1.6 * (1 - ob)) + 'cqw)'
    const sw = e((s - 10.2) / 2.2)
    q('.track').querySelectorAll('.dot').forEach((d, i) => {
      d.style.opacity = i < 22 ? 0.25 + 0.75 * k(sw * 22 - i) : 0.45
    })
    const m = q('.mark'), om = k((s - 11) / 0.8)
    m.style.opacity = om
    m.style.transform = 'translateX(' + (-6 * (1 - e((s - 11) / 1.6))) + 'cqw)'
  }
}
