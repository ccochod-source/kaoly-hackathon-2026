S[7] = {
  dur: 12,
  label: 'Signed on the phone',
  foot: '',
  css: `
.s7 article{display:grid;grid-template-columns:38% 1fr;align-items:center;gap:3cqw}
.s7 .copy{display:flex;flex-direction:column;gap:2cqw}
.s7 .copy p{max-width:28cqw}
.s7 .visual{position:relative;height:100%;display:flex;flex-direction:column;justify-content:center;gap:5cqw}
.s7 .stagewrap{display:grid;place-items:center;perspective:110cqw}
.s7 .quote{position:relative;width:30cqw;padding:2cqw 2.2cqw;transform-style:preserve-3d;will-change:transform;box-shadow:var(--ombre-menu)}
.s7 .qhead{display:flex;align-items:center;justify-content:space-between;padding-bottom:1.2cqw;border-bottom:.08cqw solid var(--ligne);font:500 .95cqw ui-monospace,Menlo,Consolas,monospace;letter-spacing:.06cqw;text-transform:uppercase;color:var(--discret)}
.s7 .qtitle{margin-top:1.6cqw;font-size:1.8cqw;font-weight:500;letter-spacing:-.02em;color:var(--encre)}
.s7 .amount{margin-top:.8cqw;font-size:4.6cqw;font-weight:500;letter-spacing:-.04em;line-height:1;color:var(--encre)}
.s7 .qfoot{margin-top:2cqw;display:flex;align-items:center;gap:1.2cqw;height:3.6cqw}
.s7 .approve{will-change:transform;font:500 1.35cqw Inter,Arial,sans-serif;background:var(--encre);color:#fff;border:0;padding:1.1cqw 2.6cqw;border-radius:.8cqw;cursor:default}
.s7 .done{position:absolute;opacity:0;will-change:transform,opacity;transform-origin:left center}
.s7 .done .badge{height:3cqw;font-size:1.3cqw;padding:0 1.3cqw}
.s7 .done .badge:before{width:.8cqw;height:.8cqw}
.s7 .frise{position:relative;display:flex;justify-content:space-between;padding:0 1cqw}
.s7 .frise .line{position:absolute;left:2cqw;right:2cqw;top:.55cqw;height:.1cqw;background:var(--ligne)}
.s7 .frise .fill{position:absolute;left:2cqw;right:2cqw;top:.55cqw;height:.1cqw;background:var(--encre-3);transform-origin:left center;transform:scaleX(0)}
.s7 .pt{position:relative;display:flex;flex-direction:column;align-items:center;gap:1cqw;width:8cqw}
.s7 .pt i{position:relative;display:block;width:1.2cqw;height:1.2cqw;border-radius:50%;background:var(--trait);box-shadow:0 0 0 .5cqw #fff}
.s7 .pt i:after{content:'';position:absolute;inset:0;border-radius:50%;background:var(--encre);opacity:var(--a,0);transform:scale(calc(.4 + .6*var(--a,0)))}
.s7 .pt.last i:after{background:var(--ok)}
.s7 .pt span{font:500 .95cqw ui-monospace,Menlo,Consolas,monospace;letter-spacing:.06cqw;text-transform:uppercase;color:var(--discret);opacity:.5}
`,
  html: `<div class="copy"><h1>Signed on<br>the phone.</h1><p>From one call to an approved repair. Same morning.</p></div>
<div class="visual" data-manual>
  <div class="stagewrap">
    <div class="card quote">
      <div class="qhead"><span>Quote</span><span>Brevan OS</span></div>
      <div class="qtitle">Replace thermostat</div>
      <div class="amount mono">&euro;<span class="amt">0</span></div>
      <div class="qfoot">
        <button class="approve">Approve</button>
        <div class="done"><span class="badge ok">Approved &middot; saved on file</span></div>
      </div>
    </div>
  </div>
  <div class="frise">
    <div class="line"></div><div class="fill"></div>
    <div class="pt"><i></i><span>Call</span></div>
    <div class="pt"><i></i><span>Job</span></div>
    <div class="pt"><i></i><span>Technician</span></div>
    <div class="pt"><i></i><span>Report</span></div>
    <div class="pt last"><i></i><span>Signed</span></div>
  </div>
</div>`,
  motion(s, stage) {
    const $ = q => stage.querySelector(q), e = window.ease
    const card = $('.quote'), wrap = $('.stagewrap'), frise = $('.frise')
    const k = e(s / 10)
    card.style.transform = `rotateY(${-12 + 9 * k + 1.5 * Math.sin(s * .7)}deg) rotateX(${4 - 2 * k}deg)`
    const cIn = e((s - .3) / .9)
    wrap.style.opacity = cIn
    wrap.style.transform = `translateY(${(1 - cIn) * 2}cqw)`
    // counter 0 -> 450
    $('.amt').textContent = Math.round(450 * e((s - 1) / 2.2))
    // press Approve (scale down then back)
    const press = s < 3.7 ? 0 : s < 3.95 ? (s - 3.7) / .25 : Math.max(0, 1 - (s - 3.95) / .35)
    const btn = $('.approve')
    btn.style.transform = `scale(${1 - .07 * press})`
    const d = e((s - 4.2) / .7)
    btn.style.opacity = 1 - e((s - 4.2) / .5)
    const done = $('.done')
    done.style.opacity = d
    done.style.transform = `scale(${.6 + .4 * d})`
    // frise
    const fIn = e((s - 4.6) / .7)
    frise.style.opacity = fIn
    let lit = 0
    stage.querySelectorAll('.pt').forEach((p, i) => {
      const a = e((s - (5.1 + i * .6)) / .5)
      const dot = p.querySelector('i')
      dot.style.setProperty('--a', a)
      p.querySelector('span').style.opacity = .5 + .5 * a
      lit = Math.max(lit, i * a)
    })
    $('.fill').style.transform = `scaleX(${Math.min(1, lit / 4)})`
  }
}
