S[9] = {
  dur: 9,
  label: 'Brevan OS',
  foot: '',
  css: `
.s9 .copy{position:absolute;left:0;top:0;bottom:0;width:50cqw;display:flex;flex-direction:column;justify-content:center;gap:2.2cqw}
.s9 .copy h1{font-size:4.8cqw}
.s9 .copy p{max-width:34cqw}
.s9 .visual{position:absolute;right:3cqw;top:50%;width:30cqw;margin-top:-17cqw;display:flex;flex-direction:column;align-items:center;gap:2.6cqw}
.s9 .logo{width:21cqw;height:21cqw;display:block;overflow:visible}
.s9 .logo g *{transform-box:fill-box;transform-origin:center;will-change:transform,opacity;opacity:0}
.s9 .gain{font:500 1.15cqw ui-monospace,Menlo,Consolas,monospace;letter-spacing:.04cqw;color:var(--discret);opacity:0;will-change:transform,opacity;text-align:center}
`,
  html: `<div class="copy"><h1>Same 150 people.<br>One call.<br>Zero typing.</h1><p>Let's prove it in Paris and Lyon.</p></div>
<div class="visual" data-manual><svg class="logo" viewBox="0 0 300 300" aria-hidden="true"><g fill="#18181B"><rect width="200" height="100"/><rect x="200" y="100" width="100" height="100"/><circle cx="164.64" cy="235.36" r="50"/></g></svg>
<div class="gain">+€229,695 after costs in year one</div></div>`,
  motion(s, stage) {
    const e = window.ease, c = window.clamp
    const sh = stage.querySelectorAll('.logo g *')
    // [start, dx, dy] : each shape slides in from its own side, one after the other
    const cfg = [[0.9, -40, 0], [1.7, 40, 0], [2.5, 0, 40]]
    sh.forEach((el, i) => {
      const [t0, dx, dy] = cfg[i], a = e(c((s - t0) / 1.1))
      el.style.opacity = a
      el.style.transform = `translate(${(1 - a) * dx}px,${(1 - a) * dy}px) scale(${0.86 + 0.14 * a})`
    })
    const g = stage.querySelector('.gain'), b = e(c((s - 4.2) / 1))
    g.style.opacity = b
    g.style.transform = `translateY(${(1 - b) * 1}cqw)`
  }
}
