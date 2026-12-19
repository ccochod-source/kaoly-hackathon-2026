S[3] = {
  dur: 12,
  label: 'The job writes itself',
  foot: '',
  css: `
.s3 article{display:grid;grid-template-columns:38% 1fr;align-items:center;gap:3cqw}
.s3 .copy{display:flex;flex-direction:column;gap:2cqw}
.s3 .copy p{max-width:28cqw}
.s3 .visual{position:relative;height:100%;display:grid;place-items:center;perspective:110cqw}
.s3 .ticket{width:36cqw;padding:2cqw 2.2cqw;transform-style:preserve-3d;will-change:transform;box-shadow:var(--ombre-menu)}
.s3 .thead{display:flex;align-items:center;justify-content:space-between;padding-bottom:1.2cqw;border-bottom:.08cqw solid var(--ligne);font:500 .95cqw ui-monospace,Menlo,Consolas,monospace;letter-spacing:.06cqw;text-transform:uppercase;color:var(--discret)}
.s3 .row{display:flex;flex-direction:column;gap:.5cqw;padding:1.15cqw 0;border-bottom:.08cqw solid var(--ligne);opacity:0}
.s3 .row:last-child{border-bottom:0;padding-bottom:0}
.s3 .row small{font:500 .9cqw ui-monospace,Menlo,Consolas,monospace;letter-spacing:.06cqw;text-transform:uppercase;color:var(--discret)}
.s3 .row b{font-size:1.8cqw;font-weight:500;letter-spacing:-.02em;color:var(--encre)}
.s3 .row .badge{align-self:flex-start;height:2.4cqw;font-size:1.25cqw}
.s3 .keys{position:absolute;top:0;right:0;font:500 1cqw ui-monospace,Menlo,Consolas,monospace;letter-spacing:.04cqw;color:var(--encre-3);padding:.6cqw 1cqw;border:.08cqw solid var(--ligne-carte);border-radius:.6cqw;background:#fff;opacity:0}
`,
  html: `<div class="copy"><h1>The job<br>writes itself.</h1><p>Nobody types. The call becomes a job.</p></div>
<div class="visual" data-manual>
  <div class="keys mono">Keystrokes: <span class="kn">0</span></div>
  <div class="card ticket">
    <div class="thead"><span>New request</span><span>From the call</span></div>
    <div class="row"><small>Customer</small><b>Lyon restaurant</b></div>
    <div class="row"><small>Equipment</small><b>Cold room</b></div>
    <div class="row"><small>Problem</small><b>Cooling lost · food exposed</b></div>
    <div class="row"><small>Priority</small><span class="badge bad">P1 · Urgent</span></div>
    <div class="row"><small>Status</small><span class="badge wait">Technician to assign</span></div>
  </div>
</div>`,
  motion(s, stage) {
    const $ = q => stage.querySelector(q), rows = stage.querySelectorAll('.row')
    const t = $('.ticket'), keys = $('.keys')
    // slow pivot, deterministic
    const k = window.ease(s / 12)
    t.style.transform = `rotateY(${-14 + 10 * k + 1.5 * Math.sin(s * .7)}deg) rotateX(${5 - 3 * k}deg)`
    const kIn = window.ease((s - .4) / .8)
    keys.style.opacity = kIn
    keys.style.transform = `translateY(${(1 - kIn) * 1.2}cqw)`
    $('.kn').textContent = '0'
    rows.forEach((r, i) => {
      const p = window.ease((s - (1.3 + i * .9)) / .8)
      r.style.opacity = p
      r.style.transform = `translateY(${(1 - p) * 1.6}cqw)`
    })
  }
}
