// Engine sanity tests over the full content set. Run: node tools/test-engine.mjs
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
globalThis.window = {};
require(path.join(root, "data.js"));
const E = require(path.join(root, "engine.js"));
const topics = globalThis.window.CHEM.topics;

let pass = 0;
let fail = 0;
function ok(cond, label) {
  if (cond) pass++;
  else {
    fail++;
    console.error("  ✗", label);
  }
}

// Every question graded from its own canonical answer
for (const t of topics) {
  t.qs.forEach((q, i) => {
    const tag = `${t.id}#${i} (${q.t})`;
    if (q.t === "mc") {
      ok(E.checkAnswer(q, { index: q.a }).ok, tag + " correct option");
      const wrong = (q.a + 1) % q.o.length;
      ok(!E.checkAnswer(q, { index: wrong }).ok, tag + " wrong option");
    } else if (q.t === "free") {
      ok(E.checkAnswer(q, { text: q.accept[0] }).ok, tag + " first accept");
      for (const a of q.accept) ok(E.checkAnswer(q, { text: a }).ok, tag + " accept: " + a);
      ok(!E.checkAnswer(q, { text: "definitely not it 123" }).ok, tag + " junk rejected");
    } else if (q.t === "blank") {
      const vals = q.blanks.map((b) => b.accept[0]);
      ok(E.checkAnswer(q, { values: vals }).ok, tag + " all blanks");
      const rejected = q.blanks
        .map((b, bi) => (b.reject && b.reject.length ? b.reject[0] : bi === 0 ? "" : vals[bi]))
        .map((v, bi) => (v === "" ? vals[bi] : v));
      ok(!E.checkAnswer(q, { values: rejected }).ok, tag + " reject honored");
    } else if (q.t === "open") {
      const sentence = q.keys.map((g) => g[0]).join(" and ");
      ok(E.checkAnswer(q, { text: sentence }).ok, tag + " keyword groups");
      ok(!E.checkAnswer(q, { text: "" }).ok, tag + " empty rejected");
    }
  });
}

// Formatting variants for scientific notation
ok(E.answerMatches("1 x 10^-7", ["1x10-7"]).ok, "spaces tolerated");
ok(E.answerMatches("1 × 10⁻⁷", ["1x10-7"]).ok, "unicode superscripts");
ok(E.answerMatches("1e-7", ["1e-7"]).ok, "e-notation");
ok(E.answerMatches("5.0210 x 10^-4", ["5.0210x10-4"]).ok, "sig-fig variant");
ok(E.answerMatches("compund", ["compound"]).ok === false, "typo rejected");
ok(E.answerMatches("compund", ["compound"]).close === true, "typo flagged close");

// Scheduling progression
const progress = { q: {}, stats: { streak: 0, lastDay: null, answeredToday: 0, answered: 0, right: 0 } };
const qid = "measure:0";
E.grade(progress, qid, true, {});
ok(progress.q[qid].box === 1, "first correct → box 1");
E.grade(progress, qid, true, {});
ok(progress.q[qid].box === 2, "second correct → box 2");
const dueBefore = progress.q[qid].due;
ok(dueBefore > Date.now() + 1.5 * E.DAY, "box 2 schedules ~2 days");
E.grade(progress, qid, false, {});
ok(progress.q[qid].box === 1, "wrong drops a box");
E.grade(progress, qid, true, { hint: true });
ok(progress.q[qid].box === 1, "hint keeps the box low");

E.recordAnswer(progress, true);
ok(progress.stats.answeredToday === 1 && progress.stats.streak === 1, "stats day tracking");

// Queues & mastery
const m = E.mastery(topics[0], progress);
ok(m > 0 && m <= 1, "mastery in range");
const smart = E.smartQueue(topics, progress, "measure", 10);
ok(smart.length <= 10 && smart.length > 0, "smart queue respects limit");
const cram = E.cramQueue(topics, "measure", 8);
ok(cram.length === 8, "cram length");
const all = E.allQuestions(topics);
ok(all.length === 99, "99 questions total");

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
