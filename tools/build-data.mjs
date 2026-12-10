// Build data.js for Chem Study from the original chem-with-akari content.
// Usage: node tools/build-data.mjs [/path/to/chem-with-akari/data.js]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const source =
  process.argv[2] ||
  path.resolve(root, "..", "chem-with-akari", "data.js");

// ---- Neutral lesson intros (replace the tutor's spoken lines) -------------
const INTROS = {
  "measure/Scientific notation":
    "Scientific notation writes very large or very small numbers compactly: one nonzero digit before the decimal, times a power of ten.",
  "measure/Counting significant figures":
    "Significant figures are the digits that carry real information about precision. Leading zeros are placeholders; trailing zeros count only when a decimal point is present.",
  "measure/Rounding":
    "Keep the digits you need, then check the next digit: five or more rounds up, anything less stays. Rounding changes the digits, never the size of the number.",
  "measure/Sig figs in math":
    "Multiplication and division keep the fewest significant figures; addition and subtraction keep the fewest decimal places. The two rules are different — don't mix them up.",
  "measure/Metric prefixes":
    "Kilo, centi, and milli are the prefixes you will use constantly: a thousand, a hundredth, and a thousandth.",
  "measure/Conversions & density":
    "Convert by multiplying by a fraction with the wanted unit on top, so unwanted units cancel. Density is mass divided by volume, and 1 cm³ equals 1 mL.",
  "matter/States of matter":
    "Particle spacing and motion explain the properties of solids, liquids, and gases — how tightly packed the particles are, and whether they can move past each other.",
  "matter/Classifying matter":
    "A pure substance is one thing all the way through — an element or a compound. A mixture combines substances; it is homogeneous when uniform and heterogeneous when its parts are visible.",
  "matter/Physical vs chemical properties":
    "Physical properties can be observed without changing the substance. Chemical properties only appear when the substance turns into something new.",
  "matter/Physical vs chemical changes":
    "A physical change keeps the same substance, even if its form changes. A chemical change rearranges atoms and produces new substances.",
  "atoms/Dalton's atomic theory":
    "Dalton proposed that elements are made of tiny indestructible atoms that combine in whole-number ratios. The nuclear model came later, from Rutherford's gold-foil experiment.",
  "atoms/Inside the atom":
    "Protons are positive and define the element (atomic number). Neutrons are neutral and add mass. Electrons are negative, and a neutral atom has equal protons and electrons.",
  "atoms/Ions":
    "Ions form by gaining or losing electrons only — never protons. Losing an electron gives a positive cation; gaining one gives a negative anion.",
  "atoms/Isotopes & average atomic mass":
    "Isotopes are the same element with different numbers of neutrons. Average atomic mass weights each isotope's mass by its natural abundance.",
  "atoms/The periodic table":
    "Metals sit on the left, nonmetals on the right, and metalloids along the zig-zag. Learn the group names and the irregular element symbols.",
  "names/Counting atoms":
    "A subscript belongs to the atom right before it. A subscript outside parentheses multiplies everything inside.",
  "names/Diatomic elements":
    "Seven elements come in pairs: HOFBrINCl. Noble gases travel as single atoms.",
  "names/Ionic compounds":
    "Metal plus nonmetal means an ionic compound. Name the metal, change the nonmetal to -ide, and balance the charges. No prefixes.",
  "names/Polyatomic ions":
    "Polyatomic ions are groups of atoms with a single charge. Memorize the common ones, and wrap the ion in parentheses when you need more than one.",
  "names/Molecular compounds":
    "Two nonmetals mean a molecular compound, and prefixes tell you how many atoms: mono, di, tri, tetra. Never put mono on the first element.",
  "moles/The mole":
    "A mole is Avogadro's number of particles: 6.022 × 10²³. Watch for molecules made of several atoms when counting particles.",
  "moles/Molar mass":
    "Molar mass is the mass of one mole, in grams per mole: add up the atomic masses of every atom in the formula.",
  "moles/The road map":
    "Every stoichiometry problem travels through moles: divide grams by molar mass, and use Avogadro's number to cross between moles and particles.",
  "moles/Mass percent":
    "Mass percent is the element's mass in one formula divided by the whole molar mass, times 100.",
};

// ---- Load original data ----------------------------------------------------
globalThis.window = {};
await import(path.resolve(source));
const topics = globalThis.window.TOPICS;
if (!Array.isArray(topics) || topics.length !== 5) {
  throw new Error("Expected 5 topics from " + source);
}

const KEEP = ["t", "q", "ph", "o", "a", "accept", "show", "blanks", "keys", "model", "hint", "exp"];
const out = topics.map((t) => {
  const lessons = t.lesson.map((l) => {
    const key = `${t.id}/${l.title}`;
    const intro = INTROS[key];
    if (!intro) throw new Error("Missing neutral intro for: " + key);
    return { title: l.title, intro, board: (l.board || "").trim() };
  });
  const qs = t.qs.map((q) => {
    const clean = {};
    for (const k of KEEP) if (q[k] !== undefined) clean[k] = q[k];
    return clean;
  });
  return {
    id: t.id,
    title: t.title,
    blurb: t.blurb,
    lessons,
    qs,
  };
});

const counts = out.map(
  (t) => `${t.title}: ${t.lessons.length} lessons, ${t.qs.length} questions`,
);

const banner = `/* Chem Study content — adapted from the chem-with-akari review set.
   ${counts.join(" · ")}
   Generated by tools/build-data.mjs; edit the source there, not by hand. */
`;
const body = `${banner}window.CHEM = ${JSON.stringify({ topics: out }, null, 1)};\n`;

fs.writeFileSync(path.join(root, "data.js"), body);
console.log("Wrote", path.join(root, "data.js"));
console.log(counts.join("\n"));
