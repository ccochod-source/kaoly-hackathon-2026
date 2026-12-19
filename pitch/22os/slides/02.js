S[2] = {
  dur: 14,
  label: 'An AI picks up',
  foot: 'Voice agent · ElevenLabs + Twilio',
  css: `
.s2 article{position:absolute}
.s2 .copy{position:absolute;left:0;top:50%;width:44%;transform:translateY(-50%)}
.s2 .copy h1{font-size:5.2cqw}
.s2 .copy p{margin-top:2cqw;max-width:30cqw}
.s2 .visual{position:absolute;right:0;top:50%;width:46%;margin-top:-17cqw;perspective:110cqw}
.s2 .call{padding:2cqw 2.2cqw 2.2cqw;transform-origin:50% 50%;will-change:transform,opacity}
.s2 .top{display:flex;align-items:center;gap:1.4cqw}
.s2 .av{position:relative;width:4.6cqw;height:4.6cqw;flex:none}
.s2 .av i{position:absolute;inset:0;border-radius:50%;background:#fff;border:.1cqw solid var(--ligne-carte);box-shadow:var(--ombre-menu)}
.s2 .av b{position:absolute;inset:1.5cqw;border-radius:50%;background:var(--encre)}
.s2 .who{flex:1;min-width:0}
.s2 .who strong{display:block;font-size:1.5cqw;font-weight:600;letter-spacing:-.01em}
.s2 .who span{display:block;margin-top:.2cqw;font-size:1.05cqw;color:var(--discret)}
.s2 .live{display:inline-flex;align-items:center;gap:.5cqw;font-size:1.05cqw;font-weight:500;color:var(--ok-texte)}
.s2 .live:before{content:'';width:.6cqw;height:.6cqw;border-radius:50%;background:var(--ok)}
.s2 .wave{display:flex;align-items:center;justify-content:space-between;height:3.4cqw;margin:1.8cqw 0 1.6cqw}
.s2 .wave i{display:block;width:.34cqw;height:3.2cqw;border-radius:.2cqw;background:var(--encre);transform-origin:50% 50%}
.s2 .talk{border-top:.08cqw solid var(--ligne);padding-top:1.6cqw;display:flex;flex-direction:column;gap:1.3cqw}
.s2 .row{display:flex;min-height:2.6cqw;align-items:flex-end}
.s2 .row.chef{justify-content:flex-end}
.s2 .bub{background:var(--bulle);border-radius:1.1cqw;padding:.85cqw 1.2cqw;font-size:1.4cqw;line-height:1.3;letter-spacing:-.01em;color:var(--encre);max-width:80%}
.s2 .ia{font-size:1.5cqw;line-height:1.3;letter-spacing:-.01em;color:var(--encre);max-width:88%;font-weight:500}
.s2 .act{display:flex;align-items:center;gap:.7cqw;font-size:1.2cqw;font-weight:500;color:var(--ok-texte);margin-top:.7cqw}
.s2 .act svg{width:1.5cqw;height:1.5cqw;flex:none}
.s2 .act em{color:var(--discret);font-weight:400}
.s2 .row,.s2 .act{opacity:0}
`,
  html: `<div class="copy"><h1>The chef calls.<br>An AI picks up.</h1><p>No hold music. No form. It asks the right questions.</p></div>
<div class="visual" data-manual><div class="card call" id="s2call">
<div class="top"><div class="av"><i id="s2av"></i><b></b></div><div class="who"><strong>Brevan voice agent</strong><span>Incoming call · Lyon restaurant</span></div><span class="live">Live <span class="mono" id="s2t">00:00</span></span></div>
<div class="wave" id="s2wave"></div>
<div class="talk">
<div class="row chef"><div class="bub">Our cooler stopped. Lunch is at noon!</div></div>
<div class="row"><div class="ia">Is any food exposed right now?</div></div>
<div class="row chef"><div class="bub">Yes, the fish.</div></div>
<div class="row"><div class="ia">Got it. Urgent. A technician is on the way.</div></div>
<div class="act"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M7.5 12.5l3 3 6-6.5"/></svg><span>Request created <em>·</em> P1 Urgent</span></div>
</div></div></div>`,
  motion(s, stage) {
    const E = window.ease, C = window.clamp, q = x => stage.querySelector(x);
    const wave = q('#s2wave');
    if (!wave.children.length) for (let i = 0; i < 28; i++) wave.appendChild(document.createElement('i'));
    // card entrance + slow 3D pivot
    const e0 = E(s / 1.0);
    q('#s2call').style.opacity = e0;
    q('#s2call').style.transform = `rotateY(${-7 + 3 * Math.sin(s * .45) + (1 - e0) * -10}deg) rotateX(${2 + Math.sin(s * .35)}deg) translateY(${(1 - e0) * 2}cqw)`;
    // avatar breathing
    const br = .5 + .5 * Math.sin(s * 1.8);
    q('#s2av').style.transform = `scale(${1 + .05 * br})`;
    q('#s2av').style.opacity = .85 + .15 * br;
    // timeline of speech: [start, end, who]
    const T = [[2.0, 4.0, 'c'], [4.3, 6.2, 'a'], [6.6, 7.6, 'c'], [8.1, 10.0, 'a']];
    const rows = stage.querySelectorAll('.row'), act = q('.act');
    [2.0, 4.3, 6.6, 8.1].forEach((t, i) => {
      const e = E((s - t) / .7);
      rows[i].style.opacity = e;
      rows[i].style.transform = `translateY(${(1 - e) * 1.2}cqw)`;
    });
    const ea = E((s - 10.2) / .7);
    act.style.opacity = ea;
    act.style.transform = `translateY(${(1 - ea) * 1.2}cqw)`;
    // voice wave: envelope of whoever speaks, deterministic bars
    let env = 0;
    T.forEach(([a, b]) => { env = Math.max(env, C((s - a) / .25) * C((b - s) / .35)); });
    const bars = wave.children;
    for (let i = 0; i < bars.length; i++) {
      const v = .5 + .5 * Math.sin(s * 7 + i * 1.3) * Math.sin(s * 3.1 + i * .7);
      const sc = .08 + env * (.18 + .74 * Math.abs(v));
      bars[i].style.transform = `scaleY(${sc})`;
      bars[i].style.opacity = .35 + .65 * env;
    }
    // call timer
    const sec = Math.floor(C((s - 1) / 12) * 12 + 1);
    q('#s2t').textContent = '00:' + String(Math.min(sec, 59)).padStart(2, '0');
  }
}
