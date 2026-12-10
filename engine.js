/* Chem Study engine — answer checking, scheduling, and session queues.
   Pure logic: runs in the browser as window.Engine and in Node for tests. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.Engine = api;
})(typeof window !== "undefined" ? window : undefined, function () {
  "use strict";

  const DAY = 86400000;
  const INTERVALS = [0, 1, 2, 4, 8, 16, 32]; // days per box
  const MAX_BOX = 6;
  const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹";

  /* ---------- text normalization & answer matching ---------- */

  function norm(value) {
    if (value == null) return "";
    let v = String(value).toLowerCase();
    v = v.replace(/[−–—]/g, "-"); // unicode minus/dashes
    v = v.replace(/[×✕✖·∙*]/g, "x"); // multiplication signs
    v = v.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, (d) => String(SUP.indexOf(d)));
    v = v.replace(/⁻/g, "-").replace(/⁺/g, "+");
    v = v.replace(/[\s,]/g, ""); // spaces and thousands separators
    v = v.replace(/\^/g, ""); // 10^-7 → 10-7
    v = v.replace(/[“”„]/g, '"').replace(/[‘’]/g, "'");
    return v;
  }

  function levenshtein(a, b) {
    if (a === b) return 0;
    const m = a.length, n = b.length;
    if (Math.abs(m - n) > 3) return 99;
    const prev = new Array(n + 1);
    for (let j = 0; j <= n; j++) prev[j] = j;
    for (let i = 1; i <= m; i++) {
      let last = prev[0];
      prev[0] = i;
      for (let j = 1; j <= n; j++) {
        const tmp = prev[j];
        prev[j] = Math.min(
          prev[j] + 1,
          prev[j - 1] + 1,
          last + (a[i - 1] === b[j - 1] ? 0 : 1),
        );
        last = tmp;
      }
    }
    return prev[n];
  }

  function matchesOne(input, accepted) {
    const n = norm(input);
    if (!n) return false;
    const a = norm(accepted);
    if (!a) return false;
    if (n === a) return true;
    // Allow the answer inside a short phrase ("it is a compound").
    if (a.length >= 3 && n.includes(a)) return true;
    return false;
  }

  function answerMatches(input, accepts, rejects) {
    const n = norm(input);
    if (!n) return { ok: false, close: false };
    const list = (accepts || []).map(norm).filter(Boolean);
    const rej = (rejects || []).map(norm).filter(Boolean);
    let ok = list.some((a) => matchesOne(n, a));
    if (ok && rej.some((r) => r.length >= 2 && n.includes(r))) ok = false;
    let close = false;
    if (!ok && list.length) {
      close = list.some((a) => {
        const limit = Math.max(1, Math.floor(a.length * 0.18));
        return levenshtein(n, a) <= limit;
      });
    }
    return { ok, close };
  }

  /* ---------- per-question grading ---------- */

  /** response shapes:
   *  mc    { index }
   *  free  { text }
   *  blank { values: [string, ...] }
   *  open  { text, selfGraded?: boolean }  (selfGraded overrides keyword result)
   */
  function checkAnswer(q, response) {
    response = response || {};
    if (q.t === "mc") return { ok: response.index === q.a };
    if (q.t === "free") {
      const r = answerMatches(response.text, q.accept);
      return { ok: r.ok, close: r.close };
    }
    if (q.t === "blank") {
      const values = response.values || [];
      const per = (q.blanks || []).map((b, i) => answerMatches(values[i], b.accept, b.reject));
      return { ok: per.every((p) => p.ok), per };
    }
    if (q.t === "open") {
      if (typeof response.selfGraded === "boolean") return { ok: response.selfGraded };
      const text = norm(response.text);
      const groups = q.keys || [];
      const ok =
        !!text &&
        groups.length > 0 &&
        groups.every((group) => group.some((k) => text.includes(norm(k))));
      return { ok, keyword: true };
    }
    return { ok: false };
  }

  /* ---------- display helpers ---------- */

  function correctText(q) {
    if (q.t === "mc") return q.o[q.a];
    if (q.t === "free") return q.show || (q.accept && q.accept[0]) || "";
    if (q.t === "blank")
      return (q.blanks || []).map((b, i) => `${i + 1}. ${b.show || (b.accept && b.accept[0]) || "—"}`).join("   ");
    if (q.t === "open") return q.model || "";
    return "";
  }

  function flashAnswer(q) {
    return correctText(q);
  }

  /* ---------- scheduling ---------- */

  function ensureQ(progress, qid) {
    if (!progress.q[qid]) {
      progress.q[qid] = { box: 0, due: 0, reps: 0, right: 0, wrong: 0, seen: false, last: null };
    }
    return progress.q[qid];
  }

  function grade(progress, qid, ok, opts) {
    opts = opts || {};
    const s = ensureQ(progress, qid);
    const now = Date.now();
    s.seen = true;
    s.reps += 1;
    s.last = ok ? (opts.hint ? "hard" : "good") : "again";
    if (ok) {
      s.right += 1;
      if (opts.hint) {
        s.box = Math.max(1, s.box);
        s.due = now + DAY;
      } else {
        s.box = Math.min(s.box + 1, MAX_BOX);
        s.due = now + INTERVALS[s.box] * DAY;
      }
    } else {
      s.wrong += 1;
      s.box = Math.max(0, s.box - 1);
      s.due = now;
    }
    return s;
  }

  function dayKey(ts) {
    const d = ts ? new Date(ts) : new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function touchDay(stats, now) {
    now = now || Date.now();
    const key = dayKey(now);
    if (stats.lastDay === key) return;
    const yKey = dayKey(now - DAY);
    stats.streak = stats.lastDay === yKey ? (stats.streak || 0) + 1 : 1;
    stats.lastDay = key;
    stats.answeredToday = 0;
  }

  function recordAnswer(progress, ok) {
    touchDay(progress.stats);
    progress.stats.answeredToday = (progress.stats.answeredToday || 0) + 1;
    progress.stats.answered = (progress.stats.answered || 0) + 1;
    if (ok) progress.stats.right = (progress.stats.right || 0) + 1;
  }

  function dueLabel(ms) {
    if (ms <= 0) return "now";
    const d = ms / DAY;
    if (d < 0.9) return "today";
    if (d < 1.9) return "tomorrow";
    return `in ${Math.round(d)} days`;
  }

  function intervalLabel(box) {
    return dueLabel(INTERVALS[Math.min(box, MAX_BOX)] * DAY);
  }

  /* ---------- topic stats & queues ---------- */

  function allQuestions(topics, topicId) {
    const result = [];
    for (const t of topics) {
      if (topicId && t.id !== topicId) continue;
      t.qs.forEach((q, i) => result.push({ qid: `${t.id}:${i}`, tid: t.id, q }));
    }
    return result;
  }

  function mastery(topic, progress) {
    if (!topic.qs.length) return 0;
    let sum = 0;
    topic.qs.forEach((q, i) => {
      const s = progress.q[`${topic.id}:${i}`];
      sum += Math.min((s && s.box) || 0, 5) / 5;
    });
    return sum / topic.qs.length;
  }

  function dueCount(topics, progress, topicId, now) {
    now = now || Date.now();
    return allQuestions(topics, topicId).filter(({ qid }) => {
      const s = progress.q[qid];
      return s && s.seen && s.due <= now;
    }).length;
  }

  function newCount(topics, progress, topicId) {
    return allQuestions(topics, topicId).filter(({ qid }) => !(progress.q[qid] && progress.q[qid].seen)).length;
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function smartQueue(topics, progress, topicId, limit, now) {
    limit = limit || 15;
    now = now || Date.now();
    const pool = allQuestions(topics, topicId);
    const due = pool
      .filter(({ qid }) => progress.q[qid] && progress.q[qid].seen && progress.q[qid].due <= now)
      .sort((a, b) => progress.q[a.qid].due - progress.q[b.qid].due);
    const fresh = shuffle(pool.filter(({ qid }) => !(progress.q[qid] && progress.q[qid].seen)));
    const later = pool
      .filter(({ qid }) => progress.q[qid] && progress.q[qid].seen && progress.q[qid].due > now)
      .sort((a, b) => progress.q[a.qid].due - progress.q[b.qid].due);
    const seen = new Set();
    const queue = [];
    const push = (item) => {
      if (seen.has(item.qid)) return;
      seen.add(item.qid);
      queue.push(item);
    };
    due.slice(0, limit).forEach(push);
    for (const f of fresh) {
      if (queue.length >= limit) break;
      push(f);
    }
    for (const l of later) {
      if (queue.length >= limit) break;
      push(l);
    }
    return queue;
  }

  function cramQueue(topics, topicId, limit) {
    limit = limit || 20;
    return shuffle(allQuestions(topics, topicId)).slice(0, limit);
  }

  function flashQueue(topics, progress, topicId, limit, now) {
    return smartQueue(topics, progress, topicId, limit || 12, now);
  }

  return {
    DAY,
    INTERVALS,
    norm,
    answerMatches,
    checkAnswer,
    correctText,
    flashAnswer,
    ensureQ,
    grade,
    touchDay,
    recordAnswer,
    dueLabel,
    intervalLabel,
    allQuestions,
    mastery,
    dueCount,
    newCount,
    smartQueue,
    cramQueue,
    flashQueue,
  };
});
