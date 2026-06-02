"use client";

import { useEffect, useRef } from "react";
import { mountStudio } from "@/lib/lego/studio-wiring";

/**
 * Dodecagon — Crowd Flow Studio.
 * JSX shell mirrors the design handoff's index.html (ids preserved); the
 * canvas engine + control wiring are mounted imperatively after first paint.
 */
export default function CrowdFlowStudio() {
  const mounted = useRef(false);

  useEffect(() => {
    // mountStudio queries the rendered shell by id and drives the engine.
    const cleanup = mountStudio();
    mounted.current = true;
    return () => {
      cleanup();
      mounted.current = false;
    };
  }, []);

  return (
    <div className="app" id="app">
      {/* ============ TOPBAR ============ */}
      <header className="top">
        <div className="brand">
          <div className="brand-mark" />
          <div>
            <div className="brand-name">Dodecagon</div>
            <div className="brand-sub">군중 흐름 스튜디오</div>
          </div>
        </div>
        <div className="top-spacer" />
        <div className="top-meta">
          <div className="meta-item">
            <span className="meta-k">행사장</span>
            <span className="meta-v">서울국제도서전 · COEX A·B1홀</span>
          </div>
          <div className="meta-item">
            <span className="meta-k">현재 인원</span>
            <span className="meta-v" id="topTotal">
              —
            </span>
          </div>
          <div className="meta-item">
            <span className="meta-k">상태</span>
            <span
              className="meta-v live"
              style={{ display: "flex", alignItems: "center", gap: 6 }}
            >
              <span className="dot-live" />
              실시간
            </span>
          </div>
        </div>
      </header>

      {/* ============ LEFT NAV ============ */}
      <nav className="nav">
        <button className="nav-btn active" data-i="world" title="월드" />
        <button className="nav-btn" data-i="chart" title="분석" />
        <div className="nav-sep" />
        <button
          className="nav-btn"
          id="navFlows"
          data-i="route"
          title="동선 표시"
        />
        <button
          className="nav-btn"
          id="navAlerts"
          data-i="bell"
          title="혼잡 알림"
        />
        <div className="nav-spacer" />
        <div className="nav-avatar" />
      </nav>

      {/* ============ STAGE ============ */}
      <main className="stage">
        <canvas id="scene" />
        <div
          id="labels"
          style={{
            position: "absolute",
            inset: 0,
            zIndex: 4,
            pointerEvents: "none",
          }}
        />

        {/* Analytics view — time-of-day occupancy dashboard (filled by wiring) */}
        <div id="analytics" className="analytics hide" />

        {/* Congestion alerts panel (toggled by the bell nav, filled by wiring) */}
        <div id="alerts" className="overlay alerts hide" />

        <div className="stage-head">
          <div className="stage-title">
            시뮬레이션 뷰<span className="floor">COEX A·B1홀 · 1층</span>
          </div>
          <div className="grow" />
          <div className="transport">
            <button
              className="iconbtn pri"
              id="hPlay"
              data-i="pause"
              title="재생 / 일시정지"
            />
            <button
              className="iconbtn"
              id="hStep"
              data-i="step"
              title="한 스텝"
            />
            <div className="clock" id="hClock">
              14:35:20
            </div>
            <div className="daypill" id="dayPill">
              1일차
            </div>
          </div>
        </div>

        <div className="overlay legend">
          <h4>혼잡도</h4>
          <div className="legend-row">
            <span className="swatch" style={{ background: "#3FB950" }} />
            낮음
          </div>
          <div className="legend-row">
            <span className="swatch" style={{ background: "#E3B341" }} />
            보통
          </div>
          <div className="legend-row">
            <span className="swatch" style={{ background: "#F0883E" }} />
            높음
          </div>
          <div className="legend-row">
            <span className="swatch" style={{ background: "#F85149" }} />
            심각
          </div>
          <div
            className="legend-row"
            style={{
              marginTop: 6,
              borderTop: "1px solid var(--line)",
              paddingTop: 8,
            }}
          >
            <span className="swatch" style={{ background: "#E4E8EE" }} />
            통행 가능{" "}
            <span className="pct" id="legScale">
              ≈600명/점
            </span>
          </div>
        </div>

        <div className="overlay viewctl">
          <button id="zIn" data-i="plus" title="확대" />
          <button id="zOut" data-i="minus" title="축소" />
          <div className="sep" />
          <button id="zCenter" data-i="target" title="중앙 정렬" />
        </div>

        <div className="overlay statcard">
          <div className="srow">
            <span className="sk">현장 방문객</span>
            <span className="sv" id="sTotal">
              —
            </span>
          </div>
          <hr />
          <div className="srow">
            <span className="sk">평균 혼잡도</span>
            <span className="sv good" id="sAvg">
              —
            </span>
          </div>
          <div className="srow">
            <span className="sk">최고 혼잡도</span>
            <span className="sv warn" id="sMax">
              —
            </span>
          </div>
          <div className="srow">
            <span className="sk">AI 우회 횟수</span>
            <span className="sv" id="sInt">
              —
            </span>
          </div>
        </div>
      </main>

      {/* ============ RIGHT CONTROL PANEL ============ */}
      <aside className="ctrl">
        <div className="ctrl-head">
          <span className="section-h" style={{ margin: 0 }}>
            <span className="ico" id="ctrlIco" />
          </span>
          <h2>시뮬레이션 제어</h2>
          <span className="badge on" id="aiBadge">
            <span className="d" />
            AI 켜짐
          </span>
        </div>
        <div className="ctrl-body">
          {/* visitors */}
          <div className="section">
            <div className="section-h">
              <span className="ico" data-i="visitors" />
              <span className="t">방문객 설정</span>
            </div>
            <div className="field">
              <div className="field-top">
                <label>총 방문객</label>
                <span className="val" id="visVal">
                  100,000
                </span>
              </div>
              <div className="range-wrap">
                <div className="range-fill" id="visFill" />
                <input
                  type="range"
                  id="visRange"
                  min="0"
                  max="100"
                  defaultValue="74"
                />
              </div>
              <div className="ticks">
                <span>1k</span>
                <span>10k</span>
                <span>50k</span>
                <span>100k</span>
                <span>200k</span>
              </div>
            </div>
            <div className="field" style={{ marginBottom: 0 }}>
              <div className="field-top">
                <label>방문객 구성</label>
              </div>
              <div className="comp">
                <div className="comp-list" id="compList" />
                <div className="donut" id="donut">
                  <div className="ctr">
                    <b id="donutN">100k</b>
                    <small>전체</small>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* attraction */}
          <div className="section">
            <div className="section-h">
              <span className="ico" data-i="spark" />
              <span className="t">매력도 설정</span>
              <span className="meta">점수 0–10</span>
            </div>
            <div id="attrList" />
          </div>

          {/* personas (admin) */}
          <div className="section">
            <div className="section-h">
              <span className="ico" data-i="visitors" />
              <span className="t">페르소나 관리</span>
              <span className="meta">행 클릭 → 편집</span>
            </div>
            <div id="personaList" />
          </div>

          {/* AI */}
          <div className="section">
            <div className="section-h">
              <span className="ico" data-i="chip" />
              <span className="t">AI 개입</span>
            </div>
            <div className="row-toggle">
              <span className="lbl">AI 군중 관리</span>
              <label className="switch">
                <input type="checkbox" id="aiToggle" defaultChecked />
                <span className="track" />
                <span className="knob" />
              </label>
            </div>
            <div className="field" style={{ marginTop: 8, marginBottom: 0 }}>
              <div className="field-top">
                <label>혼잡 임계값</label>
                <span className="val" id="thrVal">
                  0.80
                </span>
              </div>
              <div className="range-wrap">
                <div className="range-fill" id="thrFill" />
                <input
                  type="range"
                  id="thrRange"
                  min="30"
                  max="98"
                  defaultValue="80"
                />
              </div>
              <div className="ticks">
                <span>완화</span>
                <span>엄격</span>
              </div>
            </div>
          </div>

          {/* viz */}
          <div className="section">
            <div className="section-h">
              <span className="ico" data-i="eye" />
              <span className="t">시각화</span>
            </div>
            <div className="field">
              <div className="field-top">
                <label>카메라 각도</label>
                <span className="val" id="tiltVal">
                  탑다운
                </span>
              </div>
              <div className="range-wrap">
                <div className="range-fill" id="tiltFill" />
                <input
                  type="range"
                  id="tiltRange"
                  min="0"
                  max="100"
                  defaultValue="58"
                />
              </div>
              <div className="ticks">
                <span>사이드</span>
                <span>탑다운</span>
              </div>
            </div>
            <div className="field">
              <div className="field-top">
                <label>밀도 표시</label>
              </div>
              <div className="seg" id="densSeg">
                <button data-m="voxel" className="on">
                  복셀
                </button>
                <button data-m="heatmap">히트맵</button>
              </div>
            </div>
            <div className="checkgrid">
              <label className="check">
                <input type="checkbox" id="lyVisitors" defaultChecked />
                <span className="box" data-i="check" />
                방문객
              </label>
              <label className="check">
                <input type="checkbox" id="lyHeatmap" defaultChecked />
                <span className="box" data-i="check" />
                밀도
              </label>
              <label className="check">
                <input type="checkbox" id="lyPaths" />
                <span className="box" data-i="check" />
                동선
              </label>
              <label className="check">
                <input type="checkbox" id="lyLabels" defaultChecked />
                <span className="box" data-i="check" />
                라벨
              </label>
            </div>
          </div>

          <div className="section" style={{ borderBottom: 0 }}>
            <button className="btn pri" id="resetBtn">
              <span data-i="reset" style={{ display: "grid" }} />
              시뮬레이션 초기화
            </button>
          </div>
        </div>
      </aside>

      {/* ============ TIMELINE ============ */}
      <footer className="time">
        <div className="time-transport">
          <button
            className="play-lg"
            id="tPlay"
            data-i="pause"
            title="재생 / 일시정지"
          />
          <div className="speeds" id="speeds">
            <button data-s="1" className="on">
              x1
            </button>
            <button data-s="5">x5</button>
            <button data-s="10">x10</button>
            <button data-s="100">x100</button>
          </div>
        </div>
        <div className="track-wrap">
          <div className="scrub" id="scrub">
            <div className="scrub-rail">
              <div className="load" />
            </div>
            <div className="spark" id="spark" />
            <div className="scrub-fill" id="scrubFill" />
            <div className="scrub-head" id="scrubHead" />
          </div>
          <div className="hours">
            <span>10:00</span>
            <span>12:00</span>
            <span>14:00</span>
            <span>16:00</span>
            <span>18:00</span>
            <span>19:00</span>
          </div>
        </div>
        <div className="time-end">
          <button className="iconbtn" data-i="calendar" title="일정" />
        </div>
      </footer>
    </div>
  );
}
