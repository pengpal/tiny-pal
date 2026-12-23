// The page's language: Thai or English. Load right after /pal.js, before the other scripts.
// Every line is written once, both languages side by side: tr("ไทย", "English"). In the HTML, data-en holds the English
// for a short text, and longer text is written twice in blocks marked lang="th" and lang="en" (tiny-pal.css hides one).
// Another language later: one more argument to tr and one more attribute here.
const LANG = (() => {
  const kept = window.tinyPalSaved?.lang; // picked in the settings, kept by the server for every browser
  if (kept === "th" || kept === "en") return kept;
  return /^th\b/i.test(navigator.languages?.[0] || navigator.language || "") ? "th" : "en";
})();
const EN = LANG === "en";
const tr = (th, en) => EN ? en : th;
const LOCALE = EN ? "en-GB" : "th-TH"; // dates; both with a 24-hour clock
const nOf = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`; // English only: 1 job, 2 jobs
const inLine = s => EN && s ? s[0].toLowerCase() + s.slice(1) : s; // a label used in the middle of a sentence
document.documentElement.lang = LANG;

// the texts written in the HTML itself; tiny-pal.js calls this first, when the whole page is there
function translatePage() {
  if (!EN) return;
  document.querySelectorAll("[data-en]").forEach(el => {
    const t = [...el.childNodes].find(n => n.nodeType === 3 && n.nodeValue.trim()); // keep elements inside, such as a count
    if (t) t.nodeValue = el.dataset.en; else el.textContent = el.dataset.en;
  });
  for (const [from, to] of [["data-en-tip", "data-tip"], ["data-en-label", "aria-label"], ["data-en-content", "content"], ["data-en-sessions", "data-sessions"]])
    document.querySelectorAll(`[${from}]`).forEach(el => el.setAttribute(to, el.getAttribute(from)));
}
