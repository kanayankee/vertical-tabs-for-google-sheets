/*
 * Vertical Tabs for Google Sheets - content.js
 *
 * シートタブバー (<div role="navigation" aria-label="シートタブバー">) を画面左に縦に並べる。
 *
 * ■ 全体の考え方
 *   - 見た目の移動 (左に固定・縦並び・色の丸など) は styles.css が担当する。
 *   - このファイルは、CSS だけではできないことを担当する。
 *       1. Sheets にグリッドの大きさを正しく計算させる (幅・高さの見せかけ)
 *       2. サイドバーの幅をドラッグで変える
 *       3. シートを上下ドラッグで並び替える
 *       4. シートのメニューをシート名の右に出す / シートを押したら閉じる
 *       5. 名前変更のダブルクリック判定を行の幅まで広げる
 *
 * ■ 実行環境
 *   manifest.json で world: "MAIN"・run_at: "document_start" にしている。
 *   Sheets 自身の JS と同じ世界で、Sheets より先に動く必要があるため
 *   (幅・高さの getter を Sheets が最初に読む前に差し替えるため)。
 */
(() => {
  "use strict";

  // =====================================================================
  // 設定
  // =====================================================================

  /** 下のタブバー (table) の id。Sheets が付けているもの */
  const BAR_ID = "grid-bottom-bar";

  /** サイドバーの幅を保存する localStorage のキー */
  const KEY = "gss-width";

  /** サイドバーの幅の下限・上限 (px) */
  const MIN = 120, MAX = 600;

  /**
   * 現在のサイドバーの幅 (px)。
   * 右端のつまみをドラッグすると変わり、localStorage に保存される。
   */
  let WIDTH = 200;

  // 前回保存した幅があれば使う。
  // シークレットウィンドウなどで localStorage が使えないと例外になるので try で囲む。
  try {
    const v = parseInt(localStorage.getItem(KEY), 10);
    if (v >= MIN && v <= MAX) WIDTH = v;
  } catch (_) {}

  /** 縦配置が有効か。ボタンで切り替えられ、localStorage に保存される */
  const ON_KEY = "gss-on";
  let ON = true;
  try { ON = localStorage.getItem(ON_KEY) !== "0"; } catch (_) {}

  /** いまグリッドから引くべきサイドバーの幅。縦配置がオフなら 0 */
  const sideWidth = () => (ON ? WIDTH : 0);

  /** 幅を CSS 変数 --gss-width に反映する (styles.css がこれを参照する) */
  function applyWidth() {
    document.documentElement.style.setProperty("--gss-width", WIDTH + "px");
  }
  applyWidth();

  // =====================================================================
  // 1. Sheets にグリッドの大きさを正しく計算させる
  // =====================================================================
  //
  // Sheets はウィンドウの幅 (documentElement.clientWidth / window.innerWidth) を
  // そのままグリッドの幅に使う。サイドバーを左に置くと、その分グリッドの右端が
  // 画面外にはみ出してしまう。
  // そこで「ウィンドウの幅」を読まれたときに、サイドバーの幅を引いた値を返す。
  // (元の getter は保存しておき、普段はそれを呼ぶ)

  // --- 幅: サイドバーの分だけ狭く見せる ---
  const cwDesc = Object.getOwnPropertyDescriptor(Element.prototype, "clientWidth");
  Object.defineProperty(Element.prototype, "clientWidth", {
    configurable: true,
    get() {
      const w = cwDesc.get.call(this);
      // ページ全体の幅を聞かれたときだけ減らす。普通の要素はそのまま
      return this === document.documentElement || this === document.body
        ? Math.max(0, w - sideWidth())
        : w;
    },
  });

  const iwDesc = Object.getOwnPropertyDescriptor(window, "innerWidth");
  if (iwDesc && iwDesc.get) {
    Object.defineProperty(window, "innerWidth", {
      configurable: true,
      get: () => Math.max(0, iwDesc.get.call(window) - sideWidth()),
    });
  }

  // --- 高さ: 下のタブバーはもう下に無いので 0 として扱わせる ---
  // Sheets は「ウィンドウの高さ − 下のタブバーの高さ」をグリッドの高さにする。
  // タブバーは左に移したので、高さ 0 と答えてグリッドを画面下まで伸ばさせる。
  const ohDesc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetHeight");
  Object.defineProperty(HTMLElement.prototype, "offsetHeight", {
    configurable: true,
    get() {
      return ON && this.id === BAR_ID ? 0 : ohDesc.get.call(this);
    },
  });

  // --- 幅の見せかけを、上のツールバーには効かせない ---
  // 上のツールバーなども clientWidth から幅を計算して style に書き込むので、
  // そのままだとサイドバーの分だけ右端が空いてしまう。
  // Sheets が幅を書き込むたびに、サイドバーの幅を足して元の幅に戻す。
  const FULL_WIDTH_IDS = ["docs-toolbar-wrapper", "docs-recommendation-banner-container", "docs-additional-bars"];

  /** el の style.width (Sheets が書いた値) に、サイドバーの幅を足す */
  function restoreFullWidth(el) {
    const w = el.style.width;
    // 自分で書いた値なら何もしない (書き換え → 監視 → 書き換え… の無限ループ防止)
    if (!w.endsWith("px") || el.dataset.gssWidth === w) return;
    const full = parseFloat(w) + sideWidth() + "px";
    el.dataset.gssWidth = full;
    el.style.width = full;
  }

  /** 対象の要素に監視を付け、Sheets が style を変えるたびに幅を戻す */
  function watchFullWidth() {
    for (const id of FULL_WIDTH_IDS) {
      const el = document.getElementById(id);
      if (!el || el.dataset.gssWatched) continue;
      el.dataset.gssWatched = "1";
      restoreFullWidth(el);
      new MutationObserver(() => restoreFullWidth(el)).observe(el, {
        attributes: true,
        attributeFilter: ["style"],
      });
    }
  }

  // =====================================================================
  // 明るい色の欄の見分け (ふち取り用)
  // =====================================================================
  //
  // 黄色や白のようなとても明るい色は、白に近いサイドバーの背景に溶けて見えにくい。
  // そこで、とても明るい色の欄にだけ data-gss-light を付け、styles.css が薄いふち取りを出す。
  // 色の欄の色は Sheets が style に rgb(...) で入れているので、そこから明るさを測る。

  /** この明るさ (0〜1、白が 1) より明るい色にだけ、ふち取りを付ける。
   *  黄 0.93 と 白 1.0 は付き、水色 0.79 / 黄緑 0.72 / オレンジ 0.44 / 赤 0.21 は付かない。
   *  (ほかの色にも付けたいときは、この数字を下げる。水色まで付けるなら 0.75) */
  const LIGHT_THRESHOLD = 0.85;

  /** "rgb(r, g, b)" の相対輝度 (WCAG の式)。色として読めなければ null (色なし・透明など) */
  function luminanceOf(color) {
    const m = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(color || "");
    if (!m) return null;
    const [r, g, b] = [m[1], m[2], m[3]].map((v) => {
      const c = Number(v) / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  /** すべての色の欄を調べて、明るいものに data-gss-light を付け外しする */
  function markLightChips(bar) {
    for (const chip of bar.querySelectorAll(".docs-sheet-tab-color")) {
      const L = luminanceOf(chip.style.backgroundColor);
      const light = L !== null && L > LIGHT_THRESHOLD;
      if (light !== chip.hasAttribute("data-gss-light")) {
        if (light) chip.setAttribute("data-gss-light", "");
        else chip.removeAttribute("data-gss-light");
      }
    }
  }

  /**
   * 色の欄の変化を見張る (シートの色を変えたとき、シートが増えたときなど)。
   * 変化は短い間に何度も起きるので、まとめて 1 フレームに 1 回だけ調べる。
   * 付け外しするのは data- 属性なので、style だけを見ているこの見張りは自分では反応しない。
   */
  function watchChipColors(bar) {
    let queued = false;
    const run = () => {
      queued = false;
      markLightChips(bar);
    };
    markLightChips(bar);
    new MutationObserver(() => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(run);
    }).observe(bar, { subtree: true, childList: true, attributes: true, attributeFilter: ["style"] });
  }

  // =====================================================================
  // 縦配置 / 元の配置 の切り替えボタン
  // =====================================================================
  //
  // 「シートを追加」「すべてのシート」ボタンの並びに、切り替えボタンを 1 つ足す。
  // オン (縦配置) のときは「元の位置に戻す」、オフのときは「縦配置にする」ボタンになる。
  // オフにすると、styles.css が効かなくなり、幅・高さの見せかけもやめるので、
  // Sheets 本来のタブバーに戻る (resize を送って Sheets にレイアウトをやり直させる)。

  const JA_UI = (document.documentElement.lang || navigator.language || "").startsWith("ja");
  const LABEL_ON = JA_UI ? "元の位置に戻す" : "Restore original tab bar";
  const LABEL_OFF = JA_UI ? "縦配置にする" : "Stack tabs vertically";

  // 20x20 のアイコン。縦配置のときは「横並びに戻す」絵、元の配置のときは「縦に並べる」絵
  const ICON_TO_HORIZONTAL = [[2, 7, 4.5, 6], [7.75, 7, 4.5, 6], [13.5, 7, 4.5, 6]];
  const ICON_TO_VERTICAL = [[7, 2, 6, 4.5], [7, 7.75, 6, 4.5], [7, 13.5, 6, 4.5]];

  /**
   * アイコンの SVG を DOM の部品として組み立てる。
   * innerHTML は使わない: Google のページは Trusted Types (文字列から HTML を作るのを禁止する
   * 仕組み) を有効にしていて、innerHTML に文字列を入れると例外になるため。
   * @param {number[][]} rects 角丸の四角 [x, y, 幅, 高さ] のリスト
   */
  function svgIcon(rects) {
    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 20 20");
    svg.setAttribute("width", "20");
    svg.setAttribute("height", "20");
    svg.setAttribute("fill", "currentColor");
    svg.setAttribute("aria-hidden", "true");
    for (const [x, y, w, h] of rects) {
      const r = document.createElementNS(NS, "rect");
      r.setAttribute("x", x); r.setAttribute("y", y);
      r.setAttribute("width", w); r.setAttribute("height", h);
      r.setAttribute("rx", "1");
      svg.appendChild(r);
    }
    return svg;
  }

  /**
   * ボタンの見た目 (アイコン・説明) を、いまの状態に合わせる。
   * 中身は、隣の「シートを追加」ボタンと同じ入れ物の作りにする
   * (outer-box > inner-box > docs-icon)。そうすると、大きさ・余白・ホバーが
   * Sheets 本来のものになり、元の配置でもレイアウトが崩れない。
   */
  function updateToggleButton(btn) {
    const label = ON ? LABEL_ON : LABEL_OFF;
    btn.setAttribute("data-tooltip", label);
    btn.setAttribute("aria-label", label);

    const div = (cls) => {
      const d = document.createElement("div");
      d.className = cls;
      return d;
    };
    const outer = div("goog-inline-block docs-sheet-button-outer-box");
    const inner = div("docs-material goog-inline-block docs-sheet-button-inner-box");
    const icon = div("docs-icon goog-inline-block");
    const box = div("gss-toggle-icon");
    box.appendChild(svgIcon(ON ? ICON_TO_HORIZONTAL : ICON_TO_VERTICAL));
    icon.appendChild(box);
    inner.appendChild(icon);
    outer.appendChild(inner);
    btn.replaceChildren(outer);
  }

  /** 縦配置のオン/オフを切り替える */
  function setOn(on) {
    ON = on;
    try { localStorage.setItem(ON_KEY, on ? "1" : "0"); } catch (_) {}
    document.documentElement.classList.toggle("gss-vertical", on);
    document.documentElement.classList.remove("gss-dragging-tab", "gss-resizing");
    closeMenu();
    const btn = document.querySelector(".gss-toggle-button");
    if (btn) updateToggleButton(btn);
    // 幅の見せかけが変わったので、Sheets にグリッドとツールバーを作り直させる
    window.dispatchEvent(new Event("resize"));
    scrollActiveIntoView();
  }

  /** ボタンが無ければ作って、ボタンの並びの最後に足す (Sheets が作り直したときのために何度でも呼べる) */
  function ensureToggleButton() {
    if (document.querySelector(".gss-toggle-button")) return;
    // 「シートを追加」ボタンのある、ボタンの並び
    const addBtn = document.querySelector(`#${BAR_ID} .docs-sheet-add-button`);
    const row = addBtn && addBtn.parentElement;
    if (!row) return;
    const btn = document.createElement("div");
    btn.className = "docs-sheet-button goog-inline-block gss-toggle-button";
    btn.setAttribute("role", "button");
    btn.setAttribute("tabindex", "0");
    updateToggleButton(btn);
    btn.addEventListener("click", () => setOn(!ON));
    btn.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOn(!ON); }
    });
    row.appendChild(btn);
  }

  // =====================================================================
  // サイドバーの位置合わせ・スクロール
  // =====================================================================

  /**
   * サイドバーの上端を、ツールバー (メニューや数式バー) のすぐ下にそろえる。
   * ツールバーの高さは、メニューの表示/非表示などで変わるので、そのたびに呼ぶ。
   * 値は CSS 変数 --gss-top に入れ、styles.css が top に使う。
   */
  function syncTop() {
    // 一番大事な、サイドバーの上端を先に決める (後の処理が失敗しても、ヘッダーに重ならないように)
    const ed = document.getElementById("docs-editor-container");
    if (ed) {
      const top = Math.max(0, ed.getBoundingClientRect().top);
      document.documentElement.style.setProperty("--gss-top", top + "px");
    }
    // 付けたし機能の失敗で、レイアウト全体を巻き込まない。
    // 後から現れるバーもあるので、ここでも監視の取り付けを試す (付け済みなら何もしない)
    try { watchFullWidth(); } catch (e) { console.warn("[Vertical Tabs] watchFullWidth", e); }
    try { ensureToggleButton(); } catch (e) { console.warn("[Vertical Tabs] toggle button", e); }
  }

  /**
   * 選択中のシートが「変わったとき」だけ、そのシートが見える位置までスクロールする。
   * ホバーなどでもタブの class は頻繁に変わるので、毎回スクロールすると
   * ユーザーがスクロールしても引き戻されてしまう。前回のタブを覚えて比べる。
   */
  let lastActive = null;
  function scrollActiveIntoView() {
    const t = document.querySelector(`#${BAR_ID} .docs-sheet-active-tab`);
    if (!t || t === lastActive) return;
    lastActive = t;
    t.scrollIntoView({ block: "nearest" });
  }

  // =====================================================================
  // 初期化
  // =====================================================================

  /**
   * タブバーとエディタが DOM に現れていれば各機能を取り付ける。
   * @returns {boolean} 取り付けられたら true (まだ要素が無ければ false)
   */
  function init() {
    const bar = document.getElementById(BAR_ID);
    const ed = document.getElementById("docs-editor-container");
    if (!bar || !ed) return false;

    // styles.css の縦並びのスタイルは、このクラスが付いて初めて効く
    if (ON) document.documentElement.classList.add("gss-vertical");

    // --- 5. 名前変更のダブルクリック判定を行の幅まで広げる ---
    // CSS でシート名を行いっぱいに伸ばしているが、色の丸や左右の余白は名前の外になる。
    // そこをダブルクリックしたときは、シート名をダブルクリックしたことにして送り直す。
    bar.addEventListener("dblclick", (e) => {
      if (!ON || !e.isTrusted) return; // オフのときと、自分で送り直したイベントは無視 (無限ループ防止)
      const tab = e.target.closest(".docs-sheet-tab");
      const name = tab && tab.querySelector(".docs-sheet-tab-name");
      // 名前そのものや ▼ (メニュー) の上なら、Sheets の標準動作に任せる
      if (!name || name.contains(e.target) || e.target.closest(".docs-sheet-tab-dropdown")) return;
      e.stopPropagation();
      const o = { bubbles: true, cancelable: true, view: window, clientX: e.clientX, clientY: e.clientY, detail: 2 };
      name.dispatchEvent(new MouseEvent("dblclick", o));
    }, true);

    // --- 2. 幅のつまみ / 3. 並び替え (+ 4. メニュー) ---
    addResizer(bar.parentElement); // parentElement = role="navigation" の div
    addReorder(bar);
    addUndoGrouping();
    watchChipColors(bar);

    // 上のツールバーは幅の見せかけの対象外にする
    watchFullWidth();

    // サイドバーの上端をツールバーの下に合わせ、以後も高さの変化に追従する
    syncTop();
    new ResizeObserver(syncTop).observe(document.getElementById("docs-chrome") || document.body);
    window.addEventListener("resize", syncTop);

    // 選択中のシートが変わったら、そのシートが見える位置へスクロール
    new MutationObserver(scrollActiveIntoView).observe(bar, {
      subtree: true,
      attributes: true,
      attributeFilter: ["class"],
    });

    // 見せかけの幅・高さで、Sheets にレイアウトをやり直させる
    window.dispatchEvent(new Event("resize"));
    scrollActiveIntoView();
    return true;
  }

  // =====================================================================
  // 2. サイドバーの幅をドラッグで変える
  // =====================================================================

  /**
   * サイドバーの右端に幅変更用のつまみ (.gss-resizer) を付ける。
   * ドラッグ中は CSS 変数だけ更新してサイドバーを動かし、
   * 離したときに resize を送って Sheets にグリッドを描き直させる
   * (ドラッグ中に毎回描き直させると重いため)。
   * @param {HTMLElement} nav role="navigation" の div
   */
  function addResizer(nav) {
    if (!nav || nav.querySelector(".gss-resizer")) return; // 二重に付けない
    const h = document.createElement("div");
    h.className = "gss-resizer";
    nav.appendChild(h);

    h.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      // ポインタがつまみの外に出ても move / up を受け取り続ける
      h.setPointerCapture(e.pointerId);
      // ドラッグ中はカーソルを ↔ にし、文字選択を止める (styles.css)
      document.documentElement.classList.add("gss-resizing");

      const move = (ev) => {
        // サイドバーは画面左端 (x=0) からなので、マウスの x がそのまま幅になる
        WIDTH = Math.min(MAX, Math.max(MIN, Math.round(ev.clientX)));
        applyWidth();
      };
      const up = () => {
        h.removeEventListener("pointermove", move);
        document.documentElement.classList.remove("gss-resizing");
        try { localStorage.setItem(KEY, String(WIDTH)); } catch (_) {}
        // 離したときに Sheets へグリッドを描き直させる
        window.dispatchEvent(new Event("resize"));
      };
      h.addEventListener("pointermove", move);
      h.addEventListener("pointerup", up, { once: true });
      h.addEventListener("pointercancel", up, { once: true });
    });
  }

  // =====================================================================
  // 3. シートを上下ドラッグで並び替える
  // =====================================================================
  //
  // Sheets 標準のタブのドラッグは横並び前提 (マウスの x で位置を決める) なので、
  // 縦に並べると使えない。そこで:
  //   - ドラッグは自前で処理する (青線でドロップ先を示す)
  //   - 離したら、シートの右クリックメニューの「左に移動 / 右に移動」を
  //     目的の位置に着くまで 1 回ずつ押す
  // Sheets の内部 API を触らず、ユーザーができる操作だけで並び替えるので、
  // 共同編集者への反映も Sheets の通常どおりに動く。
  // 1 段ずつの移動の積み重ねなので取り消し履歴も段数分積まれるが、
  // 直後の ⌘Z は「3'.」の仕組みで段数分まとめて戻す。

  /**
   * メニュー項目の名前 (日本語 UI / 英語 UI)。
   * 縦並びに合わせて「上に移動 / 下に移動」へ書き換えた後の名前でも見つかるようにする。
   */
  const MOVE_LEFT = /^(左に移動|左へ移動|上に移動|Move left|Move up)$/i;
  const MOVE_RIGHT = /^(右に移動|右へ移動|下に移動|Move right|Move down)$/i;

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  /**
   * 並び替えを自動で実行している最中なら true。
   * この間は、自分で開くメニューやクリックを他の処理が邪魔しないよう、
   * 各イベント処理の先頭でこれを見て何もしないようにする。
   */
  let moving = false;

  /** 表示されているシートのタブ (非表示シートは除く) を、上から順に返す */
  function visibleTabs(bar) {
    return [...bar.querySelectorAll(".docs-sheet-tab")].filter((t) => t.offsetParent !== null);
  }

  /**
   * マウス / ポインタのイベントを作って要素に送る。
   * Sheets (Closure Library) は click だけでなく mousedown / mouseup も見るので、
   * 実際の操作をまねるときは必要なイベントを順に送る。
   */
  function fire(el, type, x, y, extra = {}) {
    const Ctor = type.startsWith("pointer") ? PointerEvent : MouseEvent;
    el.dispatchEvent(new Ctor(type, {
      bubbles: true, cancelable: true, view: window, clientX: x, clientY: y, button: 0, ...extra,
    }));
  }

  /** 要素の中央を「クリックした」ことにする (メニュー項目を押すのに使う) */
  function clickEl(el) {
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    for (const t of ["pointerover", "mouseover", "pointerdown", "mousedown", "pointerup", "mouseup", "click"]) {
      fire(el, t, x, y);
    }
  }

  /**
   * fn() が値を返すまで少しずつ待つ (メニューが開くのを待つのに使う)。
   * @returns 見つかった値。時間切れなら null
   */
  async function waitFor(fn, ms = 1500) {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      const v = fn();
      if (v) return v;
      await sleep(30);
    }
    return null;
  }

  /** 開いているメニューから、名前が re に合う項目を探す */
  function findMenuItem(re) {
    return [...document.querySelectorAll(".goog-menuitem, [role='menuitem']")].find((m) => {
      if (m.offsetParent === null) return false; // 閉じているメニューの項目は除く
      const label = (m.querySelector(".goog-menuitem-label") || m).textContent.trim();
      return re.test(label);
    });
  }

  /**
   * シートを 1 つ上 (= 左に移動) か 1 つ下 (= 右に移動) へ動かす。
   * 右クリックメニューを開き、該当する項目を押す。
   * @param {number} dir -1 なら上、1 なら下
   * @returns {Promise<boolean>} 動かせたら true
   */
  async function moveOnce(tab, dir) {
    const r = tab.getBoundingClientRect();
    fire(tab, "contextmenu", r.left + 20, r.top + r.height / 2, { button: 2 });
    const item = await waitFor(() => findMenuItem(dir < 0 ? MOVE_LEFT : MOVE_RIGHT));
    if (!item) {
      // 項目が見つからない (先頭/末尾で押せない、UI の言語が違う等) → メニューを閉じて諦める
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", keyCode: 27, bubbles: true }));
      return false;
    }
    clickEl(item);
    await sleep(120); // Sheets が並び替えを反映するのを少し待つ
    return true;
  }

  /**
   * シートを、表示中のシートの中で to 番目 (0 始まり) の位置まで動かす。
   * 1 回ずつ動かすので、遠いほど時間がかかる。
   */
  async function moveTab(bar, tab, to) {
    moving = true;
    // 移動中はメニューの開閉がちらつくので、styles.css でメニューを透明にする
    document.documentElement.classList.add("gss-moving");
    let steps = 0; // 実際に動かせた回数 (= 取り消し履歴に積まれた数)
    try {
      // 動かすと Sheets がタブの DOM を作り直すことがあるので、要素ではなく名前で追いかける
      const name = tab.querySelector(".docs-sheet-tab-name")?.textContent;
      const cur = () => visibleTabs(bar).find((t) => t.querySelector(".docs-sheet-tab-name")?.textContent === name);
      // guard: 何かがおかしくて目的地に着かないときに、無限に回らないための上限
      for (let guard = 0; guard < 500; guard++) {
        const t = cur();
        if (!t) break;
        // 毎回数え直す (非表示シートを飛び越えるときは、見た目の位置が変わらない回もあるため)
        const from = visibleTabs(bar).indexOf(t);
        if (from === to) break;
        if (!(await moveOnce(t, to < from ? -1 : 1))) break;
        steps++;
      }
    } finally {
      moving = false;
      document.documentElement.classList.remove("gss-moving");
      // 2 段以上動かしたときだけ、⌘Z でまとめて戻せるように覚える
      undoGroup = steps > 1 ? { undo: steps, redo: 0 } : null;
    }
  }

  // =====================================================================
  // 3'. 並び替えを ⌘Z 1 回で戻す
  // =====================================================================
  //
  // 並び替えは「1 段の移動」の積み重ねなので、Sheets の取り消し履歴にも段数分が積まれる。
  // 履歴そのものはまとめられないので、並び替えの直後に ⌘Z (または ↶ ボタン) が押されたら、
  // Sheets 自身の 1 回に続けて、残りの段数分だけ ↶ ボタンを押して一気に戻す。
  // やり直し (⌘⇧Z / ⌘Y / ↷ ボタン) も同じように段数分まとめて行う。
  //
  // 並び替えの後に別の操作 (入力・クリックなど) をしたら、まとめるのはやめる。
  // そうしないと、その操作まで巻き込んで戻してしまうため。

  /**
   * 直前の並び替えの段数。null ならまとめる対象なし。
   * undo: まとめて取り消せる段数 / redo: まとめてやり直せる段数
   */
  let undoGroup = null;
  /** まとめて取り消し/やり直しを実行中なら true (その間の自分のクリックを無視するため) */
  let replaying = false;

  /** ツールバーの ↶ / ↷ ボタンを探す (id が無い場合は表示名で探す) */
  function toolbarButton(kind) {
    const byId = document.getElementById(kind === "undo" ? "undoButton" : "redoButton");
    if (byId) return byId;
    const re = kind === "undo" ? /^(Undo|元に戻す)/ : /^(Redo|やり直す|やり直し)/;
    return [...document.querySelectorAll("#docs-toolbar [aria-label], #docs-toolbar [data-tooltip]")]
      .find((el) => re.test(el.getAttribute("aria-label") || el.getAttribute("data-tooltip") || ""));
  }

  /**
   * ユーザーが 1 回 取り消し/やり直し をした直後に呼ぶ。残りの (n - 1) 回をボタンで行う。
   * @param {"undo"|"redo"} kind
   */
  async function replayRest(kind) {
    const g = undoGroup;
    const n = g ? g[kind] : 0;
    if (n < 2) return;
    const btn = toolbarButton(kind);
    if (!btn) return;
    replaying = true;
    try {
      await sleep(150); // Sheets 自身の 1 回目が終わるのを待つ
      for (let i = 1; i < n; i++) {
        clickEl(btn);
        await sleep(120);
      }
    } finally {
      replaying = false;
    }
    // 取り消したら次はやり直しを、やり直したら次は取り消しをまとめられるようにする
    undoGroup = kind === "undo" ? { undo: 0, redo: n } : { undo: n, redo: 0 };
  }

  /** キー操作を見て、取り消し/やり直しならまとめて実行、それ以外ならまとめるのをやめる */
  function onKeyDown(e) {
    if (!undoGroup || replaying) return;
    if (["Meta", "Control", "Shift", "Alt"].includes(e.key)) return; // 修飾キー単体は無視
    const mod = e.metaKey || e.ctrlKey;
    const key = e.key.toLowerCase();
    if (mod && key === "z" && !e.shiftKey) replayRest("undo");
    else if (mod && ((key === "z" && e.shiftKey) || key === "y")) replayRest("redo");
    else undoGroup = null; // 別の操作をした
  }

  /** マウス操作を見て、↶ / ↷ ボタンならまとめて実行、それ以外ならまとめるのをやめる */
  function onMouseDown(e) {
    if (!undoGroup || replaying || !e.isTrusted) return;
    const u = toolbarButton("undo"), r = toolbarButton("redo");
    if (u && u.contains(e.target)) replayRest("undo");
    else if (r && r.contains(e.target)) replayRest("redo");
    else undoGroup = null;
  }

  /**
   * キーとマウスの見張りを付ける。
   * Sheets のキー入力は、ページ内の見えない iframe (.docs-texteventtarget-iframe) が
   * 受け取るので、ページ本体に加えてその iframe にも付ける。
   */
  function addUndoGrouping() {
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("mousedown", onMouseDown, true);
    const hook = () => {
      for (const f of document.querySelectorAll("iframe.docs-texteventtarget-iframe")) {
        try {
          const w = f.contentWindow;
          if (!w || w.__gssHooked) continue;
          w.__gssHooked = true;
          w.addEventListener("keydown", onKeyDown, true);
        } catch (_) {} // 別オリジンなら触れない
      }
    };
    hook();
    // iframe は後から作られたり作り直されたりするので、見張って付け直す
    new MutationObserver(hook).observe(document.body, { childList: true, subtree: true });
  }

  // =====================================================================
  // 4. シートのメニューの開閉と位置
  // =====================================================================

  /** いま開いている Sheets のメニュー (.goog-menu) を返す。無ければ undefined */
  function openMenu() {
    return [...document.querySelectorAll(".goog-menu")].find(
      (m) => m.offsetParent !== null && getComputedStyle(m).visibility !== "hidden",
    );
  }

  /** 開いているメニューを閉じる */
  function closeMenu() {
    const m = openMenu();
    if (!m) return;
    // メニューの外 (ページの左上の隅) を押したことにする。Sheets はこれで閉じる
    for (const t of ["mousedown", "mouseup"]) fire(document.body, t, 1, 1);
    // それでも閉じなければ Esc キーを送る
    if (openMenu()) {
      m.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", keyCode: 27, bubbles: true }));
    }
  }

  /**
   * いまのクリックの残り (mouseup / click) を Sheets に渡さない。
   * mousedown だけ止めても、後に続く mouseup / click で Sheets が
   * タブを選んだりメニューを開き直したりするのを防ぐ。
   */
  function swallowUntilUp() {
    const stop = (e) => { e.stopPropagation(); e.preventDefault(); };
    window.addEventListener("mouseup", stop, { capture: true, once: true });
    window.addEventListener("click", stop, { capture: true, once: true });
  }

  /**
   * シートのメニューを、サイドバーのすぐ右・そのシートと同じ高さに動かす。
   * メニューは Sheets が開いて位置を決めた後に動かしたいので、
   * 次のフレーム以降でメニューが現れるのを待ってから位置を上書きする。
   */
  function placeMenuNextTo(tab) {
    let tries = 0;
    const step = () => {
      const m = openMenu();
      if (!m) {
        // まだ開いていなければ、最大 20 フレーム待つ
        if (++tries < 20) requestAnimationFrame(step);
        return;
      }
      const tr = tab.getBoundingClientRect();
      const nav = tab.closest("[role='navigation']") || tab;
      const left = nav.getBoundingClientRect().right + 4;
      // 画面の下からはみ出すときは、はみ出さない所まで上へずらす
      const h = m.offsetHeight;
      const top = Math.max(4, Math.min(tr.top, window.visualViewport ? visualViewport.height - h - 4 : tr.top));
      m.style.left = left + window.scrollX + "px";
      m.style.top = top + window.scrollY + "px";
      relabelMoveItems(m);
    };
    requestAnimationFrame(step);
  }

  /**
   * メニューの「左に移動 / 右に移動」を、縦並びに合わせて「上に移動 / 下に移動」と表示する。
   * 書き換えるのは見た目の文字 (テキストノード) だけで、項目の動作はそのまま。
   * 英語 UI なら Move up / Move down にする。
   */
  const RELABEL = [
    [/^(左に移動|左へ移動)$/, "上に移動"],
    [/^(右に移動|右へ移動)$/, "下に移動"],
    [/^Move left$/i, "Move up"],
    [/^Move right$/i, "Move down"],
  ];
  function relabelMoveItems(menu) {
    for (const item of menu.querySelectorAll(".goog-menuitem, [role='menuitem']")) {
      const label = item.querySelector(".goog-menuitem-label") || item.querySelector(".goog-menuitem-content") || item;
      // 項目の中の文字だけのノードを探して書き換える (アイコンやショートカット表示は触らない)
      const walker = document.createTreeWalker(label, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const text = n.nodeValue.trim();
        const hit = RELABEL.find(([re]) => re.test(text));
        if (hit) n.nodeValue = n.nodeValue.replace(text, hit[1]);
      }
    }
  }

  /**
   * シートのメニューが開く操作を見張り、開いたらシート名の右へ動かす。
   * メニューが開く操作:
   *   - シートの右クリック
   *   - ▼ (シート名の右のボタン) のクリック
   *   - 選択中のシートのクリック
   */
  function addMenuPlacement(bar) {
    const handler = (e) => {
      // 並び替え中に自分で開くメニューは動かさない。
      // isTrusted は見ない: タブのクリックは並び替え処理が送り直したもの (isTrusted=false) なので
      if (moving || !ON) return;
      const tab = e.target.closest(".docs-sheet-tab");
      if (!tab) return;
      if (e.type === "contextmenu" || e.target.closest(".docs-sheet-tab-dropdown") || tab.classList.contains("docs-sheet-active-tab")) {
        placeMenuNextTo(tab);
      }
    };
    bar.addEventListener("contextmenu", handler, true);
    bar.addEventListener("click", handler, true);

    // メニューを開いたままシート一覧をスクロールすると、Sheets がメニューを
    // タブに付いていこうと動かし、こちらの位置合わせとぶつかって表示が崩れる。
    // 一覧がスクロールされたら、開いているメニューは閉じる (よくある UI の動き)。
    const list = bar.querySelector(".docs-sheet-outer-container");
    if (list) {
      list.addEventListener("scroll", () => {
        if (!moving && openMenu()) closeMenu();
      }, { passive: true });
    }
  }

  // =====================================================================
  // 3. 並び替えのマウス操作 (+ 4. メニューの閉じ方)
  // =====================================================================

  /**
   * タブバーにドラッグでの並び替えを付ける。
   *
   * マウス操作の流れ:
   *   mousedown (タブの上)  … Sheets には渡さず、ドラッグ候補として覚える
   *   mousemove (縦に 5px 以上) … ドラッグ開始。青線でドロップ先を示す
   *   mouseup
   *     - ドラッグしていなければ → 普通のクリックとして Sheets に送り直す (シートの切り替え)
   *     - ドラッグしていれば     → moveTab で並び替える
   *
   * mousedown を Sheets に渡さないのは、Sheets 標準の横ドラッグが同時に動かないようにするため。
   */
  function addReorder(bar) {
    addMenuPlacement(bar);

    /** タブ一覧のスクロールする欄 (自動スクロールと青線の横位置に使う) */
    const list = bar.querySelector(".docs-sheet-outer-container");

    /**
     * ドラッグの状態。ドラッグ候補でなければ null。
     * { tab: 掴んだタブ, target: 押した要素, startX/startY: 押した位置,
     *   started: ドラッグが始まったか, to: ドロップ先の位置 (0 始まり) }
     */
    let drag = null;

    /** ドロップ先を示す青線。画面に固定 (position: fixed) で body に置く */
    const line = document.createElement("div");
    line.className = "gss-drop-line";

    /**
     * マウスの y から、どのタブの「前」に入るかを求める。
     * タブの上半分なら、そのタブの前。どのタブより下なら末尾 (tabs.length)。
     */
    const dropIndex = (y) => {
      const tabs = visibleTabs(bar);
      let i = tabs.findIndex((t) => {
        const r = t.getBoundingClientRect();
        return y < r.top + r.height / 2;
      });
      if (i < 0) i = tabs.length;
      return { i, tabs };
    };

    // --- mousedown: ドラッグ候補として覚える (capture で Sheets より先に受け取る) ---
    bar.addEventListener("mousedown", (e) => {
      // 自分で送り直したイベント・左ボタン以外・自動並び替え中は関与しない
      if (!ON || !e.isTrusted || e.button !== 0 || moving) return;

      // Shift / Ctrl / ⌘ / Option 付きのクリック (複数選択など) は Sheets にそのまま任せる
      if (e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return;

      // メニューが開いているときにシートを押したら、メニューを閉じるだけにする
      // (シートの切り替えやドラッグはしない)
      if (openMenu() && e.target.closest(".docs-sheet-tab")) {
        e.stopPropagation();
        e.preventDefault();
        closeMenu();
        swallowUntilUp();
        return;
      }

      const tab = e.target.closest(".docs-sheet-tab");
      // タブ以外 (追加ボタン等) や ▼ ボタンは Sheets に任せる
      if (!tab || e.target.closest(".docs-sheet-tab-dropdown, input, [contenteditable]")) return;
      // 名前変更中 (入力欄がある) なら、文字の選択などのために Sheets に任せる
      if (tab.querySelector("input, [contenteditable='true']")) return;

      e.stopPropagation();
      e.preventDefault();
      drag = { tab, target: e.target, startX: e.clientX, startY: e.clientY, started: false, to: -1 };
    }, true);

    // --- mousemove: ドラッグの開始と、青線・ドロップ先の更新 ---
    window.addEventListener("mousemove", (e) => {
      if (!drag) return;

      if (!drag.started) {
        // 少し動いただけ (クリックのぶれ) ではドラッグにしない
        if (Math.abs(e.clientY - drag.startY) < 5) return;
        drag.started = true;
        drag.tab.classList.add("gss-dragging"); // 掴んだタブを半透明に
        // 掴んだ時点で付いているホバーの見た目を外す
        // (ドラッグ中は styles.css でタブのホバー反応自体を止めている)
        bar.querySelectorAll(".goog-control-hover").forEach((t) => t.classList.remove("goog-control-hover"));
        document.documentElement.classList.add("gss-dragging-tab");
        document.body.appendChild(line);
      }

      // ドラッグ中のマウス移動は Sheets に渡さない
      e.stopPropagation();

      // 一覧の上端・下端に近づいたら自動でスクロールする
      if (list) {
        const lr = list.getBoundingClientRect();
        if (e.clientY < lr.top + 24) list.scrollTop -= 12;
        else if (e.clientY > lr.bottom - 24) list.scrollTop += 12;
      }

      // 青線を、ドロップ先のタブの境目に置く
      // (末尾に入るときは最後のタブの下端、それ以外は入る先のタブの上端)
      const { i, tabs } = dropIndex(e.clientY);
      const ref = tabs[i] || tabs[tabs.length - 1];
      const rr = ref.getBoundingClientRect();
      const base = (list || bar).getBoundingClientRect();
      const y = tabs[i] ? rr.top : rr.bottom;
      line.style.top = Math.round(y - 1.5) + "px"; // 線の太さ (3px) の半分だけ上へ
      line.style.left = base.left + 6 + "px";
      line.style.width = base.width - 12 + "px";

      // 「i 番目の前に入れる」を「移動後に何番目になるか」に直す。
      // 自分より下に入れるときは、自分が抜けた分 1 つ詰まる
      const from = tabs.indexOf(drag.tab);
      drag.to = i > from ? i - 1 : i;
    }, true);

    // --- mouseup: クリックとして送り直すか、並び替えを実行する ---
    window.addEventListener("mouseup", (e) => {
      if (!drag) return;
      const d = drag;
      drag = null;

      if (!d.started) {
        // ドラッグしなかった → 普通のクリックとして Sheets に送り直す (シートの切り替え)
        for (const t of ["mousedown", "mouseup", "click"]) fire(d.target, t, e.clientX, e.clientY);
        return;
      }

      // ドラッグの後片付け
      e.stopPropagation();
      d.tab.classList.remove("gss-dragging");
      document.documentElement.classList.remove("gss-dragging-tab");
      line.remove();

      // 位置が変わるときだけ並び替える
      const from = visibleTabs(bar).indexOf(d.tab);
      if (d.to >= 0 && d.to !== from) moveTab(bar, d.tab, d.to);
    }, true);
  }

  // =====================================================================
  // 起動
  // =====================================================================
  //
  // document_start で動くので、この時点ではタブバーはまだ無い。
  // DOM が組み上がるのを待ち、タブバーが現れたら init() する。

  const start = () => {
    if (init()) return;
    // まだ無ければ、DOM の変化を見張って現れた時点で取り付ける
    const mo = new MutationObserver(() => init() && mo.disconnect());
    mo.observe(document.documentElement, { childList: true, subtree: true });
  };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
