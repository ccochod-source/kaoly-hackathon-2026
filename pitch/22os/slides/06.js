S[6] = {
  dur: 12,
  label: 'On site',
  foot: 'Technician app · report visible to the office instantly',
  css: `
.s6 .copy{position:absolute;left:0;top:50%;width:40cqw;transform:translateY(-50%)}
.s6 .copy p{margin-top:2cqw;max-width:32cqw}
.s6 .visual{position:absolute;left:46%;right:0;top:0;bottom:0;perspective:90cqw}
.s6 .phone{position:absolute;left:50%;top:50%;width:19.5cqw;height:34cqw;margin:-17cqw 0 0 -14cqw;border:.25cqw solid var(--encre);border-radius:2.6cqw;background:#fff;box-shadow:var(--ombre-menu);transform-style:preserve-3d;will-change:transform;padding:2.6cqw 1.3cqw 1.3cqw;display:flex;flex-direction:column}
.s6 .notch{position:absolute;top:.8cqw;left:50%;width:4.4cqw;height:.7cqw;margin-left:-2.2cqw;border-radius:99cqw;background:var(--bulle)}
.s6 .apphead{display:flex;align-items:center;gap:.6cqw;font-size:1cqw;font-weight:600;letter-spacing:-.01em;padding-bottom:1cqw;border-bottom:.08cqw solid var(--ligne)}
.s6 .apphead svg{width:1.4cqw;height:1.4cqw}
.s6 .apphead small{margin-left:auto;font-weight:500;color:var(--discret);font-size:.8cqw}
.s6 .job{margin:1cqw 0 .8cqw;font-size:.85cqw;color:var(--discret);display:flex;justify-content:space-between;align-items:center}
.s6 .job b{font-weight:600;color:var(--encre);font-size:1cqw}
.s6 .list{display:flex;flex-direction:column;gap:.7cqw}
.s6 .step{display:flex;align-items:center;gap:.8cqw;padding:.9cqw .8cqw;border:.08cqw solid var(--ligne);border-radius:.7cqw;font-size:1cqw;font-weight:500;letter-spacing:-.01em;color:var(--encre)}
.s6 .dot{position:relative;flex:none;width:1.7cqw;height:1.7cqw}
.s6 .dot i{position:absolute;inset:0;border-radius:50%}
.s6 .dot .g{border:.14cqw solid var(--trait)}
.s6 .dot .v{background:var(--ok);opacity:0;display:grid;place-items:center}
.s6 .dot .v svg{width:1cqw;height:1cqw}
.s6 .office{position:absolute;left:50%;top:50%;width:17cqw;margin:5cqw 0 0 3.2cqw;padding:1.2cqw 1.3cqw;opacity:0;will-change:transform,opacity}
.s6 .office .t{font:500 .8cqw ui-monospace,Menlo,Consolas,monospace;letter-spacing:.06cqw;text-transform:uppercase;color:var(--discret);margin-bottom:.8cqw}
.s6 .badge{white-space:nowrap;font-size:.95cqw}
.s6 .step{white-space:nowrap}
.s6 .office .m{font-size:1.1cqw;font-weight:600;letter-spacing:-.01em;margin-bottom:.9cqw}
`,
  html: `<div class="copy"><h1>Fixed. Reported. No paperwork.</h1><p>The office sees the report the second it's saved.</p></div>
<div class="visual" data-manual>
 <div class="phone">
  <div class="notch"></div>
  <div class="apphead"><svg viewBox="0 0 300 300" aria-hidden="true"><g fill="#18181B"><rect width="200" height="100"/><rect x="200" y="100" width="100" height="100"/><circle cx="164.64" cy="235.36" r="50"/></g></svg>Brevan OS · Technician<small>Lyon</small></div>
  <div class="job"><b>Cooler failure</b><span class="badge bad">P1</span></div>
  <div class="list">
   <div class="step"><span class="dot"><i class="g"></i><i class="v"><svg viewBox="0 0 12 12"><path d="M2.5 6.4l2.3 2.3 4.7-5" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></i></span>Arrived on site</div>
   <div class="step"><span class="dot"><i class="g"></i><i class="v"><svg viewBox="0 0 12 12"><path d="M2.5 6.4l2.3 2.3 4.7-5" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></i></span>Cooling back · 3 °C</div>
   <div class="step"><span class="dot"><i class="g"></i><i class="v"><svg viewBox="0 0 12 12"><path d="M2.5 6.4l2.3 2.3 4.7-5" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></i></span>Thermostat to replace</div>
   <div class="step"><span class="dot"><i class="g"></i><i class="v"><svg viewBox="0 0 12 12"><path d="M2.5 6.4l2.3 2.3 4.7-5" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></i></span>Report sent to office</div>
  </div>
 </div>
 <div class="card office"><div class="t">Office</div><div class="m">Cooler failure · Lyon</div><span class="badge ok">Report received · just now</span></div>
</div>`,
  motion(s, stage) {
    const E = window.ease, C = window.clamp
    const phone = stage.querySelector('.phone'), office = stage.querySelector('.office')
    const vis = E((s - 0.4) / 1.2)
    phone.style.opacity = vis
    const rot = -16 + 22 * (s / 12) + 3 * Math.sin(s * 0.7)
    phone.style.transform = `translateY(${(1 - vis) * 3}cqw) rotateY(${rot}deg) rotateX(${4 - 2 * Math.sin(s * 0.5)}deg)`
    const times = [2.4, 4.4, 6.4, 8.4]
    stage.querySelectorAll('.step').forEach((st, i) => {
      const p = E((s - times[i]) / 0.5)
      st.querySelector('.v').style.opacity = p
      st.querySelector('.v').style.transform = `scale(${0.6 + 0.4 * p})`
      const r = E((s - 1.4 - i * 0.2) / 0.7)
      st.style.opacity = r
      st.style.transform = `translateY(${(1 - r) * 1.2}cqw)`
    })
    const o = E((s - 9.4) / 0.9)
    office.style.opacity = o
    office.style.transform = `translateX(${(1 - o) * 8}cqw)`
  }
}
