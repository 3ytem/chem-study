/* Chem Study app — lessons, smart practice, flashcards, cram tests. */
(() => {
  "use strict";

  const TOPICS = window.CHEM.topics;
  const E = window.Engine;
  const app = document.getElementById("app");
  const KEY = "chemstudy.v1";
  const modal = document.getElementById("modal");
  const modalText = document.getElementById("modalText");
  const modalYes = document.getElementById("modalYes");
  const modalNo = document.getElementById("modalNo");

  /* ---------- persistence ---------- */

  function defaults() {
    return {
      v: 1,
      theme: document.documentElement.dataset.theme || "light",
      progress: {
        q: {},
        stats: { streak: 0, lastDay: null, answeredToday: 0, answered: 0, right: 0 },
      },
      lessons: {},
    };
  }

  function load() {
    const base = defaults();
    try {
      const raw = JSON.parse(localStorage.getItem(KEY));
      if (raw && raw.v === 1) {
        base.theme = raw.theme || base.theme;
        base.lessons = raw.lessons || {};
        if (raw.progress) {
          base.progress.q = raw.progress.q || {};
          base.progress.stats = Object.assign(base.progress.stats, raw.progress.stats || {});
        }
      }
    } catch (e) {
      /* corrupted store — start clean */
    }
    return base;
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(store));
    } catch (e) {
      /* private mode — keep working in memory */
    }
  }

  let store = load();
  document.documentElement.dataset.theme = store.theme;

  /* ---------- helpers ---------- */

  const esc = (s) =>
    String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  /** Render the content markup used in the source data: ^{sup} _{sub} **bold** *italic* */
  function fmt(s) {
    return String(s == null ? "" : s)
      .replace(/\^\{([^}]*)\}/g, "<sup>$1</sup>")
      .replace(/_\{([^}]*)\}/g, "<sub>$1</sub>")
      .replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>")
      .replace(/\*([^*]+)\*/g, "<i>$1</i>");
  }

  const topicById = (id) => TOPICS.find((t) => t.id === id) || null;
  const idxOf = (t) => TOPICS.indexOf(t) + 1;
  const pct = (x) => Math.round(x * 100);
  const readKey = (tid, i) => `${tid}/${i}`;
  const isRead = (tid, i) => !!store.lessons[readKey(tid, i)];
  const modeLabel = { smart: "Smart practice", cram: "Cram test", flash: "Flashcards" };
  const typeLabel = { mc: "Multiple choice", free: "Type the answer", blank: "Fill in the blanks", open: "Short answer" };

  /* ---------- routing ---------- */

  let quiz = null;
  let tab = "learn";
  let lastTid = null;

  function parseRoute() {
    const h = location.hash || "#/";
    const m = h.match(/^#\/t\/([a-z0-9_-]+)(?:\/l\/(\d+))?$/i);
    if (m) return { view: "topic", id: m[1], lesson: m[2] != null ? parseInt(m[2], 10) : null };
    return { view: "home" };
  }

  function render() {
    if (quiz) {
      renderQuiz();
      return;
    }
    const r = parseRoute();
    if (r.view === "topic" && topicById(r.id)) renderTopic(r);
    else renderHome();
  }

  window.addEventListener("hashchange", () => {
    const r = parseRoute();
    quiz = null;
    closeModal();
    if (r.view === "home" || r.id !== lastTid) tab = "learn";
    lastTid = r.id || null;
    render();
    window.scrollTo({ top: 0 });
  });

  /* ---------- theme & reset ---------- */

  document.getElementById("themeToggle").addEventListener("click", () => {
    store.theme = store.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = store.theme;
    save();
  });

  document.getElementById("resetAll").addEventListener("click", () => {
    ask("Reset all progress? Every answer, schedule, and lesson mark in this browser will be cleared.", "Reset everything", () => {
      store = defaults();
      store.theme = document.documentElement.dataset.theme;
      save();
      quiz = null;
      render();
    });
  });

  /* ---------- modal ---------- */

  let modalCb = null;
  function ask(text, yesLabel, cb) {
    modalText.textContent = text;
    modalYes.textContent = yesLabel || "Confirm";
    modalCb = cb;
    modal.hidden = false;
    modalYes.focus();
  }
  function closeModal() {
    modal.hidden = true;
    modalCb = null;
  }
  modalNo.addEventListener("click", closeModal);
  modalYes.addEventListener("click", () => {
    const cb = modalCb;
    closeModal();
    if (cb) cb();
  });
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });

  /* ---------- home ---------- */

  function renderHome() {
    const s = store.progress.stats;
    const due = E.dueCount(TOPICS, store.progress);
    const fresh = E.newCount(TOPICS, store.progress);
    const acc = s.answered ? Math.round((s.right / s.answered) * 100) : null;
    const totalQ = TOPICS.reduce((n, t) => n + t.qs.length, 0);
    const totalL = TOPICS.reduce((n, t) => n + t.lessons.length, 0);

    const cards = TOPICS.map((t, i) => {
      const m = pct(E.mastery(t, store.progress));
      const tDue = E.dueCount(TOPICS, store.progress, t.id);
      const pill = tDue
        ? `<span class="chip due pill">${tDue} due</span>`
        : m === 100
          ? `<span class="chip ok pill">Mastered</span>`
          : "";
      return `
      <a class="topic-card" href="#/t/${t.id}">
        <span class="topic-num">TOPIC 0${i + 1} · ${t.qs.length} questions</span>
        ${pill}
        <h3>${esc(t.title)}</h3>
        <p class="blurb">${esc(t.blurb)}</p>
        <div class="mastery"><div class="bar"><i style="width:${m}%"></i></div><b>${m}%</b></div>
      </a>`;
    }).join("");

    app.innerHTML = `
    <section class="hero">
      <div class="hero-copy">
        <div class="eyebrow">Chemistry · ${totalL} short lessons · ${totalQ} questions</div>
        <h1>Learn it once.<br>Recall it cold.</h1>
        <p class="lede">Five focused topics from the review notes. Read a short lesson, then practice with questions that return exactly when your memory needs them.</p>
        <div class="hero-actions">
          <button class="btn primary" data-start="smart">Start smart review</button>
          <a class="btn ghost" href="#/t/${TOPICS[0].id}">Browse lessons</a>
        </div>
        <p class="hero-note">No accounts. No noise. Everything stays in this browser.</p>
      </div>
      <aside class="review-panel">
        <div class="eyebrow">Today</div>
        <div class="review-big">
          <span class="num">${due}</span>
          <span class="lbl">question${due === 1 ? "" : "s"} due for review</span>
        </div>
        <div class="review-meta">
          <span>${fresh} new</span>
          <span>${s.answeredToday || 0} answered today</span>
        </div>
        <button class="btn primary" data-start="smart">${due || fresh ? "Start smart review" : "Start a refresher"}</button>
        <span class="hero-note">${due ? "The queue leads with what's due, then fills with new questions." : "Nothing overdue — you'll get a light refresher and new questions."}</span>
      </aside>
    </section>

    <div class="stats-strip">
      <div class="stat"><div class="v">${s.streak || 0}</div><div class="k">Day streak</div></div>
      <div class="stat"><div class="v">${s.answeredToday || 0}</div><div class="k">Answered today</div></div>
      <div class="stat"><div class="v">${acc == null ? "—" : acc + "%"}</div><div class="k">Overall accuracy</div></div>
    </div>

    <div class="section-head"><h2>Topics</h2><span>${totalQ} questions · ${totalL} lesson sections</span></div>
    <div class="topic-grid">${cards}</div>`;

    window.scrollTo({ top: 0 });
  }

  /* ---------- topic page ---------- */

  function renderTopic(r) {
    const t = topicById(r.id);
    const li = Math.min(Math.max(r.lesson == null ? 0 : r.lesson, 0), t.lessons.length - 1);
    if (r.lesson != null) tab = "learn";
    const m = pct(E.mastery(t, store.progress));
    const tDue = E.dueCount(TOPICS, store.progress, t.id);
    const tNew = E.newCount(TOPICS, store.progress, t.id);

    app.innerHTML = `
    <div class="crumbs"><a href="#/">← All topics</a></div>
    <header class="topic-head">
      <div>
        <div class="eyebrow">Topic 0${idxOf(t)} · ${t.lessons.length} lesson sections · ${t.qs.length} questions</div>
        <h1>${esc(t.title)}</h1>
        <p class="blurb">${esc(t.blurb)}</p>
      </div>
      <div class="topic-aside">
        <div class="pct">${m}%</div>
        <div class="cap">mastered</div>
      </div>
    </header>
    <div class="tabs" role="tablist">
      <button class="tab ${tab === "learn" ? "active" : ""}" data-tab="learn" role="tab" aria-selected="${tab === "learn"}">Learn</button>
      <button class="tab ${tab === "practice" ? "active" : ""}" data-tab="practice" role="tab" aria-selected="${tab === "practice"}">Practice${tDue ? ` · ${tDue} due` : ""}</button>
    </div>
    <div id="tabBody"></div>`;

    if (tab === "learn") renderLearn(t, li);
    else renderPractice(t, tDue, tNew);
  }

  function renderLearn(t, li) {
    const L = t.lessons[li];
    const list = t.lessons
      .map((x, i) => {
        const read = isRead(t.id, i);
        return `<a class="${i === li ? "current" : ""}" href="#/t/${t.id}/l/${i}">
          <span class="n">${String(i + 1).padStart(2, "0")}</span>
          <span>${esc(x.title)}</span>
          ${read ? '<span class="tick" aria-label="studied">✓</span>' : ""}
        </a>`;
      })
      .join("");
    const last = li === t.lessons.length - 1;
    const nextHref = `#/t/${t.id}/l/${li + 1}`;
    const prevHref = `#/t/${t.id}/l/${li - 1}`;

    document.getElementById("tabBody").innerHTML = `
    <div class="learn-wrap">
      <nav class="lesson-list" aria-label="Lesson sections">${list}</nav>
      <article class="lesson-card">
        <div class="kicker"><span>Section ${li + 1} of ${t.lessons.length}</span><span>·</span><span>≈ 2 min</span></div>
        <h2>${esc(L.title)}</h2>
        <p class="lesson-intro">${fmt(L.intro)}</p>
        <div class="lesson-body">${fmt(L.board)}</div>
        <div class="lesson-foot">
          <div class="done">
            <button class="tickbadge ${isRead(t.id, li) ? "on" : ""}" data-read="${li}" aria-pressed="${isRead(t.id, li)}" aria-label="Mark section studied" title="Mark section studied">✓</button>
            <span class="linkbtn" style="cursor:default;text-decoration:none">${isRead(t.id, li) ? "Studied" : "Mark as studied"}</span>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            ${li > 0 ? `<a class="btn ghost small" href="${prevHref}">← Previous</a>` : ""}
            ${last
              ? `<button class="btn primary small" data-tab="practice">Practice this topic →</button>`
              : `<a class="btn primary small" href="${nextHref}">Next section →</a>`}
          </div>
        </div>
      </article>
    </div>`;
  }

  function renderPractice(t, tDue, tNew) {
    const s = store.progress.stats;
    const m = pct(E.mastery(t, store.progress));
    let answered = 0;
    let right = 0;
    let mistakes = 0;
    t.qs.forEach((q, i) => {
      const e = store.progress.q[`${t.id}:${i}`];
      if (e) {
        answered += e.right + e.wrong;
        right += e.right;
        if (e.wrong > 0) mistakes++;
      }
    });
    const acc = answered ? Math.round((right / answered) * 100) : null;

    document.getElementById("tabBody").innerHTML = `
    <div class="practice-grid">
      <div class="mode-card">
        <span class="k">01 · Adaptive</span>
        <h3>Smart practice</h3>
        <p>Due questions first, then new ones. Correct answers push the question further out; misses bring it back.</p>
        <div class="meta">${tDue} due · ${tNew} new</div>
        <button class="btn primary" data-start="smart" data-topic="${t.id}">Start practice</button>
      </div>
      <div class="mode-card">
        <span class="k">02 · Recall</span>
        <h3>Flashcards</h3>
        <p>Question on the front, answer on the back. Grade yourself honestly — the schedule adapts either way.</p>
        <div class="meta">${Math.min(tDue + tNew, 12) || Math.min(t.qs.length, 12)} cards</div>
        <button class="btn" data-start="flash" data-topic="${t.id}">Start flashcards</button>
      </div>
      <div class="mode-card">
        <span class="k">03 · Test</span>
        <h3>Cram test</h3>
        <p>Every question in this topic, shuffled. Results count toward your accuracy but not your review schedule.</p>
        <div class="meta">${Math.min(t.qs.length, 20)} questions</div>
        <button class="btn" data-start="cram" data-topic="${t.id}">Start cram test</button>
      </div>
    </div>
    <div class="practice-foot">
      <span><b>${answered}</b> answers logged</span>
      <span><b>${acc == null ? "—" : acc + "%"}</b> accuracy here</span>
      <span><b>${m}%</b> mastery</span>
      ${mistakes ? `<button class="linkbtn" data-start="mistakes" data-topic="${t.id}">Review ${mistakes} question${mistakes === 1 ? "" : "s"} you've missed</button>` : ""}
    </div>`;
  }

  /* ---------- session flow ---------- */

  function startSession(mode, topicId, items) {
    if (!items.length) {
      quiz = { mode, topicId, items: [], idx: 0, results: [], startedAt: Date.now(), requeued: new Set(), responded: false, result: null, hintShown: false, pick: null, values: null, entered: "", openDraft: null, flipped: false, done: true };
      renderQuiz();
      return;
    }
    quiz = {
      mode,
      topicId,
      items,
      idx: 0,
      results: [],
      startedAt: Date.now(),
      requeued: new Set(),
      responded: false,
      result: null,
      hintShown: false,
      pick: null,
      values: null,
      entered: "",
      openDraft: null,
      flipped: false,
      done: false,
    };
    renderQuiz();
    window.scrollTo({ top: 0 });
  }

  function startMode(mode, topicId) {
    const tid = topicId || null;
    if (mode === "smart") {
      startSession("smart", tid, E.smartQueue(TOPICS, store.progress, tid, 15));
    } else if (mode === "cram") {
      startSession("cram", tid, E.cramQueue(TOPICS, tid, 20));
    } else if (mode === "flash") {
      startSession("flash", tid, E.flashQueue(TOPICS, store.progress, tid, 12));
    } else if (mode === "mistakes") {
      const pool = E.allQuestions(TOPICS, tid)
        .map((item) => ({ item, entry: store.progress.q[item.qid] }))
        .filter((x) => x.entry && x.entry.wrong > 0)
        .sort((a, b) => b.entry.wrong - a.entry.wrong)
        .slice(0, 10)
        .map((x) => x.item);
      startSession("smart", tid, pool);
    }
  }

  function currentItem() {
    return quiz.items[quiz.idx];
  }

  function finalize(ok, extra) {
    if (quiz.responded) return;
    const item = currentItem();
    quiz.responded = true;
    if (quiz.mode !== "cram") E.grade(store.progress, item.qid, ok, { hint: quiz.hintShown });
    E.recordAnswer(store.progress, ok);
    const sched = quiz.mode === "cram" ? null : E.intervalLabel(store.progress.q[item.qid].box);
    quiz.result = Object.assign({ ok, sched }, extra || {});
    quiz.results.push({ qid: item.qid, ok });
    if (!ok && quiz.mode !== "cram" && !quiz.requeued.has(item.qid)) {
      quiz.requeued.add(item.qid);
      quiz.items.push(Object.assign({}, item));
    }
    save();
    renderQuiz();
  }

  function nextQuestion() {
    quiz.idx += 1;
    quiz.responded = false;
    quiz.result = null;
    quiz.hintShown = false;
    quiz.pick = null;
    quiz.values = null;
    quiz.entered = "";
    quiz.openDraft = null;
    quiz.flipped = false;
    if (quiz.idx >= quiz.items.length) quiz.done = true;
    renderQuiz();
  }

  function showHint() {
    if (!quiz || quiz.responded || quiz.mode === "flash") return;
    quiz.hintShown = true;
    renderQuiz();
  }

  /* ---------- quiz rendering ---------- */

  function quizContextLabel() {
    if (!quiz.topicId) return "All topics";
    const t = topicById(quiz.topicId);
    return t ? t.title : "All topics";
  }

  function renderQuiz() {
    if (!quiz) return;
    if (quiz.done) return renderSummary();

    const item = currentItem();
    const q = item.q;
    const total = quiz.items.length;
    const n = quiz.idx + 1;
    const bar = Math.round((quiz.idx / total) * 100);

    const head = `
      <div class="quiz-top">
        <button class="btn ghost small exit" data-exit>← Exit</button>
        <div class="quiz-title">${esc(quizContextLabel())} · ${modeLabel[quiz.mode]}</div>
        <div class="quiz-count">${n} / ${total}</div>
      </div>
      <div class="progress"><i style="width:${bar}%"></i></div>`;

    if (quiz.mode === "flash") {
      app.innerHTML = `<div class="quiz">${head}${flashHTML(q)}</div>`;
    } else {
      app.innerHTML = `<div class="quiz">${head}${questionHTML(q)}</div>`;
      focusAnswer();
    }
  }

  function questionHTML(q) {
    const hintBtn = q.hint && !quiz.responded
      ? `<button class="linkbtn" data-hint type="button">Hint</button>`
      : "";
    let body = "";

    if (q.t === "mc") {
      body = `<div class="options" role="group" aria-label="Answer options">${q.o
        .map((opt, i) => {
          let cls = "";
          if (quiz.responded) {
            if (i === q.a) cls = "good";
            else if (i === quiz.pick) cls = "bad";
            else cls = "dim";
          }
          return `<button class="option ${cls}" data-answer="${i}" type="button" ${quiz.responded ? "disabled" : ""}>
            <span class="key">${i + 1}</span><span>${fmt(opt)}</span>
          </button>`;
        })
        .join("")}</div>`;
    } else if (q.t === "free") {
      body = `<form data-submit="free" class="answer-row">
        <input class="tin" name="answer" type="text" autocomplete="off" autocapitalize="off" spellcheck="false"
          placeholder="${esc(q.ph || "Type your answer…")}" value="${esc(quiz.entered || "")}" ${quiz.responded ? "disabled" : ""}>
        ${quiz.responded ? "" : '<button class="btn primary" type="submit">Check</button>'}
      </form>`;
    } else if (q.t === "blank") {
      const parts = q.q.split("___");
      let flow = "";
      parts.forEach((p, i) => {
        flow += fmt(p);
        if (i < parts.length - 1) {
          const v = quiz.values ? quiz.values[i] || "" : "";
          const per = quiz.result && quiz.result.per ? quiz.result.per[i] : null;
          const cls = quiz.responded && per ? (per.ok ? "good" : "bad") : "";
          flow += `<input class="blank-input ${cls}" data-bi="${i}" type="text" autocomplete="off" autocapitalize="off" spellcheck="false"
            aria-label="Blank ${i + 1}" value="${esc(v)}" ${quiz.responded ? "disabled" : ""} style="width:${Math.max(7, Math.min(16, (q.blanks[i] && (q.blanks[i].accept[0] || "").length + 4) || 10))}em">`;
        }
      });
      body = `<form data-submit="blank">
        <div class="qtext">${flow}</div>
        ${quiz.responded ? "" : '<div class="answer-row"><button class="btn primary" type="submit">Check answers</button></div>'}
      </form>`;
    } else if (q.t === "open") {
      const pending = quiz.openDraft != null;
      body = `<form data-submit="open">
        <textarea class="tin" name="answer" rows="3" placeholder="Answer in your own words…" ${quiz.responded || pending ? "disabled" : ""}>${esc(quiz.entered || "")}</textarea>
        ${!quiz.responded && !pending ? '<div class="answer-row"><button class="btn primary" type="submit">Check</button></div>' : ""}
      </form>`;
      if (pending && !quiz.responded) {
        body += `<div class="fb">
          <div class="fb-head"><span class="status" style="color:var(--warn)">Compare with the model answer</span></div>
          <div class="fb-answer"><b>${fmt(E.correctText(q))}</b></div>
          <p class="fb-exp">Did your answer cover the same ideas? Grade yourself honestly.</p>
          <div class="selfgrade">
            <button class="btn primary" data-self="1" type="button">I had it</button>
            <button class="btn ghost" data-self="0" type="button">I missed it</button>
          </div>
        </div>`;
      }
    }

    const hint = quiz.hintShown && q.hint ? `<div class="hintbox"><b>Hint</b> ${fmt(q.hint)}</div>` : "";
    const fb = quiz.responded ? feedbackHTML(q) : "";

    return `
    <div class="qcard">
      <div class="qhead">
        <span class="qtype">${typeLabel[q.t] || "Question"}</span>
        ${hintBtn}
      </div>
      <div class="qtext">${fmt(q.q)}</div>
      ${body}
      ${hint}
      ${fb}
    </div>`;
  }

  function feedbackHTML(q) {
    const ok = quiz.result ? quiz.result.ok : false;
    const sched = quiz.result && quiz.result.sched;
    const isLast = quiz.idx === quiz.items.length - 1;
    const answer = ok ? "" : `<div class="fb-answer">Answer: <b>${fmt(E.correctText(q))}</b></div>`;
    const exp = q.exp ? `<p class="fb-exp">${fmt(q.exp)}</p>` : "";
    return `<div class="fb ${ok ? "ok" : "bad"}">
      <div class="fb-head">
        <span class="status">${ok ? "Correct" : "Not quite"}</span>
        ${sched ? `<span class="sched">next review ${sched}</span>` : ""}
      </div>
      ${answer}
      ${exp}
      <button class="btn primary" data-next type="button">${isLast ? "See results" : "Next question"} →</button>
    </div>`;
  }

  function flashHTML(q) {
    const front = fmt(q.q.replace(/___/g, "____"));
    if (!quiz.flipped) {
      return `<div class="qcard flashcard">
        <div class="qhead"><span class="qtype">Flashcard · ${quiz.idx + 1} of ${quiz.items.length}</span></div>
        <div class="front-text">${front}</div>
        <button class="btn primary" data-flip type="button">Show answer</button>
        <p class="hero-note" style="margin-top:14px">Space to flip</p>
      </div>`;
    }
    return `<div class="qcard flashcard">
      <div class="qhead"><span class="qtype">Flashcard · ${quiz.idx + 1} of ${quiz.items.length}</span></div>
      <div class="front-text">${front}</div>
      <div class="back">
        <span class="lbl">Answer</span>
        ${fmt(E.flashAnswer(q))}
        ${q.exp ? `<div class="exp">${fmt(q.exp)}</div>` : ""}
      </div>
      <div class="grade-row">
        <button class="btn ghost" data-grade="0" type="button">Missed <span style="color:var(--muted)">(1)</span></button>
        <button class="btn primary" data-grade="1" type="button">Got it <span style="opacity:.7">(2)</span></button>
      </div>
    </div>`;
  }

  function focusAnswer() {
    const q = currentItem() && currentItem().q;
    if (!q || quiz.responded || quiz.openDraft != null) return;
    requestAnimationFrame(() => {
      const el = app.querySelector(".blank-input, input.tin, textarea.tin");
      if (el) el.focus({ preventScroll: true });
    });
  }

  /* ---------- summary ---------- */

  function renderSummary() {
    const results = quiz.results;
    const attempts = results.length;
    const right = results.filter((r) => r.ok).length;
    const acc = attempts ? Math.round((right / attempts) * 100) : 0;
    const secs = Math.round((Date.now() - quiz.startedAt) / 1000);
    const time = secs >= 60 ? `${Math.floor(secs / 60)} min ${secs % 60} s` : `${secs} s`;
    const seen = new Set();
    const missed = [];
    for (const r of results) {
      if (!r.ok && !seen.has(r.qid)) {
        seen.add(r.qid);
        missed.push(r.qid);
      }
    }
    const byQid = new Map(E.allQuestions(TOPICS, quiz.topicId).map((x) => [x.qid, x]));
    const missedHTML = missed
      .map((qid) => {
        const item = byQid.get(qid);
        if (!item) return "";
        return `<details class="m">
          <summary><span class="mark">✗</span><span>${fmt(item.q.q)}</span></summary>
          <div class="m-body">
            <div><b>Answer:</b> ${fmt(E.correctText(item.q))}</div>
            ${item.q.exp ? `<div style="margin-top:6px">${fmt(item.q.exp)}</div>` : ""}
          </div>
        </details>`;
      })
      .join("");

    const backHash = quiz.topicId ? `#/t/${quiz.topicId}` : "#/";
    const backLabel = quiz.topicId ? "Back to topic" : "Back to topics";

    app.innerHTML = `<div class="summary">
      <div class="summary-card">
        <div class="eyebrow">Session complete · ${modeLabel[quiz.mode]}</div>
        <div class="big-pct">${acc}%</div>
        <p class="sub">${right} of ${attempts} correct · ${time}</p>
        <div class="summary-actions">
          ${missed.length ? `<button class="btn" data-retry type="button">Retry missed (${missed.length})</button>` : ""}
          <a class="btn primary" href="${backHash}">${backLabel}</a>
          <a class="btn ghost" href="#/">Home</a>
        </div>
        ${missedHTML ? `<div class="missed"><div class="eyebrow" style="margin-top:6px">Missed this session</div>${missedHTML}</div>` : ""}
      </div>
    </div>`;

    quiz.missed = missed;
    quiz.byQid = byQid;
  }

  /* ---------- actions ---------- */

  document.addEventListener("click", (e) => {
    const t = e.target.closest("button, a");
    if (!t) return;

    if (t.hasAttribute("data-start")) {
      e.preventDefault();
      startMode(t.getAttribute("data-start"), t.getAttribute("data-topic") || null);
      return;
    }
    if (t.hasAttribute("data-tab")) {
      e.preventDefault();
      tab = t.getAttribute("data-tab");
      const r = parseRoute();
      renderTopic(r);
      return;
    }
    if (t.hasAttribute("data-read")) {
      const r = parseRoute();
      const key = readKey(r.id, parseInt(t.getAttribute("data-read"), 10));
      if (store.lessons[key]) delete store.lessons[key];
      else store.lessons[key] = true;
      save();
      renderTopic(r);
      return;
    }
    if (!quiz) return;

    if (t.hasAttribute("data-exit")) {
      ask("End this session? Questions you've already answered are saved.", "End session", () => {
        quiz = null;
        render();
      });
      return;
    }
    if (t.hasAttribute("data-answer") && !quiz.responded && quiz.mode !== "flash") {
      const i = parseInt(t.getAttribute("data-answer"), 10);
      quiz.pick = i;
      finalize(i === currentItem().q.a);
      return;
    }
    if (t.hasAttribute("data-hint")) {
      showHint();
      return;
    }
    if (t.hasAttribute("data-next")) {
      nextQuestion();
      return;
    }
    if (t.hasAttribute("data-flip") && quiz.mode === "flash" && !quiz.flipped) {
      quiz.flipped = true;
      renderQuiz();
      return;
    }
    if (t.hasAttribute("data-grade") && quiz.mode === "flash" && quiz.flipped && !quiz.responded) {
      finalize(t.getAttribute("data-grade") === "1");
      return;
    }
    if (t.hasAttribute("data-self") && quiz.openDraft != null && !quiz.responded) {
      finalize(t.getAttribute("data-self") === "1");
      return;
    }
    if (t.hasAttribute("data-retry") && quiz && quiz.done) {
      const items = (quiz.missed || []).map((qid) => quiz.byQid.get(qid)).filter(Boolean);
      startSession("smart", quiz.topicId, items);
      return;
    }
  });

  document.addEventListener("submit", (e) => {
    const form = e.target.closest("form[data-submit]");
    if (!form || !quiz || quiz.responded) return;
    e.preventDefault();
    const kind = form.getAttribute("data-submit");
    const q = currentItem().q;

    if (kind === "free") {
      const text = form.querySelector("input[name=answer]").value;
      quiz.entered = text;
      const res = E.checkAnswer(q, { text });
      finalize(res.ok);
    } else if (kind === "blank") {
      const inputs = [...form.querySelectorAll(".blank-input")];
      const values = inputs.map((i) => i.value);
      quiz.values = values;
      const res = E.checkAnswer(q, { values });
      finalize(res.ok, { per: res.per });
    } else if (kind === "open") {
      const text = form.querySelector("textarea[name=answer]").value;
      quiz.entered = text;
      const res = E.checkAnswer(q, { text });
      if (res.ok) {
        finalize(true);
      } else {
        quiz.openDraft = text;
        renderQuiz();
      }
    }
  });

  document.addEventListener("keydown", (e) => {
    if (!modal.hidden) {
      if (e.key === "Escape") closeModal();
      return;
    }
    if (!quiz || quiz.done) return;
    const typing = e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA");

    if (quiz.mode === "flash") {
      if ((e.key === " " || e.key === "Enter") && !typing) {
        e.preventDefault();
        if (!quiz.flipped) {
          quiz.flipped = true;
          renderQuiz();
        }
      } else if (quiz.flipped && !quiz.responded) {
        if (e.key === "1") finalize(false);
        if (e.key === "2") finalize(true);
      }
      return;
    }

    if (e.key === "Escape") {
      ask("End this session? Questions you've already answered are saved.", "End session", () => {
        quiz = null;
        render();
      });
      return;
    }
    if (quiz.responded) {
      if (e.key === "Enter") {
        e.preventDefault();
        nextQuestion();
      }
      return;
    }
    if ((e.key === "h" || e.key === "H") && !typing) {
      showHint();
      return;
    }
    if (typing) return;
    if (/^[1-9]$/.test(e.key) && currentItem().q.t === "mc") {
      const i = parseInt(e.key, 10) - 1;
      if (i < currentItem().q.o.length) {
        quiz.pick = i;
        finalize(i === currentItem().q.a);
      }
    }
  });

  /* ---------- boot ---------- */

  render();
})();
