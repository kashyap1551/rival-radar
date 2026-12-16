import { SENTIMENTS, TOPICS } from "../report/types";

// RR-54: the label sheet. One HTML file, no server, no network. It shows what the tag step is shown for a text, the product's name and a review's stars, and nothing else. A person answers the three things the step answers,
// and saves the answers as a file. Pure code: the script writes the file to private/.

export type SheetItem = { key: string; product: string; stars: number | null; text: string; };

const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const card = (item: SheetItem, n: number, total: number) => {
  const id = escape(item.key);
  const radios = (name: string, values: readonly string[]) =>
    values.map((v) => `<label for="${id}-${name}-${escape(v)}"><input type="radio" id="${id}-${name}-${escape(v)}" name="${id}-${name}" value="${escape(v)}"> ${escape(v)}</label>`).join("");
  const boxes = TOPICS.map((t) => `<label for="${id}-topic-${escape(t)}"><input type="checkbox" id="${id}-topic-${escape(t)}" name="${id}-topic" value="${escape(t)}"> ${escape(t)}</label>`).join("");
  return `<li class="card" data-key="${id}">
<h2>Text ${n} of ${total}</h2>
<p class="about">About: <strong>${escape(item.product)}</strong>${item.stars === null ? "" : ` · ${item.stars} ${item.stars === 1 ? "star" : "stars"}`}</p>
<blockquote>${escape(item.text)}</blockquote>
<fieldset><legend>Is this text about ${escape(item.product)}?</legend>${radios("about", ["yes", "no"])}</fieldset>
<fieldset><legend>The writer's view of it</legend>${radios("tone", SENTIMENTS)}</fieldset>
<fieldset><legend>Topics it names: one to three. If it names none, choose other.</legend><div class="topics">${boxes}</div></fieldset>
</li>`;
};

export function buildSheet(items: readonly SheetItem[]): string {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Label the texts</title><style>
:root{color-scheme:light dark;--bg:#fff;--text:#16181d;--muted:#656b76;--line:#d7dae0;--card:#f6f7f9;--accent:#cc440e}
@media (prefers-color-scheme:dark){:root{--bg:#0e0f12;--text:#ecedf0;--muted:#9a9fa9;--line:#2c2f36;--card:#16181d;--accent:#ff7a45}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font:17px/1.5 system-ui,sans-serif;padding-bottom:6rem}
header,main{max-width:46rem;margin:0 auto;padding:0 1rem}
h1{font-size:1.5rem;margin:1.5rem 0 .5rem}
h2{font-size:1rem;margin:0;color:var(--muted)}
ol{list-style:none;padding:0;margin:1rem 0}
.card{background:var(--card);border:1px solid var(--line);border-radius:8px;padding:.75rem 1rem;margin-bottom:1rem}
.about{margin:.25rem 0}
blockquote{margin:.5rem 0;padding:.25rem 0 .25rem .75rem;border-left:3px solid var(--line);white-space:pre-wrap;overflow-wrap:anywhere}
fieldset{border:0;padding:0;margin:.75rem 0 0}
legend{font-weight:600;padding:0}
label{display:inline-flex;align-items:center;gap:.35rem;min-height:44px;margin-right:1rem}
.topics label{min-width:9rem}
input[type=radio],input[type=checkbox]{width:1.25rem;height:1.25rem;accent-color:var(--accent)}
input[type=text]{font:inherit;min-height:44px;padding:.25rem .5rem;border-radius:8px;border:1px solid var(--line);background:var(--bg);color:var(--text);width:16rem;max-width:100%}
.bar{position:fixed;left:0;right:0;bottom:0;background:var(--bg);border-top:2px solid var(--accent);padding:.6rem 1rem}
.bar>div{max-width:46rem;margin:0 auto;display:flex;flex-wrap:wrap;gap:.5rem 1rem;align-items:center}
button{font:inherit;min-height:44px;padding:.4rem 1rem;border-radius:8px;border:1px solid var(--accent);background:var(--accent);color:#fff;font-weight:600;cursor:pointer}
button:focus-visible,input:focus-visible{outline:3px solid var(--text);outline-offset:2px}
#count{margin:0;flex:1 1 12rem;font-weight:600}
</style></head>
<body>
<header><h1>Label the texts</h1>
<p>Read each text and answer three things about it. Work alone, and do not look at anyone else's answers or at any tag. Your answers stay in this page until you press the button at the bottom, which saves them as a file to send back.</p>
<p><label for="labeler">Your name or initials (the file is named with it) <input type="text" id="labeler" autocomplete="off"></label></p>
</header>
<main><ol>
${items.map((item, i) => card(item, i + 1, items.length)).join("\n")}
</ol></main>
<div class="bar"><div><p id="count" role="status"></p><button type="button" id="save">Download my answers</button></div></div>
<script>
(function () {
  var cards = Array.prototype.slice.call(document.querySelectorAll(".card"));
  var KEY = "tag-labels-2-answers";
  function read(card) {
    var key = card.getAttribute("data-key");
    var about = card.querySelector('input[name="' + key + '-about"]:checked');
    var tone = card.querySelector('input[name="' + key + '-tone"]:checked');
    var topics = Array.prototype.map.call(card.querySelectorAll('input[name="' + key + '-topic"]:checked'), function (e) { return e.value; });
    if (!about || !tone || topics.length === 0) return null;
    return { about: about.value === "yes", sentiment: tone.value, topics: topics };
  }
  function answers() {
    var out = {};
    cards.forEach(function (card) { var a = read(card); if (a) out[card.getAttribute("data-key")] = a; });
    return out;
  }
  function update() {
    var done = Object.keys(answers()).length;
    document.getElementById("count").textContent = done + " of " + cards.length + " texts answered";
    try { localStorage.setItem(KEY, JSON.stringify({ labeler: document.getElementById("labeler").value, answers: answers() })); } catch (e) {}
  }
  document.addEventListener("change", update);
  document.getElementById("labeler").addEventListener("input", update);
  document.getElementById("save").addEventListener("click", function () {
    var labeler = document.getElementById("labeler").value.trim();
    if (!labeler) { alert("Write your name or initials first."); document.getElementById("labeler").focus(); return; }
    var done = answers();
    var missing = cards.length - Object.keys(done).length;
    if (missing > 0 && !confirm(missing + " texts are not answered. Save anyway?")) return;
    var blob = new Blob([JSON.stringify({ version: 1, labeler: labeler, answers: done }, null, 2)], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "tag-labels-2-" + labeler.replace(/[^A-Za-z0-9_-]+/g, "") + ".json";
    document.body.appendChild(a); a.click(); a.remove();
  });
  update();
})();
</script>
</body></html>
`;
}
