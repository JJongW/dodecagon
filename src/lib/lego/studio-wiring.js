/* studio-wiring.js — wires the rendered DOM controls, labels, timeline
   & direction to the engine. Ported from the design prototype's app.js.
   Exposes mountStudio() -> cleanup(). Must run client-side after the
   shell markup (matching index.html ids) is mounted. */
import { ICON } from "./icons";
import { SimEngine } from "./engine";
import { defaultLayout } from "./layout";
import { ADMIN_PARAMS } from "./personas";

export function mountStudio(layout = defaultLayout) {
  const $ = (id) => document.getElementById(id);

  // inject icons into [data-i]
  function paintIcons() {
    document.querySelectorAll("[data-i]").forEach((el) => {
      if (el.dataset.painted) return;
      const name = el.dataset.i;
      if (ICON(name)) {
        el.innerHTML = ICON(name);
        el.dataset.painted = "1";
      }
    });
  }
  paintIcons();
  $("ctrlIco").innerHTML = ICON("sliders");

  const canvas = $("scene");
  const SIM = SimEngine(canvas, layout);

  // ---------- visitor count (log slider 1k..200k) ----------
  function sliderToVisitors(v) {
    // 0..100 -> log
    const t = v / 100;
    const lo = Math.log(1000),
      hi = Math.log(200000);
    return Math.round(Math.exp(lo + (hi - lo) * t) / 1000) * 1000;
  }
  function visitorsToSlider(n) {
    const lo = Math.log(1000),
      hi = Math.log(200000);
    return ((Math.log(n) - lo) / (hi - lo)) * 100;
  }
  const fmt = (n) => (n >= 1000 ? n / 1000 + "k" : n);
  const fmtC = (n) => n.toLocaleString("en-US");

  const visRange = $("visRange");
  const visVal = $("visVal");
  const visFill = $("visFill");
  function applyVisitors() {
    const n = sliderToVisitors(+visRange.value);
    SIM.setParam("visitors", n);
    visVal.textContent = fmtC(n);
    visFill.style.width = visRange.value + "%";
    $("donutN").textContent = fmt(n);
    $("legScale").textContent =
      "≈" +
      Math.max(
        1,
        Math.round(n / Math.min(340, Math.max(36, Math.round(n / 620)))),
      ) +
      "명/점";
  }
  visRange.addEventListener("input", applyVisitors);
  visRange.value = visitorsToSlider(100000);
  applyVisitors();

  // ---------- composition list + donut (live overview of persona shares) ----------
  const compList = $("compList");
  function shareTotal() {
    return SIM.vtypes.reduce((s, t) => s + Math.max(0, t.share || 0), 0);
  }
  function refreshComposition() {
    const total = shareTotal() || 1;
    let acc = 0;
    const stops = [];
    compList.innerHTML = "";
    SIM.vtypes.forEach((t) => {
      const pct = (Math.max(0, t.share || 0) / total) * 100;
      const row = document.createElement("div");
      row.className = "comp-row";
      row.innerHTML = `<span class="sw" style="background:${t.color}"></span><span class="nm">${t.name}</span><span class="pc">${Math.round(pct)}%</span>`;
      compList.appendChild(row);
      stops.push(`${t.color} ${acc.toFixed(2)}% ${(acc + pct).toFixed(2)}%`);
      acc += pct;
    });
    $("donut").style.background = `conic-gradient(${stops.join(",")})`;
  }
  refreshComposition();

  // ---------- attraction rows ----------
  const attrList = $("attrList");
  SIM.zones.forEach((z) => {
    const wrap = document.createElement("div");
    const row = document.createElement("div");
    row.className = "attr-row";
    row.dataset.zone = z.id;
    row.innerHTML = `<span class="sw" style="background:${z.plate}"></span><span class="nm">${z.name}</span><span class="sc" id="sc-${z.id}">${z.attraction.toFixed(1)}</span>`;
    const detail = document.createElement("div");
    detail.className = "attr-detail";
    detail.innerHTML = `<div class="range-wrap"><div class="range-fill" id="af-${z.id}"></div><input type="range" min="0" max="100" value="${z.attraction * 10}" id="ar-${z.id}" /></div>
      <div class="ticks"><span>낮음</span><span id="ad-${z.id}">실시간 밀도 —</span><span>높음</span></div>`;
    wrap.appendChild(row);
    wrap.appendChild(detail);
    attrList.appendChild(wrap);

    row.addEventListener("click", () => selectZone(z.id));
    const ar = detail.querySelector("input");
    ar.addEventListener("input", () => {
      const val = +ar.value / 10;
      SIM.setAttraction(z.id, val);
      $("sc-" + z.id).textContent = val.toFixed(1);
      $("af-" + z.id).style.width = ar.value + "%";
    });
    ar.addEventListener("pointerdown", (e) => e.stopPropagation());
    requestAnimationFrame(() => {
      const af = $("af-" + z.id);
      if (af) af.style.width = ar.value + "%";
    });
  });
  let selected = null;
  function selectZone(id) {
    selected = selected === id ? null : id;
    SIM.selectZone(selected);
    document
      .querySelectorAll(".attr-row")
      .forEach((r) => r.classList.toggle("sel", r.dataset.zone === selected));
    document
      .querySelectorAll(".zonetag")
      .forEach((t) => t.classList.toggle("sel", t.dataset.zone === selected));
  }

  // ---------- persona admin (composition % + core behaviour params) ----------
  // Each persona row expands to reveal its share slider and the editable core
  // parameters that actually drive movement (walk speed, dwell, congestion
  // avoidance, discovery, wander). Edits hit the live persona object so the
  // engine's next decision reflects them immediately.
  const personaList = $("personaList");
  let openPersona = null;
  const fillPct = (inp) =>
    ((+inp.value - +inp.min) / (+inp.max - +inp.min || 1)) * 100;
  function fmtParam(v, sp) {
    if (!sp) return String(v);
    const n =
      sp.step >= 1
        ? String(Math.round(v))
        : (+v).toFixed(sp.step < 0.1 ? 2 : 1);
    return sp.unit ? `${n}<span class="u">${sp.unit}</span>` : n;
  }
  if (personaList) {
    SIM.vtypes.forEach((p) => {
      const wrap = document.createElement("div");
      const row = document.createElement("div");
      row.className = "persona-row";
      row.dataset.persona = p.id;
      row.innerHTML = `<span class="sw" style="background:${p.color}"></span><span class="nm">${p.name}</span><span class="sc" id="psc-${p.id}">${Math.round(p.share)}%</span>`;
      const detail = document.createElement("div");
      detail.className = "persona-detail";
      let html = `<p class="persona-blurb">${p.blurb}</p>`;
      html += `<p class="persona-sig"><b>동선</b> ${p.signature}</p>`;
      html += `<div class="field">
        <div class="field-top"><label>구성 비중 (가중치)</label><span class="val" id="pshv-${p.id}">${Math.round(p.share)}<span class="u">%</span></span></div>
        <div class="range-wrap"><div class="range-fill" id="pshf-${p.id}"></div><input type="range" min="0" max="60" step="1" value="${p.share}" data-pk="__share" /></div>
      </div>`;
      ADMIN_PARAMS.forEach((sp) => {
        const v = p.behavior[sp.key];
        html += `<div class="field">
          <div class="field-top"><label>${sp.label}</label><span class="val" id="ppv-${p.id}-${sp.key}">${fmtParam(v, sp)}</span></div>
          <div class="range-wrap"><div class="range-fill" id="ppf-${p.id}-${sp.key}"></div><input type="range" min="${sp.min}" max="${sp.max}" step="${sp.step}" value="${v}" data-pk="${sp.key}" /></div>
        </div>`;
      });
      detail.innerHTML = html;
      wrap.appendChild(row);
      wrap.appendChild(detail);
      personaList.appendChild(wrap);

      row.addEventListener("click", () => {
        openPersona = openPersona === p.id ? null : p.id;
        document
          .querySelectorAll(".persona-row")
          .forEach((r) =>
            r.classList.toggle("sel", r.dataset.persona === openPersona),
          );
      });

      detail.querySelectorAll("input[type=range]").forEach((inp) => {
        inp.addEventListener("pointerdown", (e) => e.stopPropagation());
        const key = inp.dataset.pk;
        const sp = ADMIN_PARAMS.find((s) => s.key === key);
        inp.addEventListener("input", () => {
          if (key === "__share") {
            const val = +inp.value;
            SIM.setPersonaShare(p.id, val);
            $("pshv-" + p.id).innerHTML =
              Math.round(val) + '<span class="u">%</span>';
            $("pshf-" + p.id).style.width = fillPct(inp) + "%";
            $("psc-" + p.id).textContent = Math.round(val) + "%";
            refreshComposition();
          } else {
            const val = +inp.value;
            SIM.setPersonaParam(p.id, key, val);
            $("ppv-" + p.id + "-" + key).innerHTML = fmtParam(val, sp);
            $("ppf-" + p.id + "-" + key).style.width = fillPct(inp) + "%";
          }
        });
      });
      requestAnimationFrame(() => {
        detail.querySelectorAll("input[type=range]").forEach((inp) => {
          const fillId =
            inp.dataset.pk === "__share"
              ? "pshf-" + p.id
              : "ppf-" + p.id + "-" + inp.dataset.pk;
          const f = $(fillId);
          if (f) f.style.width = fillPct(inp) + "%";
        });
      });
    });
  }

  // ---------- AI + threshold ----------
  const aiToggle = $("aiToggle");
  const aiBadge = $("aiBadge");
  aiToggle.addEventListener("change", () => {
    SIM.setParam("ai", aiToggle.checked);
    aiBadge.className = "badge " + (aiToggle.checked ? "on" : "off");
    aiBadge.innerHTML = `<span class="d"></span>AI ${aiToggle.checked ? "켜짐" : "꺼짐"}`;
  });
  const thrRange = $("thrRange"),
    thrVal = $("thrVal"),
    thrFill = $("thrFill");
  function applyThr() {
    const v = +thrRange.value / 100;
    SIM.setParam("threshold", v);
    thrVal.textContent = v.toFixed(2);
    thrFill.style.width = ((+thrRange.value - 30) / 68) * 100 + "%";
  }
  thrRange.addEventListener("input", applyThr);
  applyThr();

  // ---------- camera tilt (side ↔ top-down) ----------
  const tiltRange = $("tiltRange"),
    tiltFill = $("tiltFill"),
    tiltVal = $("tiltVal");
  function applyTilt() {
    const t = +tiltRange.value / 100;
    SIM.setTilt(t);
    tiltFill.style.width = tiltRange.value + "%";
    tiltVal.textContent =
      t > 0.66 ? "탑다운" : t > 0.33 ? "비스듬히" : "사이드";
  }
  tiltRange.addEventListener("input", applyTilt);
  applyTilt();

  // ---------- visualization layers ----------
  const labels = $("labels");
  const layerMap = {
    lyVisitors: "visitors",
    lyHeatmap: "heatmap",
    lyPaths: "paths",
    lyLabels: "labels",
  };
  Object.keys(layerMap).forEach((id) => {
    $(id).addEventListener("change", (e) => {
      SIM.setLayer(layerMap[id], e.target.checked);
      if (layerMap[id] === "labels")
        labels.style.display = e.target.checked ? "" : "none";
    });
  });
  const densSeg = $("densSeg");
  function setDens(m) {
    SIM.setDensityMode(m);
    densSeg
      .querySelectorAll("button")
      .forEach((b) => b.classList.toggle("on", b.dataset.m === m));
  }
  densSeg
    .querySelectorAll("button")
    .forEach((b) => b.addEventListener("click", () => setDens(b.dataset.m)));

  // ---------- transport / speed ----------
  function syncPlay() {
    const p = SIM.isPlaying();
    $("hPlay").innerHTML = ICON(p ? "pause" : "play");
    $("tPlay").innerHTML = ICON(p ? "pause" : "play");
  }
  $("hPlay").addEventListener("click", () => {
    SIM.toggle();
    syncPlay();
  });
  $("tPlay").addEventListener("click", () => {
    SIM.toggle();
    syncPlay();
  });
  $("hStep").addEventListener("click", () => {
    SIM.pause();
    syncPlay();
    for (let i = 0; i < 6; i++) SIM.step();
  });
  const speeds = $("speeds");
  speeds.querySelectorAll("button").forEach((b) =>
    b.addEventListener("click", () => {
      speeds
        .querySelectorAll("button")
        .forEach((x) => x.classList.remove("on"));
      b.classList.add("on");
      SIM.setParam("speed", +b.dataset.s);
    }),
  );
  $("resetBtn").addEventListener("click", () => {
    SIM.reset();
  });

  // ---------- view controls ----------
  $("zIn").addEventListener("click", () => SIM.zoomIn());
  $("zOut").addEventListener("click", () => SIM.zoomOut());
  $("zCenter").addEventListener("click", () => SIM.recenter());

  // pan + wheel zoom + click-select
  let dragging = false,
    moved = false,
    lx = 0,
    ly = 0;
  const onPointerDown = (e) => {
    dragging = true;
    moved = false;
    lx = e.clientX;
    ly = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e) => {
    if (!dragging) return;
    const dx = e.clientX - lx,
      dy = e.clientY - ly;
    if (Math.abs(dx) + Math.abs(dy) > 3) moved = true;
    SIM.pan(dx, dy);
    lx = e.clientX;
    ly = e.clientY;
  };
  const onPointerUp = (e) => {
    dragging = false;
    if (!moved) {
      if (selected) selectZone(selected);
    }
    canvas.releasePointerCapture && canvas.releasePointerCapture(e.pointerId);
  };
  const onWheel = (e) => {
    e.preventDefault();
    SIM.setZoomWheel(e.deltaY);
  };
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("wheel", onWheel, { passive: false });

  // ---------- scrub ----------
  const scrub = $("scrub"),
    scrubFill = $("scrubFill"),
    scrubHead = $("scrubHead");
  let scrubbing = false;
  function scrubTo(clientX) {
    const r = scrub.getBoundingClientRect();
    const t = Math.max(0, Math.min(1, (clientX - r.left) / r.width));
    SIM.setScrub(t);
  }
  scrub.addEventListener("pointerdown", (e) => {
    scrubbing = true;
    scrubTo(e.clientX);
    scrub.setPointerCapture(e.pointerId);
  });
  scrub.addEventListener("pointermove", (e) => {
    if (scrubbing) scrubTo(e.clientX);
  });
  scrub.addEventListener("pointerup", () => {
    scrubbing = false;
  });

  // sparkline bars
  const sparkEl = $("spark");
  const sparkBars = [];
  for (let i = 0; i < 48; i++) {
    const b = document.createElement("i");
    b.style.background = "#3FB950";
    sparkEl.appendChild(b);
    sparkBars.push(b);
  }

  // ---------- labels overlay ----------
  const zoneTags = {},
    gateTags = {};
  SIM.zones.forEach((z) => {
    const t = document.createElement("div");
    t.className = "zonetag";
    t.dataset.zone = z.id;
    t.innerHTML = `<span class="dotc" style="background:${z.plate}"></span>${z.name}`;
    t.addEventListener("click", (e) => {
      e.stopPropagation();
      selectZone(z.id);
    });
    labels.appendChild(t);
    zoneTags[z.id] = t;
  });
  SIM.gates.forEach((g) => {
    const t = document.createElement("div");
    t.className = "gatetag";
    t.textContent = g.name;
    labels.appendChild(t);
    gateTags[g.id] = t;
  });
  function placeLabels() {
    SIM.zones.forEach((z) => {
      const c = SIM.zoneCenter(z.id);
      const p = SIM.labelPos(c[0], c[1], 0.8);
      const t = zoneTags[z.id];
      t.style.left = p.x + "px";
      t.style.top = p.y + "px";
    });
    SIM.gates.forEach((g) => {
      const c = SIM.gateCenter(g);
      const p = SIM.labelPos(c[0], c[1], 0.5);
      const t = gateTags[g.id];
      t.style.left = p.x + "px";
      t.style.top = p.y + "px";
    });
  }

  // ---------- keyboard: space toggles play ----------
  const onKey = (e) => {
    if (e.key === " ") {
      e.preventDefault();
      SIM.toggle();
      syncPlay();
    }
  };
  window.addEventListener("keydown", onKey);

  // ---------- analytics view (time-of-day occupancy dashboard) ----------
  const analyticsEl = $("analytics");
  const navWorld = document.querySelector('.nav-btn[data-i="world"]');
  const navChart = document.querySelector('.nav-btn[data-i="chart"]');
  let view = "world";
  let chartMode = "line"; // 'line' | 'stack'
  const TOP_N = 5; // line mode: emphasise the N busiest zones by default
  let topIds = new Set();
  function congHexA(v) {
    return v < 0.45
      ? "#3FB950"
      : v < 0.7
        ? "#E3B341"
        : v < 0.9
          ? "#F0883E"
          : "#F85149";
  }
  // distinct, saturated palette for chart lines / legend / cards (by zone index)
  const ZCOLORS = [
    "#3B5BDB",
    "#7048E8",
    "#0CA678",
    "#E8590C",
    "#1098AD",
    "#E03131",
    "#F59F00",
    "#9C36B5",
    "#1864AB",
    "#C2255C",
  ];
  const fmtHour = (h) => {
    const hh = Math.floor(h);
    const mm = Math.round((h - hh) * 60);
    return String(hh).padStart(2, "0") + ":" + String(mm).padStart(2, "0");
  };
  const fmtPeople = (n) =>
    n >= 1000
      ? (n / 1000).toFixed(n >= 10000 ? 0 : 1) + "k"
      : Math.round(n).toString();

  function renderAnalytics() {
    const A = SIM.getAnalytics();
    const done = SIM.isDayComplete();
    // ---- multi-line occupancy chart (SVG, viewBox space) ----
    const Wd = 1000,
      Hd = 280,
      padL = 8,
      padR = 8,
      padT = 14,
      padB = 22;
    const xAt = (b) =>
      padL + (Wd - padL - padR) * (A.NB <= 1 ? 0 : b / (A.NB - 1));
    const stack = chartMode === "stack";
    const gmax = stack ? Math.max(1, ...A.total) : A.maxOcc;
    topIds = new Set(
      A.zones
        .map((z) => ({ id: z.id, peak: z.peak }))
        .sort((a, b) => b.peak - a.peak)
        .slice(0, TOP_N)
        .map((r) => r.id),
    );
    const yAt = (v) => Hd - padB - (Hd - padT - padB) * (v / gmax);
    const gridY = [0, 0.25, 0.5, 0.75, 1]
      .map((f) => {
        const y = yAt(gmax * f);
        return (
          `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${Wd - padR}" y2="${y.toFixed(1)}" stroke="rgba(16,24,40,.07)" stroke-width="1"/>` +
          `<text x="${padL}" y="${(y - 3).toFixed(1)}" fill="#717A86" font-size="11" font-family="JetBrains Mono,monospace">${fmtPeople(gmax * f)}</text>`
        );
      })
      .join("");
    const hourTicks = A.buckets
      .map((h, b) =>
        b % 4 === 0 || b === A.NB - 1
          ? `<text x="${xAt(b).toFixed(1)}" y="${Hd - 6}" fill="#717A86" font-size="11" text-anchor="middle" font-family="JetBrains Mono,monospace">${fmtHour(h)}</text>`
          : "",
      )
      .join("");
    const dOf = (arr) => {
      let d = "";
      arr.forEach((v, b) => {
        d +=
          (b === 0 ? "M" : "L") +
          xAt(b).toFixed(1) +
          " " +
          yAt(v).toFixed(1) +
          " ";
      });
      return d;
    };
    let chartBody = "";
    if (stack) {
      // stacked areas (cumulative bottom → top); the stack top equals the total
      const cum = new Array(A.NB).fill(0);
      chartBody = A.zones
        .map((z, i) => {
          const lower = A.buckets.map((_, b) => cum[b]);
          z.occ.forEach((v, b) => (cum[b] += v));
          let top = "",
            bot = "";
          A.buckets.forEach(
            (_, b) =>
              (top +=
                (b === 0 ? "M" : "L") +
                xAt(b).toFixed(1) +
                " " +
                yAt(cum[b]).toFixed(1) +
                " "),
          );
          for (let b = A.NB - 1; b >= 0; b--)
            bot +=
              "L" + xAt(b).toFixed(1) + " " + yAt(lower[b]).toFixed(1) + " ";
          return `<path class="an-band" data-zone="${z.id}" d="${top}${bot}Z" fill="${ZCOLORS[i % ZCOLORS.length]}" stroke="#fff" stroke-width="0.5" pointer-events="fill" opacity=".88"/>`;
        })
        .join("");
    } else {
      const lines = A.zones
        .map(
          (z, i) =>
            `<path class="an-line" data-zone="${z.id}" d="${dOf(z.occ)}" fill="none" stroke="${ZCOLORS[i % ZCOLORS.length]}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" opacity="${topIds.has(z.id) ? 1 : 0.22}"/>`,
        )
        .join("");
      const hits = A.zones
        .map(
          (z) =>
            `<path class="an-hit" data-zone="${z.id}" d="${dOf(z.occ)}" fill="none" stroke="transparent" stroke-width="14" pointer-events="stroke"/>`,
        )
        .join("");
      const totalLine = `<path class="an-line-total" d="${dOf(A.total)}" fill="none" stroke="#19B3C7" stroke-width="1.5" stroke-dasharray="4 4" opacity=".5"/>`;
      chartBody = lines + totalLine + hits;
    }
    const legend =
      A.zones
        .map(
          (z, i) =>
            `<span class="an-leg" data-zone="${z.id}"><span class="sw" style="background:${ZCOLORS[i % ZCOLORS.length]}"></span>${z.name}</span>`,
        )
        .join("") +
      `<span class="an-leg" data-total="1"><span class="sw" style="background:#19B3C7"></span>전체</span>`;
    // ---- per-zone summary cards ----
    const cards = A.zones
      .map((z, i) => {
        const col = ZCOLORS[i % ZCOLORS.length];
        const congPct = Math.round(z.peakCong * 100); // 최고 혼잡도 (0–100%)
        const sw = 120,
          sh = 30;
        const sx = (b) => sw * (A.NB <= 1 ? 0 : b / (A.NB - 1));
        const sy = (v) => sh - (sh - 3) * (v / (z.peak || 1));
        let dd = "";
        z.occ.forEach((v, b) => {
          dd +=
            (b === 0 ? "M" : "L") +
            sx(b).toFixed(1) +
            " " +
            sy(v).toFixed(1) +
            " ";
        });
        const spark = `<svg class="an-spark" viewBox="0 0 ${sw} ${sh}" preserveAspectRatio="none"><path d="${dd}" fill="none" stroke="${col}" stroke-width="2"/></svg>`;
        return `<div class="an-card" data-zone="${z.id}">
        <div class="an-card-h"><span class="dotc" style="background:${col}"></span>${z.name}</div>
        ${spark}
        <div class="an-metrics">
          <div class="m"><b>${fmtPeople(z.peak)}</b><small>최고 · ${fmtHour(z.peakHour)}</small></div>
          <div class="m"><b>${fmtPeople(z.avg)}</b><small>평균 인원</small></div>
          <div class="m"><b style="color:${congHexA(z.peakCong)}">${congPct}%</b><small>최고 혼잡도</small></div>
        </div>
      </div>`;
      })
      .join("");
    const dayNote = done
      ? `${A.day}일차 종료 · 10:00–19:00`
      : `${A.day}일차 · 진행 중`;
    analyticsEl.innerHTML = `
      <div class="an-head">
        <div>
          <div class="an-title">구역별 점유 분석</div>
          <div class="an-sub">${dayNote} · ${A.daysCompleted}일치 누적 · 라인을 클릭하거나 올려보세요</div>
        </div>
        <div class="an-actions">
          ${done ? `<button class="btn pri" id="anNextDay"><span data-i="play" style="display:grid"></span>${A.day + 1}일차 이어가기</button>` : ""}
          <button class="btn" id="anBackWorld">시뮬레이션으로</button>
        </div>
      </div>
      <div class="an-chart-card">
        <div class="an-chart-h">
          <span>시간대별 구역 방문객</span>
          <div class="an-seg" id="anMode"><button data-m="line" class="${stack ? "" : "on"}">라인</button><button data-m="stack" class="${stack ? "on" : ""}">누적</button></div>
          <div class="an-legend">${legend}</div>
        </div>
        <svg class="an-chart" viewBox="0 0 ${Wd} ${Hd}" preserveAspectRatio="none">${gridY}${hourTicks}${chartBody}</svg>
      </div>
      <div class="an-grid">${cards}</div>
    `;
    // paint icons inside freshly-built markup, wire buttons
    paintIcons();
    const nd = $("anNextDay");
    if (nd)
      nd.addEventListener("click", () => {
        SIM.nextDay();
        showView("world");
        syncPlay();
      });
    const bw = $("anBackWorld");
    if (bw) bw.addEventListener("click", () => showView("world"));

    // ---- interactivity: focus a zone (hover/select), with a value tooltip ----
    const byZone = {};
    A.zones.forEach((z, i) => (byZone[z.id] = { z, i }));
    const tip = document.createElement("div");
    tip.className = "an-tip";
    analyticsEl.appendChild(tip);
    function applyFocus(id) {
      analyticsEl.querySelectorAll(".an-line").forEach((p) => {
        const zid = p.dataset.zone;
        // no focus → emphasise the top-N busiest, fade the rest
        p.style.opacity = id
          ? zid === id
            ? "1"
            : "0.08"
          : topIds.has(zid)
            ? "1"
            : "0.22";
        p.style.strokeWidth = id && zid === id ? "3.6" : "2.4";
      });
      analyticsEl.querySelectorAll(".an-band").forEach((p) => {
        const zid = p.dataset.zone;
        p.style.opacity = !id ? "0.88" : zid === id ? "1" : "0.18";
      });
      const tl = analyticsEl.querySelector(".an-line-total");
      if (tl) tl.style.opacity = id ? "0.07" : "0.5";
      analyticsEl
        .querySelectorAll(".an-leg[data-zone]")
        .forEach(
          (l) =>
            (l.style.opacity = !id || l.dataset.zone === id ? "1" : "0.35"),
        );
      analyticsEl
        .querySelectorAll(".an-card")
        .forEach((c) =>
          c.classList.toggle("sel", !!id && c.dataset.zone === id),
        );
    }
    function showTip(id) {
      const e = byZone[id];
      if (!e) return;
      const col = ZCOLORS[e.i % ZCOLORS.length];
      const z = e.z;
      tip.innerHTML = `<b><span class="sw" style="background:${col}"></span>${z.name}</b>
        <span>최고 ${fmtPeople(z.peak)} · ${fmtHour(z.peakHour)}</span>
        <span>평균 ${fmtPeople(z.avg)}</span>
        <span>최고 혼잡 ${Math.round(z.peakCong * 100)}%</span>`;
      tip.style.display = "block";
    }
    analyticsEl.addEventListener("mousemove", (e) => {
      if (tip.style.display === "block") {
        tip.style.left = e.clientX + 14 + "px";
        tip.style.top = e.clientY + 16 + "px";
      }
    });
    analyticsEl
      .querySelectorAll(".an-hit, .an-band, .an-leg[data-zone], .an-card")
      .forEach((el) => {
        const id = el.dataset.zone;
        el.addEventListener("mouseenter", () => {
          applyFocus(id);
          showTip(id);
        });
        el.addEventListener("mouseleave", () => {
          applyFocus(SIM.getSelected());
          tip.style.display = "none";
        });
        el.addEventListener("click", () => {
          selectZone(id);
          applyFocus(SIM.getSelected());
        });
      });
    // line/stack mode toggle
    analyticsEl.querySelectorAll("#anMode button").forEach((b) =>
      b.addEventListener("click", () => {
        chartMode = b.dataset.m;
        renderAnalytics();
      }),
    );
    // keep any persistent selection emphasised across re-renders
    applyFocus(SIM.getSelected());
  }

  function showView(v) {
    view = v;
    const an = v === "analytics";
    analyticsEl.classList.toggle("hide", !an);
    [navWorld, navChart].forEach((b) => b && b.classList.remove("active"));
    const target = an ? navChart : navWorld;
    if (target) target.classList.add("active");
    if (an) renderAnalytics();
  }
  if (navWorld) navWorld.addEventListener("click", () => showView("world"));
  if (navChart) navChart.addEventListener("click", () => showView("analytics"));

  // ---------- flows: toggle the movement-paths overlay ----------
  const navFlows = $("navFlows");
  const lyPaths = $("lyPaths");
  function setPaths(on) {
    SIM.setLayer("paths", on);
    if (lyPaths) lyPaths.checked = on;
    if (navFlows) navFlows.classList.toggle("tgl-on", on);
  }
  if (navFlows)
    navFlows.addEventListener("click", () =>
      setPaths(!(lyPaths && lyPaths.checked)),
    );
  // keep the nav in sync if the user flips the panel checkbox instead
  if (lyPaths)
    lyPaths.addEventListener("change", () => {
      if (navFlows) navFlows.classList.toggle("tgl-on", lyPaths.checked);
    });

  // ---------- alerts: live list of zones over the congestion threshold ----------
  const navAlerts = $("navAlerts");
  const alertsEl = $("alerts");
  let alertsOpen = false;
  function alertZones() {
    const thr = SIM.params.threshold;
    return SIM.zones
      .map((z) => ({ z, d: SIM.densityAtZone(z.id) }))
      .filter((o) => o.d >= thr)
      .sort((a, b) => b.d - a.d);
  }
  function renderAlerts() {
    const list = alertZones();
    const body = list.length
      ? list
          .map((o) => {
            const lvl = o.d >= 0.9 ? "심각" : o.d >= 0.7 ? "높음" : "주의";
            return `<div class="al-row"><span class="al-dot" style="background:${congHexA(o.d)}"></span><span class="al-nm">${o.z.name}</span><span class="al-v" style="color:${congHexA(o.d)}">${o.d.toFixed(2)}</span><span class="al-lvl">${lvl}</span></div>`;
          })
          .join("")
      : `<div class="al-empty">혼잡 알림 없음 — 모든 구역이 임계값 아래입니다.</div>`;
    alertsEl.innerHTML = `<h4>혼잡 알림<span class="al-thr">≥ ${SIM.params.threshold.toFixed(2)}</span></h4>${body}`;
  }
  function setAlertsOpen(on) {
    alertsOpen = on;
    alertsEl.classList.toggle("hide", !on);
    if (navAlerts) navAlerts.classList.toggle("tgl-on", on);
    if (on) renderAlerts();
  }
  if (navAlerts)
    navAlerts.addEventListener("click", () => setAlertsOpen(!alertsOpen));
  let alertBadge = null;
  if (navAlerts) {
    alertBadge = document.createElement("span");
    alertBadge.className = "nav-badge hide";
    navAlerts.appendChild(alertBadge);
  }

  // ---------- per-frame UI sync ----------
  const sTotal = $("sTotal"),
    sAvg = $("sAvg"),
    sMax = $("sMax"),
    sInt = $("sInt");
  const topTotal = $("topTotal"),
    hClock = $("hClock");
  function congClass(v) {
    return v < 0.45 ? "good" : v < 0.7 ? "" : v < 0.9 ? "warn" : "bad";
  }
  function congHex(v) {
    return v < 0.45
      ? "#3FB950"
      : v < 0.7
        ? "#E3B341"
        : v < 0.9
          ? "#F0883E"
          : "#F85149";
  }
  const dayPill = $("dayPill");
  let lastDayComplete = false;
  let frame = 0;
  SIM.onTick(() => {
    placeLabels();
    // day rollover: at close, auto-pause and surface the analysis view
    const dc = SIM.isDayComplete();
    if (dc && !lastDayComplete) {
      syncPlay();
      showView("analytics");
    }
    lastDayComplete = dc;
    if (frame++ % 4 === 0) {
      if (dayPill) dayPill.textContent = SIM.getDay() + "일차";
      // keep the dashboard fresh while it's the active view
      if (view === "analytics" && frame % 60 === 0 && !dc) renderAnalytics();
      // congestion alerts: badge count + live panel
      const nAlerts = alertZones().length;
      if (alertBadge) {
        alertBadge.textContent = String(nAlerts);
        alertBadge.classList.toggle("hide", nAlerts === 0);
      }
      if (alertsOpen) renderAlerts();
      const s = SIM.getStats();
      const ck = SIM.getClock();
      sTotal.textContent = fmtC(s.total);
      topTotal.textContent = fmtC(s.total);
      sAvg.textContent = s.avg.toFixed(2);
      sAvg.className = "sv " + congClass(s.avg);
      sMax.textContent = s.max.toFixed(2);
      sMax.className = "sv " + congClass(s.max);
      sInt.textContent = fmtC(s.interventions);
      hClock.textContent = `${ck.hh}:${ck.mm}:${ck.ss}`;
      // scrub
      scrubFill.style.width = ck.scrub * 100 + "%";
      scrubHead.style.left = ck.scrub * 100 + "%";
      // attraction live density
      SIM.zones.forEach((z) => {
        const el = $("ad-" + z.id);
        if (el) {
          const d = SIM.densityAtZone(z.id);
          el.textContent = "밀도 " + d.toFixed(2);
          el.style.color = congHex(Math.min(1, d));
        }
      });
      // sparkline
      const hist = SIM.history();
      const step = hist.length / sparkBars.length;
      sparkBars.forEach((b, i) => {
        const v = hist[Math.floor(i * step)] || 0;
        b.style.height = 8 + v * 14 + "px";
        b.style.background = congHex(Math.min(1, v));
      });
      // zone tag congestion tint
      SIM.zones.forEach((z) => {
        const d = SIM.densityAtZone(z.id);
        zoneTags[z.id].style.borderColor =
          d > 0.7 ? congHex(Math.min(1, d)) : "";
      });
    }
  });

  syncPlay();

  // ---------- cleanup (so re-mounts under StrictMode stay clean) ----------
  return function cleanup() {
    SIM.destroy();
    window.removeEventListener("keydown", onKey);
    canvas.removeEventListener("pointerdown", onPointerDown);
    canvas.removeEventListener("pointermove", onPointerMove);
    canvas.removeEventListener("pointerup", onPointerUp);
    canvas.removeEventListener("wheel", onWheel);
    // clear dynamically-built children (their listeners GC with the nodes)
    [
      compList,
      attrList,
      personaList,
      labels,
      sparkEl,
      analyticsEl,
      alertsEl,
    ].forEach((c) => {
      if (c) c.innerHTML = "";
    });
    if (analyticsEl) analyticsEl.classList.add("hide");
    const donut = $("donut");
    if (donut) donut.style.background = "";
    document.querySelectorAll("[data-i]").forEach((el) => {
      delete el.dataset.painted;
      el.innerHTML = "";
    });
    const ctrlIco = $("ctrlIco");
    if (ctrlIco) ctrlIco.innerHTML = "";
  };
}
