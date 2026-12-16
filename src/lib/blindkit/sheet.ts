// RR-56: the sheet that one founder reads. One HTML file, no server, no network, no address to load. It shows a question and two answers to it, "A" and "B", in one type, and asks four things.
// `a` and `b` are already made into HTML by the one renderer (kit.ts), so that the two look alike. Pure code: the script writes the file to private/blind-kit/.

const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const ASKS: { name: "trust" | "found" | "time"; legend: string }[] = [
  { name: "trust", legend: "Which would you trust more?" },
  { name: "found", legend: "Which found more that you did not know?" },
  { name: "time", legend: "Which would save you more time?" },
];

const choice = (name: string, options: [string, string][]) => options.map(([value, label]) => `<label for="${name}-${value}"><input type="radio" id="${name}-${value}" name="${name}" value="${value}"> ${label}</label>`).join("");

export function buildBlindSheet(input: { question: string; a: string; b: string; sheet: number; total: number }): string {
  const meta = JSON.stringify({ sheet: input.sheet, total: input.total });
  const asks = ASKS.map(
    (q) => `<fieldset><legend>${q.legend}</legend>${choice(q.name, [["A", "A"], ["B", "B"], ["same", "About the same"]])}<p><label class="wide" for="why-${q.name}">Why, in a sentence (optional)</label> <input type="text" id="why-${q.name}" autocomplete="off"></p></fieldset>`,
  ).join("\n");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Two answers to one question</title><style>
:root{color-scheme:light dark;--bg:#fff;--text:#16181d;--muted:#656b76;--line:#d7dae0;--card:#f6f7f9;--accent:#cc440e}
@media (prefers-color-scheme:dark){:root{--bg:#0e0f12;--text:#ecedf0;--muted:#9a9fa9;--line:#2c2f36;--card:#16181d;--accent:#ff7a45}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font:17px/1.55 system-ui,sans-serif;padding-bottom:6rem}
header,main,section.ask{max-width:78rem;margin:0 auto;padding:0 1rem}
h1{font-size:1.5rem;margin:1.5rem 0 .5rem}
h2{font-size:1.25rem;margin:0 0 .5rem}
.question{background:var(--card);border:1px solid var(--line);border-radius:8px;padding:.75rem 1rem}
.texts{display:grid;grid-template-columns:minmax(0,1fr);gap:1rem;margin:1rem 0}
@media (min-width:60rem){.texts{grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:start}}
.text{border:1px solid var(--line);border-radius:8px;padding:.5rem 1rem 1rem;overflow-wrap:anywhere}
.text h3{font-size:1.1rem;margin:1.25rem 0 .25rem}
.text h4{font-size:1rem;margin:1rem 0 .25rem}
.text p{margin:.5rem 0}
.text ul{margin:.5rem 0;padding-left:1.25rem}
.text li{margin:.35rem 0}
fieldset{border:0;padding:0;margin:1.25rem 0 0}
legend{font-weight:600;padding:0}
label{display:inline-flex;align-items:center;gap:.35rem;min-height:44px;margin-right:1rem}
input[type=radio]{width:1.25rem;height:1.25rem;accent-color:var(--accent)}
input[type=text]{font:inherit;min-height:44px;padding:.25rem .5rem;border-radius:8px;border:1px solid var(--line);background:var(--bg);color:var(--text);width:100%;max-width:28rem}
label.wide{display:flex;flex-wrap:wrap;margin-right:0}
.bar{position:fixed;left:0;right:0;bottom:0;background:var(--bg);border-top:2px solid var(--accent);padding:.6rem 1rem}
.bar>div{max-width:78rem;margin:0 auto;display:flex;flex-wrap:wrap;gap:.5rem 1rem;align-items:center}
button{font:inherit;min-height:44px;padding:.4rem 1rem;border-radius:8px;border:1px solid var(--accent);background:var(--accent);color:#fff;font-weight:600;cursor:pointer}
button:focus-visible,input:focus-visible{outline:3px solid var(--text);outline-offset:2px}
#count{margin:0;flex:1 1 12rem;font-weight:600}
</style></head>
<body>
<header><h1>Two answers to one question</h1>
<p>A founder asked the question below and was given two answers, A and B. Read both, then answer four things. There is no right choice. Work alone. Your answers stay in this page until you press the button at the bottom, which saves them as a file to send back.</p>
<p><label class="wide" for="who">Your name or initials (the file is named with it) <input type="text" id="who" autocomplete="off"></label></p>
<div class="question"><h2>The question</h2><p>${escape(input.question)}</p></div>
</header>
<main><div class="texts">
<section class="text" id="text-a" aria-labelledby="h-a"><h2 id="h-a">Answer A</h2>
${input.a}
</section>
<section class="text" id="text-b" aria-labelledby="h-b"><h2 id="h-b">Answer B</h2>
${input.b}
</section>
</div></main>
<section class="ask">
<h2>Your answers</h2>
${asks}
<fieldset><legend>Last, and only a guess: one of the two was made by a tool that reads competitors' websites. Which?</legend>${choice("guess", [["A", "A"], ["B", "B"], ["none", "I cannot say"]])}</fieldset>
</section>
<div class="bar"><div><p id="count" role="status"></p><button type="button" id="save">Download my answers</button></div></div>
<script>
(function () {
  var META = ${meta};
  var KEY = "blind-kit-" + META.sheet;
  function pick(name) { var e = document.querySelector('input[name="' + name + '"]:checked'); return e ? e.value : null; }
  function collect() {
    var why = {};
    ["trust", "found", "time"].forEach(function (q) { var v = document.getElementById("why-" + q).value.trim(); if (v) why[q] = v; });
    return { version: 1, sheet: META.sheet, who: document.getElementById("who").value.trim(), trust: pick("trust"), found: pick("found"), time: pick("time"), guess: pick("guess"), why: why };
  }
  function answered(a) { return ["trust", "found", "time"].filter(function (q) { return a[q]; }).length; }
  function update() {
    var a = collect();
    document.getElementById("count").textContent = answered(a) + " of 3 questions answered";
    try { localStorage.setItem(KEY, JSON.stringify(a)); } catch (e) {}
  }
  document.addEventListener("change", update);
  document.addEventListener("input", update);
  document.getElementById("save").addEventListener("click", function () {
    var a = collect();
    if (!a.who) { alert("Write your name or initials first."); document.getElementById("who").focus(); return; }
    if (answered(a) < 3) { alert("Answer the three questions first. The last one is optional."); return; }
    var blob = new Blob([JSON.stringify(a, null, 2)], { type: "application/json" });
    var link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "blind-kit-sheet-" + META.sheet + "-" + a.who.replace(/[^A-Za-z0-9_-]+/g, "") + ".json";
    document.body.appendChild(link); link.click(); link.remove();
  });
  update();
})();
</script>
</body></html>
`;
}
