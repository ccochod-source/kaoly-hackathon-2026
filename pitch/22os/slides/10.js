S[10] = {
  dur: 14,
  label: 'How we make money',
  foot: 'Pilot pricing to validate with the CFO',
  css: `
.s10 article{display:grid;grid-template-columns:38% 1fr;align-items:center;gap:3cqw}
.s10 .copy{display:flex;flex-direction:column;gap:2cqw}
.s10 .copy p{max-width:28cqw}
.s10 .visual{position:relative;height:100%;display:flex;flex-direction:column;justify-content:center;gap:3.4cqw}
.s10 .stagewrap{display:grid;place-items:center;perspective:110cqw}
.s10 .plan{position:relative;width:31cqw;padding:2cqw 2.2cqw 2.2cqw;transform-style:preserve-3d;will-change:transform;box-shadow:var(--ombre-menu)}
.s10 .phead{display:flex;align-items:center;justify-content:space-between;padding-bottom:1.2cqw;border-bottom:.08cqw solid var(--ligne);font:500 .95cqw ui-monospace,Menlo,Consolas,monospace;letter-spacing:.06cqw;text-transform:uppercase;color:var(--discret)}
.s10 .pricerow{margin-top:1.6cqw;display:flex;align-items:center;justify-content:space-between;gap:1cqw}
.s10 .price{font-size:5cqw;font-weight:500;letter-spacing:-.04em;line-height:1;color:var(--encre)}
.s10 .alt{will-change:transform,opacity;display:inline-flex;align-items:center;height:2.4cqw;padding:0 .8cqw;border-radius:99cqw;border:.08cqw solid var(--ligne);background:var(--fond);color:var(--discret);font-size:.82cqw;font-weight:500;white-space:nowrap}
.s10 .per{margin-top:.7cqw;font-size:1.3cqw;color:var(--discret)}
.s10 .year{margin-top:.5cqw;font-size:1.5cqw;font-weight:500;color:var(--encre-2)}
.s10 .list{list-style:none;margin:1.8cqw 0 0;padding:1.4cqw 0 0;border-top:.08cqw solid var(--ligne);display:flex;flex-direction:column;gap:1cqw}
.s10 .list li{display:flex;align-items:center;gap:1cqw;font-size:1.35cqw;color:var(--encre);opacity:0;will-change:transform,opacity}
.s10 .list .tick{flex:none;display:grid;place-items:center;width:1.9cqw;height:1.9cqw;border-radius:50%;background:var(--ok-fond,#E8F5EC)}
.s10 .list .tick svg{width:1.1cqw;height:1.1cqw;display:block}
.s10 .budget{text-align:center;font-size:1.15cqw;line-height:1.4;color:var(--discret);padding:0;font-size:1.05cqw;opacity:0;will-change:transform,opacity}
.s10 .budget b{font-weight:500;color:var(--encre-2)}
`,
  html: `<div class="copy"><h1>One subscription.<br>No upfront fee.</h1><p>Pilot: one team, calls and quotes.</p></div>
<div class="visual" data-manual>
  <div class="stagewrap">
    <div class="card plan">
      <div class="phead"><span>Pilot plan</span><span>Brevan OS</span></div>
      <div class="pricerow">
        <div class="price mono">&euro;<span class="amt">0</span></div>
        <span class="alt">Extended plan &euro;2,990/mo &middot; later</span>
      </div>
      <div class="per">/ month, excl. VAT</div>
      <div class="year mono">&euro;<span class="yr">0</span> a year</div>
      <ul class="list">
        <li><span class="tick"><svg viewBox="0 0 12 12"><path d="M2 6.4l2.6 2.6L10 3.4" fill="none" stroke="var(--ok-texte)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span>AI voice agent on your phone line</li>
        <li><span class="tick"><svg viewBox="0 0 12 12"><path d="M2 6.4l2.6 2.6L10 3.4" fill="none" stroke="var(--ok-texte)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span>Jobs, dispatch and routes</li>
        <li><span class="tick"><svg viewBox="0 0 12 12"><path d="M2 6.4l2.6 2.6L10 3.4" fill="none" stroke="var(--ok-texte)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span>Technician app and reports</li>
        <li><span class="tick"><svg viewBox="0 0 12 12"><path d="M2 6.4l2.6 2.6L10 3.4" fill="none" stroke="var(--ok-texte)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span>Quotes signed on the phone</li>
      </ul>
    </div>
  </div>
  <div class="budget">Year one budget: <b>&euro;60,000</b> = &euro;11,880 subscription + &euro;48,120 setup, training, AI, calls and support</div>
</div>`,
  motion(s, stage) {
    const $ = q => stage.querySelector(q), e = window.ease
    const card = $('.plan'), wrap = $('.stagewrap')
    const k = e(s / 13)
    card.style.transform = `rotateY(${-12 + 9 * k + 1.5 * Math.sin(s * .7)}deg) rotateX(${4 - 2 * k}deg)`
    const cIn = e((s - .3) / .9)
    wrap.style.opacity = cIn
    wrap.style.transform = `translateY(${(1 - cIn) * 2}cqw)`
    $('.amt').textContent = Math.round(990 * e((s - 1) / 2.2))
    $('.yr').textContent = Math.round(11880 * e((s - 1.6) / 2.2)).toLocaleString('en-US')
    const alt = $('.alt'), a = e((s - 3.4) / .8)
    alt.style.opacity = a
    alt.style.transform = `translateX(${(1 - a) * 1.2}cqw)`
    stage.querySelectorAll('.list li').forEach((li, i) => {
      const o = e((s - (4 + i * .9)) / .6)
      li.style.opacity = o
      li.style.transform = `translateY(${(1 - o) * 1}cqw)`
    })
    const b = $('.budget'), bo = e((s - 8.2) / .9)
    b.style.opacity = bo
    b.style.transform = `translateY(${(1 - bo) * 1.2}cqw)`
  }
}
