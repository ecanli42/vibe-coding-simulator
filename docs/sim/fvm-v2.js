/* ==========================================================================
   FVM Demo v2 — 1B Isı İletimi (Sonlu Hacim) • Gauss-Seidel • Isı Haritası
   Kendi kendine yeten modül: #fvmRoot içine çizer. file:// ile çalışır.
   Matematik, csharp-fvm-uygulamasi/FvmCozucu.cs ile birebir aynıdır.
   Genel API: window.FvmDemo = { reset(), setBoundary(), getState() }
   ========================================================================== */
(function () {
  "use strict";

  /* ---------------------------------------------------------------- Sabitler */
  const L = 0.5;          // çubuk uzunluğu (m)
  const K = 50.0;         // ısı iletim katsayısı W/(m·K)
  const TOL = 1e-6;
  const MAX_ITER = 20000;
  const EXPERIMENTAL = [115.9, 148.1, 170.6, 193.2, 205.8, 218.0, 220.9, 223.1, 215.7, 207.8];
  const GRID_NS = [4, 6, 8, 10, 14, 20, 30, 40, 60];
  const DEFAULTS = { N: 10, q: 100000, TA: 100, TB: 200, h: 500, Tinf: 25, bc: "sabit" };

  /* ----------------------------------------------------------------- Çözücü */
  // p: { N, q, TA, TB, h, Tinf, bc }   opts: { history, tol, maxIter }
  function solve(p, opts) {
    opts = opts || {};
    const tol = opts.tol || TOL;
    const maxIter = opts.maxIter || MAX_ITER;
    const N = p.N;
    const dx = L / N;
    const kDx = K / dx;
    const source = p.q * dx;
    const conv = p.bc === "konveksiyon";
    const U = conv ? 1 / (dx / (2 * K) + 1 / p.h) : 0;

    const T = new Array(N);
    const x = new Array(N);
    const Tana = new Array(N);
    // FvmCozucu.cs ile aynı: başlangıç tahmini her zaman (T_A + T_B) / 2
    // (konveksiyonda T_B slider'ı gizlidir ama değeri başlangıç tahminini belirler)
    const start = (p.TA + p.TB) / 2;
    for (let i = 0; i < N; i++) T[i] = start;

    const coeff2 = p.q / (2 * K);
    let slope;
    if (conv) {
      slope = (p.q * L - p.h * (p.TA - p.Tinf - (p.q * L * L) / (2 * K))) / (K + p.h * L);
    } else {
      slope = (p.TB - p.TA) / L + (p.q * L) / (2 * K);
    }
    for (let i = 0; i < N; i++) {
      x[i] = (i + 0.5) * dx;
      Tana[i] = p.TA + slope * x[i] - coeff2 * x[i] * x[i];
    }

    const wantHist = !!opts.history;
    const changes = [];
    let snaps = wantHist ? [{ k: 0, T: T.slice() }] : null;
    let step = 1;

    let iter = 0;
    let maxDiff = 1e9;
    while (iter < maxIter) {
      maxDiff = 0;
      for (let i = 0; i < N; i++) {
        const old = T[i];
        if (i === 0) {
          T[i] = (kDx * T[1] + 2 * kDx * p.TA + source) / (3 * kDx);
        } else if (i === N - 1) {
          if (conv) {
            T[i] = (kDx * T[i - 1] + U * p.Tinf + source) / (kDx + U);
          } else {
            T[i] = (kDx * T[i - 1] + 2 * kDx * p.TB + source) / (3 * kDx);
          }
        } else {
          T[i] = (kDx * T[i - 1] + kDx * T[i + 1] + source) / (2 * kDx);
        }
        const d = Math.abs(T[i] - old);
        if (d > maxDiff) maxDiff = d;
      }
      iter++;
      if (wantHist) {
        changes.push(maxDiff);
        if (iter % step === 0) {
          snaps.push({ k: iter, T: T.slice() });
          if (snaps.length > 3000) {
            const kept = [];
            for (let s = 0; s < snaps.length; s++) {
              if (snaps[s].k % (2 * step) === 0) kept.push(snaps[s]);
            }
            snaps = kept;
            step *= 2;
          }
        }
      }
      if (maxDiff < tol) break;
    }
    if (wantHist && snaps[snaps.length - 1].k !== iter) snaps.push({ k: iter, T: T.slice() });

    return {
      N, dx, x, T, Tana, iter, maxDiff, slope, coeff2,
      converged: maxDiff < tol,
      changes: changes,
      snaps: snaps
    };
  }

  function analyticAt(p, res, xv) {
    return p.TA + res.slope * xv - res.coeff2 * xv * xv;
  }

  function correlation(a, b) {
    const n = a.length;
    let sa = 0, sb = 0;
    for (let i = 0; i < n; i++) { sa += a[i]; sb += b[i]; }
    const ma = sa / n, mb = sb / n;
    let num = 0, da2 = 0, db2 = 0, sq = 0;
    for (let i = 0; i < n; i++) {
      const da = a[i] - ma, db = b[i] - mb;
      num += da * db; da2 += da * da; db2 += db * db;
      const d = a[i] - b[i];
      sq += d * d;
    }
    const den = Math.sqrt(da2 * db2);
    const r = den > 1e-12 ? num / den : NaN;
    return { r: r, r2: r * r, rmse: Math.sqrt(sq / n) };
  }

  function maxAbsError(res) {
    let m = 0;
    for (let i = 0; i < res.N; i++) {
      const d = Math.abs(res.T[i] - res.Tana[i]);
      if (d > m) m = d;
    }
    return m;
  }

  /* --------------------------------------------------------------- Yardımcılar */
  function fx(v, d) { return Number(v).toFixed(d); }
  function grp(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, "."); }
  function sci(v) {
    if (!(v > 0)) return "0";
    const e = Math.floor(Math.log10(v));
    const m = v / Math.pow(10, e);
    return m.toFixed(1) + "e" + e;
  }
  function niceStep(range, n) {
    const raw = range / n;
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const r = raw / mag;
    const s = r <= 1 ? 1 : r <= 2 ? 2 : r <= 5 ? 5 : 10;
    return s * mag;
  }
  function tickLabel(v) { return String(Number(v.toFixed(6))); }
  function niceRange(vals) {
    let mn = Infinity, mx = -Infinity;
    for (let i = 0; i < vals.length; i++) {
      if (vals[i] < mn) mn = vals[i];
      if (vals[i] > mx) mx = vals[i];
    }
    if (mx - mn < 1e-9) { mn -= 1; mx += 1; }
    const span = mx - mn;
    const step = niceStep(span, 5);
    const y0 = Math.floor((mn - 0.04 * span) / step) * step;
    const y1 = Math.ceil((mx + 0.04 * span) / step) * step;
    const ticks = [];
    const cnt = Math.round((y1 - y0) / step);
    for (let i = 0; i <= cnt; i++) ticks.push(y0 + i * step);
    return { y0: y0, y1: y1, ticks: ticks };
  }

  // Renk haritası: mavi -> açık mavi -> sarı -> turuncu -> kırmızı
  const CMAP = [
    [0.0, [44, 62, 158]],
    [0.25, [42, 157, 216]],
    [0.5, [244, 224, 77]],
    [0.75, [240, 138, 36]],
    [1.0, [198, 42, 42]]
  ];
  function cmap(t) {
    if (!(t >= 0)) t = 0;
    if (t > 1) t = 1;
    for (let i = 1; i < CMAP.length; i++) {
      if (t <= CMAP[i][0]) {
        const a = CMAP[i - 1], b = CMAP[i];
        const u = (t - a[0]) / (b[0] - a[0]);
        return [
          Math.round(a[1][0] + u * (b[1][0] - a[1][0])),
          Math.round(a[1][1] + u * (b[1][1] - a[1][1])),
          Math.round(a[1][2] + u * (b[1][2] - a[1][2]))
        ];
      }
    }
    return CMAP[CMAP.length - 1][1];
  }
  function rgb(c) { return "rgb(" + c[0] + "," + c[1] + "," + c[2] + ")"; }
  function textOn(c) {
    const lum = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    return lum > 150 ? "#0f172a" : "#ffffff";
  }

  // Eksen çerçevesi üreticisi (ızgara + eksenler + etiketler)
  function frame(c) {
    const pw = c.W - c.pl - c.pr;
    const ph = c.H - c.pt - c.pb;
    const sx = function (v) { return c.pl + c.fx(v) * pw; };
    const sy = function (v) { return c.pt + ph - c.fy(v) * ph; };
    let s = "";
    for (let i = 0; i < c.yt.length; i++) {
      const y = sy(c.yt[i].v);
      s += '<line class="fv-grid" x1="' + c.pl + '" y1="' + y.toFixed(1) + '" x2="' + (c.W - c.pr) + '" y2="' + y.toFixed(1) + '"/>';
      s += '<text class="fv-tick" x="' + (c.pl - 8) + '" y="' + (y + 4).toFixed(1) + '" text-anchor="end">' + c.yt[i].t + "</text>";
    }
    for (let i = 0; i < c.xt.length; i++) {
      const xx = sx(c.xt[i].v);
      s += '<line class="fv-grid fv-grid-v" x1="' + xx.toFixed(1) + '" y1="' + c.pt + '" x2="' + xx.toFixed(1) + '" y2="' + (c.H - c.pb) + '"/>';
      s += '<text class="fv-tick" x="' + xx.toFixed(1) + '" y="' + (c.H - c.pb + 17) + '" text-anchor="middle">' + c.xt[i].t + "</text>";
    }
    s += '<line class="fv-axis" x1="' + c.pl + '" y1="' + c.pt + '" x2="' + c.pl + '" y2="' + (c.H - c.pb) + '"/>';
    s += '<line class="fv-axis" x1="' + c.pl + '" y1="' + (c.H - c.pb) + '" x2="' + (c.W - c.pr) + '" y2="' + (c.H - c.pb) + '"/>';
    s += '<text class="fv-axlabel" x="' + (c.pl + pw / 2) + '" y="' + (c.H - 8) + '" text-anchor="middle">' + c.xlabel + "</text>";
    s += '<text class="fv-axlabel" transform="translate(15 ' + (c.pt + ph / 2) + ') rotate(-90)" text-anchor="middle">' + c.ylabel + "</text>";
    return { sx: sx, sy: sy, svg: s };
  }

  function mono(arr, sxf, syf) {
    const out = [];
    for (let i = 0; i < arr.length; i++) out.push(sxf(arr[i][0]).toFixed(1) + "," + syf(arr[i][1]).toFixed(1));
    return out.join(" ");
  }

  /* ----------------------------------------------------------------- Durum */
  const S = {
    p: Object.assign({}, DEFAULTS),
    res: null,
    cor: null,        // FVM vs analitik
    corExp: null,     // FVM vs deneysel
    sub: "profil",
    dirty: { profil: true, yakinsama: true, ag: true },
    anim: { playing: false, p: 0, last: 0, raf: 0, seconds: 10 }
  };
  let root = null;
  let ui = {};

  function expApplicable() { return S.p.bc === "sabit" && S.p.N === 10; }
  function expIsDefault() {
    const p = S.p;
    return p.N === 10 && p.q === 100000 && p.TA === 100 && p.TB === 200 && p.bc === "sabit";
  }
  function visible() { return !!root && root.isConnected && root.getClientRects().length > 0; }

  /* ------------------------------------------------------------ İskelet (HTML) */
  function buildShell() {
    root.innerHTML =
      '<div class="fv-layout">' +
      '<aside class="fv-controls">' +
      "<h3>1B Kararlı Hal Isı İletimi</h3>" +
      '<p class="fv-eq">d/dx(k · dT/dx) + q\'\'\' = 0 &nbsp;|&nbsp; L = 0.50 m, k = 50 W/(m·K)</p>' +
      '<p class="fv-eq fv-eq-bc" id="fvEqBc"></p>' +
      '<label class="slider-row"><span>Kontrol Hacmi Sayısı (<strong>N</strong>): <strong id="fvValN"></strong></span>' +
      '<input type="range" id="fvSliderN" min="4" max="60" step="1"></label>' +
      '<label class="slider-row"><span>İç Isı Üretimi (<strong>q\'\'\'</strong>): <strong id="fvValQ"></strong> W/m³</span>' +
      '<input type="range" id="fvSliderQ" min="0" max="200000" step="10000"></label>' +
      '<label class="slider-row"><span>Sol Sınır Sıcaklığı (<strong>T_A</strong>): <strong id="fvValTA"></strong> °C</span>' +
      '<input type="range" id="fvSliderTA" min="20" max="250" step="10"></label>' +
      '<div class="fv-bc-box"><span class="fv-bc-title">Sağ sınır:</span>' +
      '<div class="fv-seg" role="group" aria-label="Sağ sınır türü">' +
      '<button type="button" class="btn btn-sm" id="fvBcSabit" data-bc="sabit">Sabit sıcaklık</button>' +
      '<button type="button" class="btn btn-sm" id="fvBcKonv" data-bc="konveksiyon">Konveksiyon</button>' +
      "</div></div>" +
      '<div id="fvRowFixed"><label class="slider-row"><span>Sağ Sınır Sıcaklığı (<strong>T_B</strong>): <strong id="fvValTB"></strong> °C</span>' +
      '<input type="range" id="fvSliderTB" min="20" max="300" step="10"></label></div>' +
      '<div id="fvRowConv">' +
      '<label class="slider-row"><span>Taşınım Katsayısı (<strong>h</strong>): <strong id="fvValH"></strong> W/(m²·K)</span>' +
      '<input type="range" id="fvSliderH" min="0" max="300" step="1"></label>' +
      '<label class="slider-row"><span>Akışkan Sıcaklığı (<strong>T∞</strong>): <strong id="fvValTinf"></strong> °C</span>' +
      '<input type="range" id="fvSliderTinf" min="0" max="150" step="5"></label></div>' +
      '<div class="fv-metrics" id="fvMetrics"></div>' +
      '<div class="fv-note" id="fvNote" hidden></div>' +
      '<button class="btn btn-ghost btn-sm" id="fvBtnReset" type="button">Varsayılan Çelik Çubuk Değerlerine Dön</button>' +
      "</aside>" +
      '<section class="fv-main">' +
      '<div class="fv-subtabs" role="tablist">' +
      '<button type="button" class="fv-subtab" role="tab" data-sub="profil">Profil &amp; Isı Haritası</button>' +
      '<button type="button" class="fv-subtab" role="tab" data-sub="yakinsama">Gauss-Seidel Yakınsama</button>' +
      '<button type="button" class="fv-subtab" role="tab" data-sub="ag">Ağ Bağımsızlığı</button>' +
      "</div>" +
      '<div class="fv-pane" data-pane="profil">' +
      '<div class="chart-legend fv-legend" id="fvLegendProfil"></div>' +
      '<svg id="fvProfilSvg" class="fv-svg" viewBox="0 0 680 340" role="img" aria-label="Sıcaklık profili"></svg>' +
      '<div class="fv-heat-title">Isı haritası (çubuğun hücrelere bölünmüş hâli)</div>' +
      '<svg id="fvHeatSvg" class="fv-svg" viewBox="0 0 680 176" role="img" aria-label="Isı haritası çubuğu"></svg>' +
      "</div>" +
      '<div class="fv-pane" data-pane="yakinsama" hidden>' +
      '<div class="fv-playbar">' +
      '<button type="button" class="btn btn-accent btn-sm" id="fvBtnPlay">▶ Oynat</button>' +
      '<button type="button" class="btn btn-sm" id="fvBtnRewind">↺ Başa Sar</button>' +
      '<label class="fv-speed">Hız: <select id="fvSpeed">' +
      '<option value="20">Yavaş</option><option value="10" selected>Normal</option>' +
      '<option value="4">Hızlı</option><option value="1.5">Çok hızlı</option></select></label>' +
      '<input type="range" id="fvScrub" min="0" max="1000" step="1" value="0" aria-label="İterasyon kaydırıcısı">' +
      "</div>" +
      '<div class="fv-counter" id="fvCounter"></div>' +
      '<div class="chart-legend fv-legend" id="fvLegendConv"></div>' +
      '<svg id="fvConvProfSvg" class="fv-svg" viewBox="0 0 680 300" role="img" aria-label="İterasyon profili"></svg>' +
      '<div class="fv-heat-title">Maksimum değişimin iterasyonla azalışı (log10)</div>' +
      '<svg id="fvConvChgSvg" class="fv-svg" viewBox="0 0 680 250" role="img" aria-label="Yakınsama grafiği"></svg>' +
      "</div>" +
      '<div class="fv-pane" data-pane="ag" hidden>' +
      '<div class="chart-legend fv-legend" id="fvLegendGrid"></div>' +
      '<svg id="fvGridSvg" class="fv-svg" viewBox="0 0 680 340" role="img" aria-label="Ağ bağımsızlığı grafiği"></svg>' +
      '<div class="fv-grid-info" id="fvGridInfo"></div>' +
      "</div>" +
      '<div class="fv-table-wrap"><table class="fvm-mini-table" id="fvTable"></table></div>' +
      "</section></div>";

    const q = function (id) { return root.querySelector("#" + id); };
    ui = {
      valN: q("fvValN"), valQ: q("fvValQ"), valTA: q("fvValTA"), valTB: q("fvValTB"),
      valH: q("fvValH"), valTinf: q("fvValTinf"),
      sN: q("fvSliderN"), sQ: q("fvSliderQ"), sTA: q("fvSliderTA"), sTB: q("fvSliderTB"),
      sH: q("fvSliderH"), sTinf: q("fvSliderTinf"),
      bcSabit: q("fvBcSabit"), bcKonv: q("fvBcKonv"),
      rowFixed: q("fvRowFixed"), rowConv: q("fvRowConv"),
      eqBc: q("fvEqBc"), metrics: q("fvMetrics"), note: q("fvNote"), btnReset: q("fvBtnReset"),
      legendProfil: q("fvLegendProfil"), profilSvg: q("fvProfilSvg"), heatSvg: q("fvHeatSvg"),
      btnPlay: q("fvBtnPlay"), btnRewind: q("fvBtnRewind"), speed: q("fvSpeed"), scrub: q("fvScrub"),
      counter: q("fvCounter"), legendConv: q("fvLegendConv"),
      convProfSvg: q("fvConvProfSvg"), convChgSvg: q("fvConvChgSvg"),
      legendGrid: q("fvLegendGrid"), gridSvg: q("fvGridSvg"), gridInfo: q("fvGridInfo"),
      table: q("fvTable")
    };
  }

  function hToSlider(h) { return Math.round(100 * Math.log10(h / 5)); }
  function sliderToH(s) { return Math.round(5 * Math.pow(10, s / 100)); }

  function syncControls() {
    const p = S.p;
    ui.sN.value = p.N; ui.sQ.value = p.q; ui.sTA.value = p.TA; ui.sTB.value = p.TB;
    ui.sH.value = hToSlider(p.h); ui.sTinf.value = p.Tinf;
    syncLabels();
  }
  function syncLabels() {
    const p = S.p;
    ui.valN.textContent = p.N;
    ui.valQ.textContent = grp(p.q);
    ui.valTA.textContent = p.TA;
    ui.valTB.textContent = p.TB;
    ui.valH.textContent = grp(p.h);
    ui.valTinf.textContent = p.Tinf;
    const conv = p.bc === "konveksiyon";
    ui.rowFixed.hidden = conv;
    ui.rowConv.hidden = !conv;
    ui.bcSabit.classList.toggle("fv-seg-on", !conv);
    ui.bcKonv.classList.toggle("fv-seg-on", conv);
    ui.bcSabit.setAttribute("aria-pressed", String(!conv));
    ui.bcKonv.setAttribute("aria-pressed", String(conv));
    ui.eqBc.innerHTML = conv
      ? "x = 0: T = T_A &nbsp;|&nbsp; x = L: −k·dT/dx = h·(T − T∞)"
      : "x = 0: T = T_A &nbsp;|&nbsp; x = L: T = T_B";
  }

  /* ------------------------------------------------------------- Hesaplama */
  function recompute() {
    const p = S.p;
    S.res = solve(p, { history: true });
    S.cor = correlation(S.res.T, S.res.Tana);
    S.corExp = expApplicable() ? correlation(S.res.T, EXPERIMENTAL) : null;
    S.dirty = { profil: true, yakinsama: true, ag: true };

    stopAnim();
    S.anim.p = 0;
    ui.scrub.value = 0;

    renderMetrics();
    renderTable();
    renderSub(S.sub);

    const maxErr = maxAbsError(S.res);
    document.dispatchEvent(new CustomEvent("fvm:changed", {
      detail: { N: p.N, boundary: p.bc, maxError: maxErr, rmse: S.cor.rmse }
    }));
  }

  function renderMetrics() {
    const p = S.p, r = S.res, c = S.cor;
    let tmax = -Infinity, imax = 0;
    for (let i = 0; i < r.N; i++) {
      if (r.T[i] > tmax) { tmax = r.T[i]; imax = i; }
    }
    const boxes = [];
    boxes.push(["İterasyon (Gauss-Seidel)", String(r.iter) + (r.converged ? "" : " (sınır)")]);
    boxes.push(["FVM vs Analitik R²", isNaN(c.r2) ? "—" : fx(c.r2, 6)]);
    boxes.push(["FVM vs Analitik RMSE", fx(c.rmse, 3) + " °C"]);
    boxes.push(["Maks. Hata |FVM−Analitik|", fx(maxAbsError(r), 4) + " °C"]);
    if (S.corExp) boxes.push(["FVM vs Deneysel r", isNaN(S.corExp.r) ? "—" : fx(S.corExp.r, 5)]);
    boxes.push(["Maks. Sıcaklık (konum)", fx(tmax, 1) + " °C <small>x = " + fx(r.x[imax], 3) + " m</small>"]);
    let h = "";
    for (let i = 0; i < boxes.length; i++) {
      const wide = i === boxes.length - 1 && boxes.length % 2 === 1;
      h += '<div class="metric-box' + (wide ? " fv-wide" : "") + '"><span>' + boxes[i][0] + "</span><strong>" + boxes[i][1] + "</strong></div>";
    }
    ui.metrics.innerHTML = h;

    if (!isNaN(c.r) && c.r >= 0.9999 && c.rmse > 0.1) {
      ui.note.hidden = false;
      ui.note.innerHTML = "<strong>Dikkat:</strong> r ≈ 1 ama RMSE = " + fx(c.rmse, 3) +
        " °C → korelasyon sabit kaymayı (bias) göremez; RMSE görür.";
    } else {
      ui.note.hidden = true;
      ui.note.innerHTML = "";
    }
  }

  function renderTable() {
    const r = S.res;
    const ex = expApplicable();
    let h = "<thead><tr><th>Hücre</th><th>x (m)</th><th>FVM (°C)</th><th>Analitik (°C)</th><th>|Fark|</th>" +
      (ex ? "<th>Deneysel (°C)</th>" : "") + "</tr></thead><tbody>";
    for (let i = 0; i < r.N; i++) {
      h += "<tr><td>" + (i + 1) + "</td><td>" + fx(r.x[i], 3) + "</td><td>" + fx(r.T[i], 2) +
        "</td><td>" + fx(r.Tana[i], 2) + "</td><td>" + fx(Math.abs(r.T[i] - r.Tana[i]), 4) + "</td>" +
        (ex ? "<td>" + fx(EXPERIMENTAL[i], 1) + "</td>" : "") + "</tr>";
    }
    ui.table.innerHTML = h + "</tbody>";
  }

  /* --------------------------------------------------- Sekme 1: Profil + Isı */
  function swatch(cls, text) { return '<span><i class="fv-sw ' + cls + '"></i> ' + text + "</span>"; }

  function renderProfile() {
    const p = S.p, r = S.res;
    const ex = expApplicable();
    const curve = [];
    const NC = 80;
    for (let i = 0; i <= NC; i++) {
      const xv = (L * i) / NC;
      curve.push([xv, analyticAt(p, r, xv)]);
    }
    let vals = r.T.slice();
    for (let i = 0; i < curve.length; i++) vals.push(curve[i][1]);
    if (ex) vals = vals.concat(EXPERIMENTAL);
    const yr = niceRange(vals);

    const xt = [];
    for (let i = 0; i <= 5; i++) xt.push({ v: i * 0.1, t: fx(i * 0.1, 1) });
    const yt = yr.ticks.map(function (v) { return { v: v, t: tickLabel(v) }; });
    const f = frame({
      W: 680, H: 340, pl: 62, pr: 20, pt: 16, pb: 46,
      fx: function (v) { return v / L; },
      fy: function (v) { return (v - yr.y0) / (yr.y1 - yr.y0); },
      xt: xt, yt: yt, xlabel: "Konum x (m)", ylabel: "Sıcaklık T (°C)"
    });

    let s = f.svg;
    s += '<polyline class="fv-line fv-ana" fill="none" points="' + mono(curve, f.sx, f.sy) + '"/>';
    const pts = [];
    for (let i = 0; i < r.N; i++) pts.push([r.x[i], r.T[i]]);
    s += '<polyline class="fv-line fv-fvm fv-dash" fill="none" points="' + mono(pts, f.sx, f.sy) + '"/>';
    for (let i = 0; i < r.N; i++) {
      s += '<circle class="fv-dotfvm" cx="' + f.sx(r.x[i]).toFixed(1) + '" cy="' + f.sy(r.T[i]).toFixed(1) +
        '" r="4.2"><title>Hücre ' + (i + 1) + " | x = " + fx(r.x[i], 3) + " m | FVM = " + fx(r.T[i], 2) + " °C</title></circle>";
    }
    if (ex) {
      const op = expIsDefault() ? "1" : "0.55";
      for (let i = 0; i < r.N; i++) {
        s += '<rect class="fv-dotexp" x="' + (f.sx(r.x[i]) - 4).toFixed(1) + '" y="' + (f.sy(EXPERIMENTAL[i]) - 4).toFixed(1) +
          '" width="8" height="8" opacity="' + op + '"><title>Deneysel ' + (i + 1) + ": " + fx(EXPERIMENTAL[i], 1) + " °C</title></rect>";
      }
    }
    ui.profilSvg.innerHTML = s;
    ui.legendProfil.innerHTML = swatch("fv-sw-fvm", "FVM Sayısal (C# Mantığı)") + swatch("fv-sw-ana", "Analitik Çözüm") +
      (ex ? swatch("fv-sw-exp sq", "Deneysel Ölçüm (N=10 CSV)") : "");
    renderHeat();
  }

  function renderHeat() {
    const p = S.p, r = S.res;
    const conv = p.bc === "konveksiyon";
    let mn = Infinity, mx = -Infinity;
    for (let i = 0; i < r.N; i++) {
      if (r.T[i] < mn) mn = r.T[i];
      if (r.T[i] > mx) mx = r.T[i];
    }
    const span = mx - mn;
    const tOf = function (v) { return span < 1e-9 ? 0.5 : (v - mn) / span; };

    const x0 = 46, wBar = 500, y0 = 40, hBar = 58;
    const cw = wBar / r.N;
    let s = "<defs>" +
      '<linearGradient id="fvGrad" x1="0" x2="1" y1="0" y2="0">';
    for (let i = 0; i <= 12; i++) {
      s += '<stop offset="' + (i / 12) + '" stop-color="' + rgb(cmap(i / 12)) + '"/>';
    }
    s += "</linearGradient>" +
      '<pattern id="fvHatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" class="fv-hatch"/></pattern>' +
      '<clipPath id="fvFluidClip"><rect x="554" y="' + (y0 - 8) + '" width="118" height="' + (hBar + 16) + '"/></clipPath></defs>';

    // Sol duvar
    s += '<rect x="14" y="' + y0 + '" width="26" height="' + hBar + '" fill="' + rgb(cmap(tOf(p.TA))) + '" class="fv-wall"/>';
    s += '<rect x="14" y="' + y0 + '" width="26" height="' + hBar + '" fill="url(#fvHatch)" class="fv-wall"/>';
    s += '<text class="fv-heat-lbl" x="14" y="26" text-anchor="start">T_A = ' + p.TA + " °C</text>";

    // Hücreler
    for (let i = 0; i < r.N; i++) {
      const col = cmap(tOf(r.T[i]));
      const cx = x0 + i * cw;
      s += '<rect class="fv-cell" x="' + cx.toFixed(2) + '" y="' + y0 + '" width="' + cw.toFixed(2) + '" height="' + hBar +
        '" fill="' + rgb(col) + '"><title>Hücre ' + (i + 1) + " | x = " + fx(r.x[i], 3) + " m | T = " + fx(r.T[i], 2) + " °C</title></rect>";
      if (r.N <= 20) {
        s += '<text class="fv-cell-n" x="' + (cx + cw / 2).toFixed(1) + '" y="' + (y0 + 22) + '" text-anchor="middle" fill="' + textOn(col) + '">' + (i + 1) + "</text>";
        if (r.N <= 12) {
          s += '<text class="fv-cell-t" x="' + (cx + cw / 2).toFixed(1) + '" y="' + (y0 + 42) + '" text-anchor="middle" fill="' + textOn(col) + '">' + fx(r.T[i], 1) + "</text>";
        }
      }
    }

    // Sağ uç
    if (conv) {
      const tin = Math.max(mn, Math.min(mx, p.Tinf));
      const fc = cmap(tOf(tin));
      s += '<rect x="554" y="' + (y0 - 8) + '" width="118" height="' + (hBar + 16) + '" rx="6" fill="' + rgb(fc) + '" fill-opacity="0.32" class="fv-fluid"/>';
      s += '<g clip-path="url(#fvFluidClip)">';
      for (let row = 0; row < 3; row++) {
        const yy = y0 + 8 + row * 20;
        let d = "M 480 " + yy;
        for (let k = 0; k < 8; k++) d += " q 10 -9 20 0 t 20 0";
        s += '<path class="fv-wave" d="' + d + '" style="animation-delay:' + (row * -0.35) + 's"/>';
      }
      s += "</g>";
      s += '<text class="fv-heat-lbl" x="613" y="26" text-anchor="middle">h, T∞</text>';
      s += '<text class="fv-heat-sub" x="613" y="' + (y0 + hBar + 24) + '" text-anchor="middle">h = ' + grp(p.h) + "</text>";
      s += '<text class="fv-heat-sub" x="613" y="' + (y0 + hBar + 40) + '" text-anchor="middle">T∞ = ' + p.Tinf + " °C</text>";
    } else {
      s += '<rect x="552" y="' + y0 + '" width="26" height="' + hBar + '" fill="' + rgb(cmap(tOf(p.TB))) + '" class="fv-wall"/>';
      s += '<rect x="552" y="' + y0 + '" width="26" height="' + hBar + '" fill="url(#fvHatch)" class="fv-wall"/>';
      s += '<text class="fv-heat-lbl" x="565" y="26" text-anchor="middle">T_B = ' + p.TB + " °C</text>";
    }

    // Renk ölçeği
    const ys = 132;
    s += '<rect x="' + x0 + '" y="' + ys + '" width="' + wBar + '" height="14" fill="url(#fvGrad)" class="fv-wall"/>';
    s += '<text class="fv-heat-sub" x="' + x0 + '" y="' + (ys + 31) + '" text-anchor="start">' + fx(mn, 1) + " °C (min)</text>";
    s += '<text class="fv-heat-sub" x="' + (x0 + wBar / 2) + '" y="' + (ys + 31) + '" text-anchor="middle">' + fx((mn + mx) / 2, 1) + " °C</text>";
    s += '<text class="fv-heat-sub" x="' + (x0 + wBar) + '" y="' + (ys + 31) + '" text-anchor="end">' + fx(mx, 1) + " °C (maks)</text>";
    s += '<text class="fv-heat-sub" x="' + x0 + '" y="' + (y0 + hBar + 18) + '" text-anchor="start">x = 0</text>';
    s += '<text class="fv-heat-sub" x="' + (x0 + wBar) + '" y="' + (y0 + hBar + 18) + '" text-anchor="end">x = 0.50 m</text>';
    ui.heatSvg.innerHTML = s;
  }

  /* ------------------------------------------------ Sekme 2: Gauss-Seidel */
  function histIndex(pp) {
    const M = S.res.snaps.length;
    const e = M > 400 ? 2 : 1;
    return Math.max(0, Math.min(M - 1, Math.floor((M - 1) * Math.pow(pp, e) + 0.5)));
  }

  function renderConv() {
    const p = S.p, r = S.res;
    const snaps = r.snaps;

    // Profil grafiği
    const curve = [];
    for (let i = 0; i <= 60; i++) { const xv = (L * i) / 60; curve.push([xv, analyticAt(p, r, xv)]); }
    let vals = curve.map(function (c) { return c[1]; });
    for (let a = 0; a < snaps.length; a++) {
      const arr = snaps[a].T;
      for (let i = 0; i < arr.length; i++) vals.push(arr[i]);
    }
    const yr = niceRange(vals);
    const xt = [];
    for (let i = 0; i <= 5; i++) xt.push({ v: i * 0.1, t: fx(i * 0.1, 1) });
    const f = frame({
      W: 680, H: 300, pl: 62, pr: 20, pt: 14, pb: 44,
      fx: function (v) { return v / L; },
      fy: function (v) { return (v - yr.y0) / (yr.y1 - yr.y0); },
      xt: xt, yt: yr.ticks.map(function (v) { return { v: v, t: tickLabel(v) }; }),
      xlabel: "Konum x (m)", ylabel: "Sıcaklık T (°C)"
    });
    const fin = [];
    for (let i = 0; i < r.N; i++) fin.push([r.x[i], r.T[i]]);
    let s = f.svg;
    s += '<polyline class="fv-line fv-ana" fill="none" points="' + mono(curve, f.sx, f.sy) + '"/>';
    s += '<polyline class="fv-line fv-fvm fv-dash fv-faint" fill="none" points="' + mono(fin, f.sx, f.sy) + '"/>';
    s += '<polyline class="fv-line fv-iter" id="fvIterLine" fill="none" points=""/>';
    s += '<g id="fvIterDots"></g>';
    ui.convProfSvg.innerHTML = s;
    S.convF = f;

    // Değişim grafiği (log10)
    const ch = r.changes;
    let lmin = 0, lmax = -50;
    for (let i = 0; i < ch.length; i++) {
      const l = Math.log10(Math.max(ch[i], 1e-16));
      if (l < lmin) lmin = l;
      if (l > lmax) lmax = l;
    }
    if (lmin > -6) lmin = -6;
    const ly0 = Math.floor(lmin) - 1, ly1 = Math.ceil(lmax) + 0;
    const yt = [];
    for (let v = ly0; v <= ly1; v++) yt.push({ v: v, t: "1e" + v });
    const total = Math.max(1, r.iter);
    const xs = niceStep(total, 6);
    const xt2 = [];
    for (let v = 0; v <= total + 1e-9; v += xs) xt2.push({ v: v, t: String(Math.round(v)) });
    const g = frame({
      W: 680, H: 250, pl: 62, pr: 20, pt: 14, pb: 44,
      fx: function (v) { return v / total; },
      fy: function (v) { return (v - ly0) / (ly1 - ly0); },
      xt: xt2, yt: yt, xlabel: "İterasyon k", ylabel: "maks. değişim (log10)"
    });
    const stride = Math.max(1, Math.ceil(ch.length / 1200));
    const cp = [];
    for (let i = 0; i < ch.length; i += stride) cp.push([i + 1, Math.log10(Math.max(ch[i], 1e-16))]);
    if ((ch.length - 1) % stride !== 0) cp.push([ch.length, Math.log10(Math.max(ch[ch.length - 1], 1e-16))]);
    let s2 = g.svg;
    s2 += '<line class="fv-tol" x1="62" x2="660" y1="' + g.sy(-6).toFixed(1) + '" y2="' + g.sy(-6).toFixed(1) + '"/>';
    s2 += '<text class="fv-tol-lbl" x="70" y="' + (g.sy(-6) + 17).toFixed(1) + '" text-anchor="start">tolerans = 1e-6</text>';
    s2 += '<polyline class="fv-line fv-fvm" fill="none" points="' + mono(cp, g.sx, g.sy) + '"/>';
    s2 += '<line class="fv-mark" id="fvMarkLine" x1="0" x2="0" y1="14" y2="206"/>';
    s2 += '<circle class="fv-mark-dot" id="fvMarkDot" r="5" cx="-10" cy="-10"/>';
    ui.convChgSvg.innerHTML = s2;
    S.convG = g;

    ui.legendConv.innerHTML = swatch("fv-sw-iter", "Anlık iterasyon profili") +
      swatch("fv-sw-fvm", "Yakınsamış FVM çözümü") + swatch("fv-sw-ana", "Analitik çözüm");
    convFrame();
  }

  function convFrame() {
    const r = S.res;
    if (!r || !S.convF || !ui.convProfSvg.querySelector("#fvIterLine")) return;
    const idx = histIndex(S.anim.p);
    const sn = r.snaps[idx];
    const f = S.convF, g = S.convG;
    const pts = [];
    let dots = "";
    for (let i = 0; i < r.N; i++) {
      pts.push([r.x[i], sn.T[i]]);
      dots += '<circle class="fv-dotiter" cx="' + f.sx(r.x[i]).toFixed(1) + '" cy="' + f.sy(sn.T[i]).toFixed(1) + '" r="3.8"/>';
    }
    ui.convProfSvg.querySelector("#fvIterLine").setAttribute("points", mono(pts, f.sx, f.sy));
    ui.convProfSvg.querySelector("#fvIterDots").innerHTML = dots;

    const k = sn.k;
    const mk = ui.convChgSvg.querySelector("#fvMarkLine");
    const md = ui.convChgSvg.querySelector("#fvMarkDot");
    const mxp = g.sx(k).toFixed(1);
    mk.setAttribute("x1", mxp); mk.setAttribute("x2", mxp);
    let chg = null;
    if (k >= 1) {
      chg = r.changes[k - 1];
      md.setAttribute("cx", mxp);
      md.setAttribute("cy", g.sy(Math.log10(Math.max(chg, 1e-16))).toFixed(1));
    } else {
      md.setAttribute("cx", "-10"); md.setAttribute("cy", "-10");
    }
    ui.counter.innerHTML = "İterasyon: <strong>" + k + "</strong> / " + r.iter +
      " &nbsp;|&nbsp; " + (k === 0 ? "başlangıç tahmini (düz profil)" : "bu adımdaki maks. değişim = <strong>" + sci(chg) + "</strong> °C") +
      (r.converged ? "" : " &nbsp;|&nbsp; <em>üst sınıra ulaşıldı</em>");
    ui.scrub.value = Math.round(S.anim.p * 1000);
    ui.btnPlay.textContent = S.anim.playing ? "⏸ Duraklat" : "▶ Oynat";
  }

  function stopAnim() {
    S.anim.playing = false;
    if (S.anim.raf) cancelAnimationFrame(S.anim.raf);
    S.anim.raf = 0;
    if (ui.btnPlay) ui.btnPlay.textContent = "▶ Oynat";
  }
  function startAnim() {
    if (S.anim.p >= 1) S.anim.p = 0;
    S.anim.playing = true;
    S.anim.last = 0;
    ui.btnPlay.textContent = "⏸ Duraklat";
    S.anim.raf = requestAnimationFrame(tick);
  }
  function tick(ts) {
    const a = S.anim;
    if (!a.playing) return;
    if (S.sub !== "yakinsama" || !visible()) { stopAnim(); return; }
    if (a.last) a.p += (ts - a.last) / 1000 / a.seconds;
    a.last = ts;
    if (a.p >= 1) {
      a.p = 1;
      convFrame();
      stopAnim();
      ui.btnPlay.textContent = "▶ Oynat";
      return;
    }
    convFrame();
    a.raf = requestAnimationFrame(tick);
  }

  /* ----------------------------------------------- Sekme 3: Ağ bağımsızlığı */
  function renderGrid() {
    const p = S.p;
    const tight = { tol: 1e-10, maxIter: 600000 };
    const Ns = GRID_NS.slice();
    if (Ns.indexOf(p.N) < 0) { Ns.push(p.N); Ns.sort(function (a, b) { return a - b; }); }
    const pts = [];
    let allZero = p.q === 0;
    for (let i = 0; i < Ns.length; i++) {
      const rr = solve(Object.assign({}, p, { N: Ns[i] }), tight);
      const e = maxAbsError(rr);
      pts.push({ N: Ns[i], e: e, cur: Ns[i] === p.N });
      if (e < 1e-6) allZero = true;
    }
    const e1 = pts.filter(function (a) { return a.cur; })[0].e;
    const r2 = solve(Object.assign({}, p, { N: 2 * p.N }), tight);
    const e2 = maxAbsError(r2);

    ui.legendGrid.innerHTML = swatch("fv-sw-fvm", "Maks. |FVM − Analitik|") + swatch("fv-sw-ref", "Referans eğim = 2") + swatch("fv-sw-cur", "Seçili N");

    if (allZero) {
      ui.gridSvg.innerHTML = "";
      ui.gridInfo.innerHTML = "<div class=\"fv-note\"><strong>Hata ≈ 0.</strong> q''' = 0 iken çözüm doğrusaldır ve FVM bunu tam verir; " +
        "hata Δx ile küçülmediği için yakınsama mertebesi hesaplanamaz. Isı üretimini artırarak tekrar deneyin.</div>";
      return;
    }

    let emin = Infinity, emax = 0;
    for (let i = 0; i < pts.length; i++) {
      if (pts[i].e < emin) emin = pts[i].e;
      if (pts[i].e > emax) emax = pts[i].e;
    }
    const ly0 = Math.floor(Math.log10(emin) - 0.3), ly1 = Math.ceil(Math.log10(emax) + 0.3);
    const lx0 = Math.log10(3.5), lx1 = Math.log10(70);
    const yt = [];
    for (let v = ly0; v <= ly1; v++) yt.push({ v: v, t: "1e" + v });
    const xtv = [4, 6, 8, 10, 14, 20, 30, 40, 60];
    const xt = xtv.map(function (n) { return { v: n, t: String(n) }; });
    const f = frame({
      W: 680, H: 340, pl: 66, pr: 20, pt: 16, pb: 46,
      fx: function (n) { return (Math.log10(n) - lx0) / (lx1 - lx0); },
      fy: function (v) { return (v - ly0) / (ly1 - ly0); },
      xt: xt, yt: yt, xlabel: "Kontrol hacmi sayısı N (log ölçek)", ylabel: "maks. hata (°C, log)"
    });
    let s = f.svg;
    // Referans eğim-2 çizgisi, seçili noktadan geçer
    const ra = [], rb = [];
    ra[0] = 4; ra[1] = Math.log10(e1) - 2 * (Math.log10(4) - Math.log10(p.N));
    rb[0] = 60; rb[1] = Math.log10(e1) - 2 * (Math.log10(60) - Math.log10(p.N));
    const lp = [];
    for (let i = 0; i < pts.length; i++) lp.push([pts[i].N, Math.log10(pts[i].e)]);
    s += '<polyline class="fv-line fv-fvm" fill="none" points="' + mono(lp, f.sx, f.sy) + '"/>';
    s += '<line class="fv-refline" x1="' + f.sx(ra[0]).toFixed(1) + '" y1="' + f.sy(ra[1]).toFixed(1) + '" x2="' + f.sx(rb[0]).toFixed(1) + '" y2="' + f.sy(rb[1]).toFixed(1) + '"/>';
    for (let i = 0; i < pts.length; i++) {
      const cx = f.sx(pts[i].N).toFixed(1), cy = f.sy(Math.log10(pts[i].e)).toFixed(1);
      s += '<circle class="' + (pts[i].cur ? "fv-pt-cur" : "fv-dotfvm") + '" cx="' + cx + '" cy="' + cy + '" r="' + (pts[i].cur ? 7.5 : 4.5) +
        '"><title>N = ' + pts[i].N + " | hata = " + sci(pts[i].e) + " °C</title></circle>";
    }
    ui.gridSvg.innerHTML = s;

    // Gözlemlenen mertebe
    let info = "";
    if (e2 < 1e-6 || e1 < 1e-6) {
      info += '<div class="fv-note">Hata sayısal sıfıra çok yakın; mertebe hesaplanamıyor.</div>';
    } else {
      const pObs = Math.log(e1 / e2) / Math.log(2);
      info += '<div class="fv-order">Gözlenen mertebe: <strong>p = ln(e<sub>N</sub> / e<sub>2N</sub>) / ln 2 = ln(' + fx(e1, 4) + " / " + fx(e2, 4) +
        ") / ln 2 = " + fx(pObs, 2) + "</strong> &nbsp;(N = " + p.N + " → " + 2 * p.N + ")</div>";
    }
    info += '<p class="fv-explain">N iki katına çıkınca Δx yarıya iner ve hata yaklaşık <strong>4 kat</strong> azalır: ' +
      "hata ∝ Δx² → <strong>2. mertebeden</strong> doğruluk. Log-log grafikte bu, eğimi −2 olan bir doğru olarak görünür. " +
      "Sabit sıcaklıkta hata her hücrede q·Δx²/(8k) kadardır. " +
      "Bu grafikte Gauss-Seidel toleransı 1e-10'a sıkılaştırılmıştır; böylece görülen hata yalnızca ayrıklaştırma hatasıdır.</p>";
    ui.gridInfo.innerHTML = info;
  }

  /* ---------------------------------------------------------- Sekme yönetimi */
  function renderSub(name) {
    if (!S.dirty[name]) return;
    if (name === "profil") renderProfile();
    else if (name === "yakinsama") renderConv();
    else if (name === "ag") renderGrid();
    S.dirty[name] = false;
  }

  function setSub(name) {
    if (name !== S.sub) stopAnim();
    S.sub = name;
    const tabs = root.querySelectorAll(".fv-subtab");
    for (let i = 0; i < tabs.length; i++) {
      const on = tabs[i].getAttribute("data-sub") === name;
      tabs[i].classList.toggle("fv-subtab-on", on);
      tabs[i].setAttribute("aria-selected", String(on));
    }
    const panes = root.querySelectorAll(".fv-pane");
    for (let i = 0; i < panes.length; i++) panes[i].hidden = panes[i].getAttribute("data-pane") !== name;
    renderSub(name);
  }

  /* ---------------------------------------------------------------- Olaylar */
  function readSliders() {
    const p = S.p;
    p.N = parseInt(ui.sN.value, 10);
    p.q = parseFloat(ui.sQ.value);
    p.TA = parseFloat(ui.sTA.value);
    p.TB = parseFloat(ui.sTB.value);
    p.h = sliderToH(parseFloat(ui.sH.value));
    p.Tinf = parseFloat(ui.sTinf.value);
  }
  function onInput() { readSliders(); syncLabels(); recompute(); }

  function setBoundary(b) {
    if (b !== "sabit" && b !== "konveksiyon") return;
    S.p.bc = b;
    syncLabels();
    recompute();
  }
  function reset() {
    S.p = Object.assign({}, DEFAULTS);
    syncControls();
    recompute();
  }
  function getState() {
    const r = S.res;
    return {
      N: S.p.N, q: S.p.q, TA: S.p.TA, TB: S.p.TB, h: S.p.h, Tinf: S.p.Tinf,
      boundary: S.p.bc,
      iterations: r ? r.iter : null,
      maxError: r ? maxAbsError(r) : null,
      rmse: S.cor ? S.cor.rmse : null,
      r2: S.cor ? S.cor.r2 : null,
      T: r ? r.T.slice() : null,
      Tanalytic: r ? r.Tana.slice() : null
    };
  }

  function bind() {
    [ui.sN, ui.sQ, ui.sTA, ui.sTB, ui.sH, ui.sTinf].forEach(function (el) {
      el.addEventListener("input", onInput);
    });
    ui.bcSabit.addEventListener("click", function () { setBoundary("sabit"); });
    ui.bcKonv.addEventListener("click", function () { setBoundary("konveksiyon"); });
    ui.btnReset.addEventListener("click", reset);
    root.querySelectorAll(".fv-subtab").forEach(function (b) {
      b.addEventListener("click", function () { setSub(b.getAttribute("data-sub")); });
    });
    ui.btnPlay.addEventListener("click", function () {
      if (S.anim.playing) stopAnim(); else startAnim();
      convFrame();
    });
    ui.btnRewind.addEventListener("click", function () {
      stopAnim(); S.anim.p = 0; convFrame();
    });
    ui.speed.addEventListener("change", function () { S.anim.seconds = parseFloat(ui.speed.value); });
    ui.scrub.addEventListener("input", function () {
      stopAnim();
      S.anim.p = parseInt(ui.scrub.value, 10) / 1000;
      convFrame();
    });
    document.addEventListener("visibilitychange", function () { if (document.hidden) stopAnim(); });
  }

  function init() {
    root = document.getElementById("fvmRoot");
    if (!root) return;
    buildShell();
    bind();
    syncControls();
    recompute();
    setSub("profil");
  }

  window.FvmDemo = { reset: reset, setBoundary: setBoundary, getState: getState, _solve: solve };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
