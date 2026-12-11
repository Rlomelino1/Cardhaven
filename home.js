// Home page effects: the before/after binder page and the dither burst behind the
// sign-up box. Both are idle until on screen, run once per page load, and respect
// reduced motion. Started by the app (window.homeInit) whenever the home view shows.
(() => {
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const RB = "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/";
  const LEGENDS = [
    "f57c14381b126e9f5a7b5bc4913151cb24c14fc3-744x1039", "fbce641f5e4d8cdf2956e8ead5884b6cd3ccd90d-744x1040",
    "a576472c7bb00f475882ac814e1d8f9be233b402-744x1040", "68e4d3230b785738ae9d86f780f7f5607ef11807-744x1040",
    "822b8bc7987a47498550708b18ef166b121fd620-744x1039", "9723181e3392bb61c2aabc804a44f7b0558cedf1-744x1039",
    "b132becb843b2cf418cb110ead64758f49f51554-744x1039", "913236dabf1e4f71650bbba46870fff8163e2eff-744x1039",
    "5b9a904048b7fb936377844ec2d31564b7fedf81-744x1039",
  ].map(h => `${RB}${h}.png?accountingTag=RB&w=240&fm=webp`);

  const whenVisible = (el, on) => {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if(e.isIntersecting){ io.disconnect(); on(); }
    }), { rootMargin: "80px" });
    io.observe(el);
  };
  const fitCanvas = c => {
    const d = Math.min(devicePixelRatio || 1, 2), r = c.getBoundingClientRect();
    c.width = Math.max(1, Math.round(r.width * d)); c.height = Math.max(1, Math.round(r.height * d));
    return { w: c.width, h: c.height, d };
  };

  // Before/after: a native range input drives a clip-path, so it works with keys and
  // touch. Once on screen it plays a short hint: a small pull left, then a sweep right.
  function beforeAfter(el){
    const pages = el.querySelectorAll(".pk9");
    const cells = LEGENDS.map(src =>
      `<span><img src="${src}" alt="" decoding="async" referrerpolicy="no-referrer"></span>`).join("");
    pages.forEach(p => { p.innerHTML = cells; });
    const r = el.querySelector("input[type=range]");
    const set = () => el.style.setProperty("--pos", r.value + "%");
    let touched = false;  // the hint stops as soon as the visitor takes the handle
    r.addEventListener("pointerdown", () => { touched = true; });
    r.addEventListener("keydown", () => { touched = true; });
    r.addEventListener("input", set); set();
    if(RM) return;
    whenVisible(el, () => {
      const key = [[0, 50], [160, 44], [700, 62], [950, 58]], t0 = performance.now();
      const step = t => {
        const dt = t - t0; let v = 58;
        for(let i = 1; i < key.length; i++) if(dt < key[i][0]){
          const [a, va] = key[i - 1], [b, vb] = key[i], k = (dt - a) / (b - a);
          v = va + (vb - va) * (k < .5 ? 2 * k * k : 1 - ((-2 * k + 2) ** 2) / 2); break;
        }
        if(touched) return;
        r.value = v; set();
        if(dt < 950) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }

  // Two cards drawn on a small canvas, used as the image the dither burst is made of.
  function emblem(){
    const c = document.createElement("canvas"); c.width = 300; c.height = 300;
    const x = c.getContext("2d");
    x.fillStyle = "#fff"; x.fillRect(0, 0, 300, 300);
    const card = (cx, cy, r, g) => {
      x.save(); x.translate(cx, cy); x.rotate(r);
      const gr = x.createLinearGradient(-60, -84, 60, 84);
      gr.addColorStop(0, g[0]); gr.addColorStop(1, g[1]); x.fillStyle = gr;
      x.beginPath();
      if(x.roundRect) x.roundRect(-60, -84, 120, 168, 10); else x.rect(-60, -84, 120, 168);
      x.fill(); x.restore();
    };
    card(115, 160, -.22, ["#777", "#222"]); card(185, 150, .18, ["#555", "#000"]);
    x.fillStyle = "#fff"; x.beginPath();
    for(let i = 0; i < 8; i++){
      const a = i * Math.PI / 4 - Math.PI / 2, d = i % 2 ? 9 : 46;
      x.lineTo(185 + Math.cos(a) * d, 150 + Math.sin(a) * d);
    }
    x.fill();
    return c;
  }

  // Dither burst: the emblem as ordered-dither dots that fly outward while the pointer
  // is over the canvas (or the box has keyboard focus) and spring back when it leaves.
  function dither(c, host){
    const img = emblem(), ctx = c.getContext("2d");
    const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    let S, dots = [], mode = 0, t0 = 0;
    const build = () => {
      S = fitCanvas(c); const cell = 6 * S.d;
      const cols = Math.floor(S.w / cell), rows = Math.floor(S.h / cell);
      const sc = Math.min(cols / img.width, rows / img.height);
      const iw = Math.round(img.width * sc), ih = Math.round(img.height * sc);
      dots = []; if(iw < 1 || ih < 1) return;
      const t = document.createElement("canvas"); t.width = iw; t.height = ih;
      const tx = t.getContext("2d", { willReadFrequently: true }); tx.drawImage(img, 0, 0, iw, ih);
      const d = tx.getImageData(0, 0, iw, ih).data, ox = (cols - iw) / 2, oy = (rows - ih) / 2;
      for(let y = 0; y < ih; y++) for(let x = 0; x < iw; x++){
        const i = (y * iw + x) * 4, l = (d[i] + d[i + 1] + d[i + 2]) / 765;
        if(1 - l > (B[(y % 4) * 4 + x % 4] + .5) / 16){
          const X = (x + ox + .5) * cell, Y = (y + oy + .5) * cell;
          dots.push({ X, Y, a: Math.atan2(Y - S.h / 2, X - S.w / 2),
            r: Math.hypot(X - S.w / 2, Y - S.h / 2) / S.w, j: Math.random(), s: cell * .42 });
        }
      }
    };
    const frame = () => {
      const t = (performance.now() - t0) / 1000;
      ctx.clearRect(0, 0, S.w, S.h); ctx.fillStyle = getComputedStyle(c).color;
      // Burst: 90ms wind-up (pull in 6%), then out with an ease; return: a damped spring.
      let k = 0;
      if(mode === 1) k = t < .09 ? -.06 * (t / .09) : -.06 + 1.06 * (1 - Math.pow(1 - Math.min(1, (t - .09) / .32), 3));
      else if(mode === 2){ const u = Math.min(1, t / .42); k = u >= 1 ? 0 : (1 - u) * (1 - u) * Math.cos(u * 6); }
      const amp = S.w * .55;
      for(const p of dots){
        const m = k * amp * (.35 + p.r * 1.2 + p.j * .5), sq = 1 + Math.abs(k) * .6 * p.j;
        ctx.beginPath();
        ctx.ellipse(p.X + Math.cos(p.a) * m, p.Y + Math.sin(p.a) * m, p.s * sq, p.s / sq, p.a, 0, 6.283);
        ctx.fill();
      }
      if(mode && t < .45) requestAnimationFrame(frame);
    };
    build(); frame();
    new ResizeObserver(() => { build(); frame(); }).observe(c);
    if(RM) return;
    // Burst while the pointer is over the canvas or focus is inside the box; settle when
    // neither is, so moving focus between the box's buttons doesn't replay it.
    let hover = false, focus = false, open = false;
    const update = () => {
      const want = hover || focus;
      if(want === open) return;
      open = want; mode = want ? 1 : 2; t0 = performance.now(); requestAnimationFrame(frame);
    };
    c.addEventListener("pointerenter", () => { hover = true; update(); });
    c.addEventListener("pointerleave", () => { hover = false; update(); });
    host.addEventListener("focusin", () => { focus = true; update(); });
    host.addEventListener("focusout", e => { focus = host.contains(e.relatedTarget); update(); });
  }

  let started = false;
  window.homeInit = () => {
    if(started || !document.body.classList.contains("view-home")) return;
    started = true;
    beforeAfter(document.getElementById("homeBA"));
    whenVisible(document.getElementById("homeDither"), () =>
      dither(document.getElementById("homeDither"), document.getElementById("homeCta")));
  };
  window.homeInit();
})();
