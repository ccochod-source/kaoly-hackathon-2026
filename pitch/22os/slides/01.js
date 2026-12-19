S[1] = {
  dur: 10,
  label: 'The breakdown',
  foot: 'Lyon restaurant, cold room alarm',
  css: `
.s1 .copy{position:absolute;left:0;top:0;bottom:0;width:46cqw;display:flex;flex-direction:column;justify-content:center;gap:2.2cqw}
.s1 .copy h1{font-size:4.6cqw}
.s1 .copy p{max-width:34cqw}
.s1 .visual{position:absolute;right:0;top:50%;width:40cqw;margin-top:-14cqw;perspective:120cqw}
.s1 .panel{padding:2.4cqw 2.6cqw 2.6cqw;transform-style:preserve-3d;will-change:transform,opacity}
.s1 .tag{display:flex;justify-content:space-between;align-items:center;font:500 .95cqw ui-monospace,Menlo,Consolas,monospace;letter-spacing:.06cqw;text-transform:uppercase;color:var(--discret)}
.s1 .clock{display:flex;align-items:baseline;gap:1cqw;margin:1.4cqw 0 1.8cqw;padding-bottom:1.8cqw;border-bottom:.08cqw solid var(--ligne)}
.s1 .hm{font-size:8.6cqw;font-weight:500;letter-spacing:-.04em;line-height:1}
.s1 .sec{font-size:2.4cqw;font-weight:500;color:var(--pale)}
.s1 .temp{position:relative;height:6.6cqw}
.s1 .temp .n{position:absolute;left:0;top:0;font-size:6cqw;font-weight:500;letter-spacing:-.04em;line-height:1.1}
.s1 .temp .n.hot{color:var(--mauvais);opacity:0}
.s1 .badgebox{position:absolute;right:0;top:1.6cqw}
.s1 .track{position:relative;height:1.1cqw;border-radius:99cqw;background:var(--bulle);overflow:hidden;margin-top:.6cqw}
.s1 .fill{position:absolute;inset:0;border-radius:99cqw;transform-origin:left center;transform:scaleX(.1)}
.s1 .fill.cool{background:var(--encre)}
.s1 .fill.hot{background:var(--mauvais);opacity:0}
.s1 .scale{display:flex;justify-content:space-between;margin-top:.9cqw;font:500 .9cqw ui-monospace,Menlo,Consolas,monospace;color:var(--pale)}
`,
  html: `<div class="copy"><h1>11:42.<br>Lunch is at noon.<br>The cooler just died.</h1><p>A Lyon restaurant. 18 minutes before service.</p></div>
<div class="visual" data-manual><div class="card panel">
<div class="tag"><span>Cold room · Lyon</span><span>Service 12:00</span></div>
<div class="clock mono"><span class="hm">11:42</span><span class="sec">:00</span></div>
<div class="temp mono"><span class="n cool">3 °C</span><span class="n hot">3 °C</span><span class="badgebox"><span class="badge bad">Cooling lost</span></span></div>
<div class="track"><div class="fill cool"></div><div class="fill hot"></div></div>
<div class="scale mono"><span>3 °C</span><span>6 °C</span><span>9 °C</span></div>
</div></div>`,
  motion(s, stage) {
    const q = x => stage.querySelector(x), e = window.ease, c = window.clamp
    const p = c((s - 1.5) / 6.5), k = p * p * (3 - 2 * p)           // 1.5s -> 8s
    const secs = Math.min(60, Math.floor(p * 60))
    const done = secs >= 60
    q('.hm').textContent = done ? '11:43' : '11:42'
    q('.sec').textContent = ':' + String(done ? 0 : secs).padStart(2, '0')
    const t = 3 + 6 * k, txt = t.toFixed(1).replace('.0', '.0') + ' °C'
    stage.querySelectorAll('.n').forEach(n => n.textContent = txt)
    const red = c((k - .35) / .4)
    q('.n.hot').style.opacity = red
    q('.fill.hot').style.opacity = red
    const sc = .1 + .9 * k
    stage.querySelectorAll('.fill').forEach(f => f.style.transform = `scaleX(${sc})`)
    const b = e((s - 5.6) / .8), bx = q('.badgebox')
    bx.style.opacity = b; bx.style.transform = `translateY(${(1 - b) * 1}cqw)`
    // entrance + slow 3D pivot
    const a = e((s - .4) / 1.1), pan = q('.panel')
    pan.style.opacity = a
    pan.style.transform = `translateY(${(1 - a) * 2.5}cqw) rotateY(${-9 + s * .6}deg) rotateX(${2 - s * .1}deg)`
  }
}
