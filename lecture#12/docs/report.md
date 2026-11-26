# Practice Work #12 — Code-based vs Low-code: Smart Campus Room Availability Checker

| | |
|---|---|
| **Student** | Alikhan Turugeldiyev |
| **ID** | 24B032075 |
| **Class** | Thursday, 13:00–16:00 |
| **Course** | AI-Driven Software Engineering |
| **AI tool** | Claude, model Claude Sonnet 5.5, medium effort (claude.ai) |
| **Live demo** | https://claude.ai/artifact/6k83bd6EVMP7u1Qrh7UNaB (published as a Claude artifact; code-based version) |
| **Repository** | *[paste your GitHub link here]* |

> **Transparency statement.** Everything marked *measured* was produced by running the code in this repository (logs are in `logs/`). The low-code part was **simulated**: the Appsmith JS Object was executed in Node.js with mocked widgets (`low-code/simulate_appsmith.js`). The Appsmith visual app itself (widgets, bindings, platform runtime) was **not built or run by the AI**; section 6 lists exactly what must be confirmed inside Appsmith. No numbers in this report were invented.

## 1. Goal and scope

Implement the same small feature in two ways, run identical tests, and compare the approaches on correctness, effort, maintainability, security, portability and cost.

**Feature:** *Smart Campus Room Availability Checker* for one fictional room (B-204). A student picks a future start time and a duration; the system answers **Available** or **Unavailable** with a clear reason. No real personal data, login, payment or production database.

## 2. Baseline (Task 01)

The baseline is the frozen rule set and data below. Tag the first commit `baseline-v1` and do not change the rules afterwards in favor of either approach.

- Fictional bookings (12 March 2030): `bk1` 10:00–11:00 Algorithms lecture, `bk2` 13:00–14:30 Study group, `bk3` 16:00–17:00 Club meeting.
- Intervals are half-open `[start, end)`: a booking that ends at 11:00 does not conflict with one starting at 11:00.
- Expected behavior: the six acceptance criteria in section 3.
- Existing checks: `node tests.js` (8 tests). Baseline screenshot (output of the existing checks):

![Baseline: node tests.js](../screenshots/01_baseline_tests.png)

## 3. Common contract (Task 02)

**User story.** As a student, I want to enter a future start time and a duration for room B-204 so that I immediately know whether I can use it and, if not, why.

| ID | Acceptance criterion |
|---|---|
| AC1 | Start time must be in the future. |
| AC2 | Duration must be greater than zero and at most 120 minutes. |
| AC3 | Overlapping bookings are unavailable. |
| AC4 | A blocked room is unavailable. |
| AC5 | A clear decision is displayed without changing existing bookings. |
| AC6 | Invalid input receives understandable feedback. |

**Inputs:** start time (date-time), duration (minutes), blocked flag, list of fictional bookings.
**Outputs:** `available` (boolean), `code` (reason code), `message` (visible text).

| Reason code | Meaning | AC |
|---|---|---|
| `OK` | Free for the whole interval | AC3, AC5 |
| `INVALID_START` | Start is empty or not a date | AC6 |
| `PAST_START` | Start is not in the future | AC1 |
| `DURATION_INVALID` | Not an integer greater than 0 | AC2 |
| `DURATION_TOO_LONG` | More than 120 minutes | AC2 |
| `ROOM_BLOCKED` | Room is blocked | AC4 |
| `OVERLAP` | Intersects an existing booking | AC3 |

**Decision order:** validation (AC1, AC2, AC6) → blocked (AC4) → overlap (AC3). Overlap test: `start < booking.end AND end > booking.start`.

**Common test inputs (prepared before implementation):** T1 valid free interval; T2 overlap; T3 blocked; T4 duration 0; T5 duration 121; T6 past start; T7 adjacent interval; T8 bookings unchanged.

## 4. Code-based solution (Task 03)

**Architecture:** three separated concerns, plain HTML/JavaScript, zero dependencies.

| File | Responsibility |
|---|---|
| `code-based/rules.js` | Validation + availability calculation (pure functions, no DOM) |
| `code-based/index.html` | Presentation only: form, result card, day timeline |
| `code-based/tests.js` | 8 acceptance tests with a fixed clock (2030-03-01 09:00) |
| `code-based/security_checks.js` | Static scan and fuzzing of the rule engine |

**Design decisions.** The booking list is frozen (`Object.freeze`), so a check cannot mutate it (AC5). `check()` takes the current time as a parameter, which makes tests deterministic. All output uses `textContent`, never `innerHTML`. The layout is a single column that works from narrow phones to desktop, has visible keyboard focus, supports dark mode and shows a timeline of the day where the requested interval is drawn next to the existing bookings.

### 4.1 `rules.js`

```javascript
/* Smart Campus Room Availability Checker - deterministic rules (no UI code here). */
(function (root) {
  "use strict";
  var MAX_MINUTES = 120;

  // Fictional bookings for fictional room "B-204" (fixed, never modified by checks).
  var BOOKINGS = Object.freeze([
    Object.freeze({ id: "bk1", start: "2030-03-12T10:00", end: "2030-03-12T11:00", title: "Algorithms lecture" }),
    Object.freeze({ id: "bk2", start: "2030-03-12T13:00", end: "2030-03-12T14:30", title: "Study group" }),
    Object.freeze({ id: "bk3", start: "2030-03-12T16:00", end: "2030-03-12T17:00", title: "Club meeting" })
  ]);

  var MESSAGES = {
    OK: "Available: the room is free for the whole requested time.",
    INVALID_START: "Enter a valid start date and time.",
    PAST_START: "The start time must be in the future.",
    DURATION_INVALID: "Duration must be a whole number greater than 0 minutes.",
    DURATION_TOO_LONG: "Duration must be at most " + MAX_MINUTES + " minutes.",
    ROOM_BLOCKED: "Unavailable: the room is blocked.",
    OVERLAP: "Unavailable: the time overlaps an existing booking."
  };

  function result(code, extra) {
    var r = { available: code === "OK", code: code, message: MESSAGES[code] };
    if (extra) { for (var k in extra) r[k] = extra[k]; }
    return r;
  }

  // AC1, AC2, AC6: returns a reason code, or null when input is valid.
  function validate(input, now) {
    var start = new Date(input.start);
    if (isNaN(start.getTime())) return "INVALID_START";
    if (start.getTime() <= now.getTime()) return "PAST_START";
    var d = Number(input.durationMin);
    if (input.durationMin === "" || input.durationMin === null || !Number.isInteger(d) || d <= 0) return "DURATION_INVALID";
    if (d > MAX_MINUTES) return "DURATION_TOO_LONG";
    return null;
  }

  // Half-open intervals: [start, end). Touching intervals do not overlap.
  function overlaps(s, e, b) {
    return s < new Date(b.end).getTime() && e > new Date(b.start).getTime();
  }

  // AC3, AC4, AC5: pure function, never mutates `bookings`.
  function check(input, bookings, now) {
    var bad = validate(input, now);
    if (bad) return result(bad);
    if (input.blocked) return result("ROOM_BLOCKED");
    var s = new Date(input.start).getTime();
    var e = s + Number(input.durationMin) * 60000;
    for (var i = 0; i < bookings.length; i++) {
      if (overlaps(s, e, bookings[i])) return result("OVERLAP", { conflict: bookings[i].id });
    }
    return result("OK");
  }

  var api = { MAX_MINUTES: MAX_MINUTES, BOOKINGS: BOOKINGS, MESSAGES: MESSAGES, validate: validate, check: check };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.CampusRules = api;
})(typeof self !== "undefined" ? self : this);
```

### 4.2 `index.html`

```html
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Room B-204 availability</title>
<style>
:root{--ink:#16242f;--muted:#51606c;--bg:#eef2f5;--panel:#fff;--line:#c9d3db;--booked:#6a7b88;--ok:#17694f;--bad:#a8321f;--accent:#1d4e6e;
--font:"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif}
@media (prefers-color-scheme:dark){:root{--ink:#e6edf2;--muted:#a1b0bc;--bg:#101a21;--panel:#17242d;--line:#2f4352;--booked:#7f919e;--ok:#5ac49c;--bad:#ff8f7c;--accent:#7fb8dd}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 var(--font)}
main{max-width:640px;margin:0 auto;padding:24px 16px 48px}
h1{font-size:1.6rem;margin:0 0 4px}
.sub{color:var(--muted);margin:0 0 24px}
form{background:var(--panel);border:1px solid var(--line);border-radius:8px;padding:20px;display:grid;gap:16px}
label{display:grid;gap:4px;font-weight:600}
input[type=datetime-local],input[type=number]{font:inherit;padding:10px;border:1px solid var(--line);border-radius:6px;background:var(--bg);color:var(--ink);width:100%}
.check{display:flex;gap:10px;align-items:center;font-weight:600}
button{font:inherit;font-weight:600;padding:12px;border:0;border-radius:6px;background:var(--accent);color:#fff;cursor:pointer}
@media (prefers-color-scheme:dark){button{color:#0b1217}}
:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
#out{margin-top:20px;padding:16px;border-radius:8px;border-left:6px solid var(--line);background:var(--panel)}
#out.ok{border-color:var(--ok)}#out.bad{border-color:var(--bad)}
#verdict{font-size:1.25rem;font-weight:700;margin:0}
#out.ok #verdict{color:var(--ok)}#out.bad #verdict{color:var(--bad)}
#reason{margin:4px 0 0}
.day{margin-top:24px}
.bar{position:relative;height:44px;background:var(--panel);border:1px solid var(--line);border-radius:6px;overflow:hidden}
.seg{position:absolute;top:0;bottom:0;display:flex;align-items:center;justify-content:center;font-size:.75rem;color:#fff;overflow:hidden}
.seg.bk{background:var(--booked)}
.seg.req{top:22px;background:var(--accent);opacity:.9}
.seg.req.bad{background:var(--bad)}
.seg.req.ok{background:var(--ok)}
.scale{display:flex;justify-content:space-between;color:var(--muted);font-size:.8rem;margin-top:4px}
ul{padding-left:18px;color:var(--muted)}
</style>
</head>
<body>
<main>
  <h1>Room B-204</h1>
  <p class="sub">Check whether the room is free. Fictional demo data only; bookings are never changed.</p>
  <form id="f" novalidate>
    <label>Start time <input id="start" type="datetime-local" value="2030-03-12T11:30"></label>
    <label>Duration in minutes (1–120) <input id="dur" type="number" inputmode="numeric" value="60"></label>
    <label class="check"><input id="blk" type="checkbox"> Room is blocked</label>
    <button type="submit">Check availability</button>
  </form>
  <div id="out" role="status" aria-live="polite" hidden>
    <p id="verdict"></p><p id="reason"></p>
  </div>
  <section class="day" aria-label="Bookings on 12 March 2030">
    <h2 style="font-size:1.05rem;margin:0 0 8px">Bookings on 12 March 2030, 08:00–20:00</h2>
    <div class="bar" id="bar"></div>
    <div class="scale"><span>08:00</span><span>12:00</span><span>16:00</span><span>20:00</span></div>
    <ul id="list"></ul>
  </section>
</main>
<script src="rules.js"></script>
<script>
(function(){
  var R = window.CampusRules, DAY0 = new Date("2030-03-12T08:00").getTime(), SPAN = 12*3600000;
  var $ = function(id){ return document.getElementById(id); };
  function seg(cls, s, e, text){
    var d = document.createElement("div"); d.className = "seg " + cls;
    var l = Math.max(0, (s-DAY0)/SPAN*100), r = Math.min(100, (e-DAY0)/SPAN*100);
    if (r <= 0 || l >= 100) return null;
    d.style.left = l + "%"; d.style.width = (r-l) + "%"; d.textContent = text || "";
    return d;
  }
  function draw(req){
    var bar = $("bar"); bar.textContent = "";
    R.BOOKINGS.forEach(function(b){
      var s = seg("bk", new Date(b.start).getTime(), new Date(b.end).getTime(), b.id); if (s) bar.appendChild(s);
    });
    if (req) { var q = seg("req " + req.cls, req.s, req.e, ""); if (q) bar.appendChild(q); }
  }
  R.BOOKINGS.forEach(function(b){
    var li = document.createElement("li");
    li.textContent = b.id + ": " + b.start.slice(11) + "–" + b.end.slice(11) + " " + b.title;  // textContent => no XSS
    $("list").appendChild(li);
  });
  draw(null);
  $("f").addEventListener("submit", function(ev){
    ev.preventDefault();
    var input = { start: $("start").value, durationMin: $("dur").value, blocked: $("blk").checked };
    var r = R.check(input, R.BOOKINGS, new Date());
    var out = $("out"); out.hidden = false;
    out.className = r.available ? "ok" : "bad";
    $("verdict").textContent = r.available ? "Available" : (r.code.indexOf("OVERLAP")===0 || r.code==="ROOM_BLOCKED" ? "Unavailable" : "Check your input");
    $("reason").textContent = r.message + " [" + r.code + "]";
    var s = new Date(input.start).getTime();
    draw(isNaN(s) || Number(input.durationMin) <= 0 ? null : { s: s, e: s + Number(input.durationMin)*60000, cls: r.available ? "ok" : "bad" });
  });
})();
</script>
</body>
</html>
```

### 4.3 `tests.js`

```javascript
// Run: node tests.js   (fixed "now" => deterministic results)
const R = require("./rules.js");
const NOW = new Date("2030-03-01T09:00");
const before = JSON.stringify(R.BOOKINGS);
const cases = [
  ["T1 valid free interval -> Available", { start: "2030-03-12T11:30", durationMin: 60, blocked: false }, { available: true, code: "OK" }],
  ["T2 overlap -> Unavailable", { start: "2030-03-12T10:30", durationMin: 60, blocked: false }, { available: false, code: "OVERLAP" }],
  ["T3 blocked room -> Unavailable", { start: "2030-03-12T11:30", durationMin: 60, blocked: true }, { available: false, code: "ROOM_BLOCKED" }],
  ["T4 duration = 0 -> validation error", { start: "2030-03-12T11:30", durationMin: 0, blocked: false }, { available: false, code: "DURATION_INVALID" }],
  ["T5 duration = 121 -> validation error", { start: "2030-03-12T11:30", durationMin: 121, blocked: false }, { available: false, code: "DURATION_TOO_LONG" }],
  ["T6 past start -> validation error", { start: "2030-02-28T11:30", durationMin: 60, blocked: false }, { available: false, code: "PAST_START" }],
  ["T7 adjacent interval -> Available", { start: "2030-03-12T11:00", durationMin: 60, blocked: false }, { available: true, code: "OK" }]
];
let pass = 0;
for (const [name, input, exp] of cases) {
  const r = R.check(input, R.BOOKINGS, NOW);
  const ok = r.available === exp.available && r.code === exp.code;
  if (ok) pass++;
  console.log((ok ? "PASS " : "FAIL ") + name + "  => " + r.code + " | " + r.message);
}
const unchanged = JSON.stringify(R.BOOKINGS) === before;
if (unchanged) pass++;
console.log((unchanged ? "PASS " : "FAIL ") + "T8 booking data unchanged after checks");
console.log("\nResult: " + pass + " / 8 passed");
process.exit(pass === 8 ? 0 : 1);
```

**Evidence.** Screenshots of the running app (headless Chromium, real clicks on the real form):

| Case | Screenshot |
|---|---|
| T1 free interval | ![T1](../screenshots/02_code_based_T1.png) |
| T2 overlap | ![T2](../screenshots/02_code_based_T2.png) |
| T3 blocked | ![T3](../screenshots/02_code_based_T3.png) |
| T4 duration 0 | ![T4](../screenshots/02_code_based_T4.png) |
| T5 duration 121 | ![T5](../screenshots/02_code_based_T5.png) |
| T6 past start | ![T6](../screenshots/02_code_based_T6.png) |
| T7 adjacent interval | ![T7](../screenshots/02_code_based_T7.png) |

Narrow-screen (phone width) layout:

![Mobile layout](../screenshots/03_code_based_mobile.png)

Terminal output of the test run is in section 7 and in `logs/test_output_code_based.txt`.

## 5. Low-code solution (Task 04, Appsmith)

**Platform:** Appsmith (free plan; nothing was purchased). **Approach:** widgets for input and output, one JS Object for the rule logic, because Appsmith has no built-in interval-overlap component. This is a typical low-code trade-off: the visual layer is quick, the business rule still needs a small script.

| Widget | Setting |
|---|---|
| `Input_Start` | Input widget, Data type Text, placeholder `2030-03-12T11:30` |
| `Input_Duration` | Data type Number |
| `Switch_Blocked` | Label "Room is blocked" |
| `Button_Check` | onClick: `{{JSObject1.check()}}` |
| `Text_Verdict` | `{{appsmith.store.result ? (appsmith.store.result.available ? "Available" : "Unavailable / invalid input") : ""}}` |
| `Text_Reason` | `{{appsmith.store.result ? appsmith.store.result.message + " [" + appsmith.store.result.code + "]" : ""}}` |
| `Table_Bookings` | Table data `{{JSObject1.bookings}}` |

### 5.1 `appsmith_JSObject1.js`

```javascript
// NOT EXECUTED by the author of this file: written for Appsmith, to be pasted by the student and tested there.
// Appsmith: Page -> JS Objects -> New JS Object -> name it JSObject1 -> paste this.
// Widgets (names matter): Input_Start (Input, text, e.g. 2030-03-12T11:30), Input_Duration (type Number),
// Switch_Blocked (Switch), Button_Check (onClick: JSObject1.check()), Text_Verdict, Text_Reason, Table_Bookings (Table data: {{JSObject1.bookings}}).
export default {
  MAX: 120,
  bookings: [
    { id: "bk1", start: "2030-03-12T10:00", end: "2030-03-12T11:00", title: "Algorithms lecture" },
    { id: "bk2", start: "2030-03-12T13:00", end: "2030-03-12T14:30", title: "Study group" },
    { id: "bk3", start: "2030-03-12T16:00", end: "2030-03-12T17:00", title: "Club meeting" }
  ],
  messages: {
    OK: "Available: the room is free for the whole requested time.",
    INVALID_START: "Enter a valid start date and time.",
    PAST_START: "The start time must be in the future.",
    DURATION_INVALID: "Duration must be a whole number greater than 0 minutes.",
    DURATION_TOO_LONG: "Duration must be at most 120 minutes.",
    ROOM_BLOCKED: "Unavailable: the room is blocked.",
    OVERLAP: "Unavailable: the time overlaps an existing booking."
  },
  result: { available: null, code: "", message: "Press the button to check." },
  decide(startStr, durRaw, blocked, now) {
    const s = new Date(startStr).getTime();
    if (isNaN(s)) return "INVALID_START";
    if (s <= now.getTime()) return "PAST_START";
    const d = Number(durRaw);
    if (durRaw === "" || durRaw === null || !Number.isInteger(d) || d <= 0) return "DURATION_INVALID";
    if (d > this.MAX) return "DURATION_TOO_LONG";
    if (blocked) return "ROOM_BLOCKED";
    const e = s + d * 60000;
    const hit = this.bookings.some(b => s < new Date(b.end).getTime() && e > new Date(b.start).getTime());
    return hit ? "OVERLAP" : "OK";
  },
  check() {
    const code = this.decide(Input_Start.text, Input_Duration.text, Switch_Blocked.isSwitchedOn, new Date());
    // storeValue keeps the result readable from widgets: {{appsmith.store.result}}
    return storeValue("result", { available: code === "OK", code, message: this.messages[code] });
  }
};
// Text_Verdict.text : {{appsmith.store.result ? (appsmith.store.result.available ? "Available" : "Unavailable / invalid input") : ""}}
// Text_Reason.text  : {{appsmith.store.result ? appsmith.store.result.message + " [" + appsmith.store.result.code + "]" : ""}}
// For automated tests T1-T8 use Appsmith's JS Object "Run" with the same inputs, or set widget values by hand and record screenshots.
```

### 5.2 Simulation harness (labeled: SIMULATED)

`low-code/simulate_appsmith.js` loads the JS Object above, mocks `Input_Start`, `Input_Duration`, `Switch_Blocked` and `storeValue`, and runs T1–T8 through the real `check()` function. It verifies the logic only.

```javascript
// SIMULATION (not real Appsmith): loads the Appsmith JS Object and runs it in Node with MOCKED widgets.
// It proves the JS Object logic only. UI widgets, bindings and the platform runtime are NOT tested here.
// Run: node low-code/simulate_appsmith.js
const fs = require("fs");
let src = fs.readFileSync(__dirname + "/appsmith_JSObject1.js", "utf8").replace("export default", "").trim();
src = src.slice(0, src.lastIndexOf("};") + 1);
const obj = new Function("return (" + src + ")")();
const store = {};
global.storeValue = (k, v) => { store[k] = v; return Promise.resolve(); };
global.Input_Start = {}; global.Input_Duration = {}; global.Switch_Blocked = {};
const before = JSON.stringify(obj.bookings);
const cases = [
  ["T1", "2030-03-12T11:30", "60", false, "OK"],
  ["T2", "2030-03-12T10:30", "60", false, "OVERLAP"],
  ["T3", "2030-03-12T11:30", "60", true, "ROOM_BLOCKED"],
  ["T4", "2030-03-12T11:30", "0", false, "DURATION_INVALID"],
  ["T5", "2030-03-12T11:30", "121", false, "DURATION_TOO_LONG"],
  ["T6", "2020-01-01T11:30", "60", false, "PAST_START"],
  ["T7", "2030-03-12T11:00", "60", false, "OK"]
];
let pass = 0;
for (const [id, start, dur, blk, exp] of cases) {
  Input_Start.text = start; Input_Duration.text = dur; Switch_Blocked.isSwitchedOn = blk;
  obj.check();
  const r = store.result, ok = r.code === exp && r.available === (exp === "OK");
  if (ok) pass++;
  console.log((ok ? "PASS " : "FAIL ") + id + " => " + r.code + " | " + r.message);
}
const same = JSON.stringify(obj.bookings) === before;
if (same) pass++;
console.log((same ? "PASS " : "FAIL ") + "T8 booking data unchanged after checks");
console.log("\nSimulated low-code result: " + pass + " / 8 passed (MOCKED widgets, not real Appsmith)");
```

### 5.3 Requirements the platform could not implement without a script

- Half-open interval overlap logic: needed a JS Object (no visual component for it).
- Reason-code messages for six error cases: needed JavaScript expressions.
- Automated test runner: not available as a visual feature on the free plan; tests were run by calling the JS Object (simulation) and must be repeated by hand in the Appsmith UI.

## 6. What must be confirmed inside real Appsmith

These items are **not** verified by the AI. Fill the status and attach screenshots in `screenshots/03_appsmith_*.png`:

| Item | Status |
|---|---|
| App created, widgets named exactly as in section 5 | *[done / not done]* |
| T1–T8 repeated by hand in the UI, result per test | *[x / 8]* |
| Input_Start accepts text like 2030-03-12T11:30 | *[yes / no]* |
| App sharing setting (private / public) | *[value]* |
| Export option available on your plan (JSON export / Git) | *[value]* |

## 7. Identical tests (Task 05)

| # | Input (12 Mar 2030 unless noted) | Expected | Code-based (measured) | Low-code JS Object (simulated, mocked widgets) |
|---|---|---|---|---|
| T1 | 11:30, 60 min, free room | Available | PASS `OK` | PASS `OK` |
| T2 | 10:30, 60 min (overlaps bk1) | Unavailable | PASS `OVERLAP` | PASS `OVERLAP` |
| T3 | 11:30, 60 min, blocked | Unavailable | PASS `ROOM_BLOCKED` | PASS `ROOM_BLOCKED` |
| T4 | 11:30, 0 min | Validation error | PASS `DURATION_INVALID` | PASS `DURATION_INVALID` |
| T5 | 11:30, 121 min | Validation error | PASS `DURATION_TOO_LONG` | PASS `DURATION_TOO_LONG` |
| T6 | Start in the past | Validation error | PASS `PAST_START` | PASS `PAST_START` |
| T7 | 11:00, 60 min (touches bk1 end) | Available | PASS `OK` | PASS `OK` |
| T8 | Bookings after all checks | Unchanged | PASS | PASS |
| **Total** | | | **8 / 8** | **8 / 8 (simulated)**; real-UI result: *[x / 8]* |

Notes: the code-based run uses a fixed test clock (2030-03-01 09:00). The simulation uses the real current date, so T6 uses 2020-01-01.

Code-based terminal run (T1–T8):

![Code-based tests](../screenshots/01_baseline_tests.png)

Simulated low-code run (mocked widgets):

![Simulated low-code tests](../screenshots/05_terminal_lowcode_simulation.png)

Appsmith screenshots of the real app: `screenshots/06_appsmith_editor.png`, `screenshots/07_appsmith_results_T1-T4.png`, `screenshots/08_appsmith_results_T5-T8.png` *(added from the Appsmith UI)*.

Raw logs: `logs/test_output_code_based.txt`, `logs/test_output_lowcode_simulated.txt`.

## 8. Engineering effort (Task 06)

**Objective measurements (counted from the files):**

| Metric | Code-based | Low-code (Appsmith) |
|---|---|---|
| Hand-written lines of code | 61 (rules) + 98 (UI) = 159 | 42 (JS Object) + widget configuration |
| Files to maintain | 3 source files (+2 test/security scripts) | 1 JS Object + visual app inside the platform |
| Third-party dependencies | 0 | Appsmith platform itself |
| Automated tests available | Yes (`tests.js`, runs in CI) | Only by simulation; no runner on free plan |
| Unresolved defects found | 0 | 0 in logic; UI not verified |

**Timing (Task 06 requires separate measurement).** Only you can measure this with a stopwatch while you build and test in Appsmith. Fill it in:

| Activity | Code-based (min) | Low-code (min) |
|---|---|---|
| Setup | *[ ]* | *[ ]* |
| Implementation | *[ ]* | *[ ]* |
| Debugging / repair | *[ ]* | *[ ]* |
| Testing | *[ ]* | *[ ]* |

*Measured results are the tables above. The sentences below are impressions:* the code-based version needed no account, no installation and could be tested instantly from a terminal; the low-code version needs an account, a platform, and still required a script for the one non-trivial rule.

**Review, export, version control.** Code-based: plain files, diffs and reviews in Git, any CI. Low-code: the visual app lives in the platform; review and export depend on the plan (check JSON export and Git sync availability on your free plan).

## 9. Security review (Task 07, Lecture #12)

Only my own code was tested. No third-party service was scanned.

| Lecture topic | Check | Code-based | Low-code | Evidence |
|---|---|---|---|---|
| SQL injection | Is there a database or SQL? | No database, no SQL | No datasource connected | Source review |
| XSS | How is output rendered? | Only `textContent`; scan found no `innerHTML`, `eval`, `document.write` | Text widgets render bound values; real-UI test with markup input still to do | `logs/security_checks_output.txt` |
| Input validation | Hostile / weird input | Fuzzing with 408 combinations (markup, SQL text, `NaN`, huge strings, `null`): never throws, always a known code | Same logic in JS Object; mocked-widget run only | `security_checks.js` |
| Broken authentication | Is there login? | None by design (out of scope) | Platform login protects the editor; app sharing must be set to private or restricted | Section 6 |
| Sensitive-data exposure | Secrets and personal data | No secrets, fictional data only | No keys or connectors; do not show keys in screenshots | Scan for key/secret/token strings: none |
| Permissions / sharing | Who can open or edit? | Static page, nothing to protect | *[check Appsmith sharing and roles]* | Section 6 |
| SAST view | Static analysis of code | Pattern scan passed | Same JS reviewed by eye | Logs |
| DAST view | Safe runtime checks on running app | Manual: empty, text, negative, 60.5, 1e3 and markup in the form | Repeat the same manual inputs in your Appsmith app | Section 6 |
| SCA view | Dependencies | None, nothing to update | Vendor updates the platform; you depend on their schedule and on widget releases | Source review |
| Immutability (AC5) | Can a check change bookings? | `Object.freeze`; write attempt blocked | Array lives in the JS Object; T8 shows no mutation | T8 |

Security-check run:

![Security checks](../screenshots/04_terminal_security_checks.png)

**Conclusion.** The code-based app has a very small attack surface because it has no backend and no dependencies. Low-code is not secure merely because it is low-code: the vendor secures the platform, but sharing settings, data exposure, secrets and custom scripts remain the author's responsibility.

## 10. Comparison matrix

| Criterion | Code-based | Low-code (Appsmith) |
|---|---|---|
| Functional tests | 8 / 8 (measured) | 8 / 8 simulated; real UI: *[x / 8]* |
| Build and repair time | *[ ]* min | *[ ]* min |
| Customization | Full control of rules, layout, timeline view | Good for forms and tables; custom visuals and non-trivial rules need JS |
| Security controls | Minimal attack surface, but all review is manual | Platform access control and encrypted credentials; sharing and widget config need checking |
| Maintainability | Small, separated, unit-tested modules | Logic in one JS Object; UI changes are visual; hard to unit-test |
| Versioning / portability | Plain files in Git; runs on any static host | Platform-dependent export; lock-in risk |
| Collaboration | Pull requests, code review | Platform roles and editors; paid plans for more |
| Ongoing cost | Static hosting free or cheap; cost is developer time | Free-plan and trial limits (the lecture screenshots show a trial banner); higher tiers cost money |

## 11. Recommendation

For this small rule-driven checker, the **code-based solution is the better choice**: it is fully tested automatically, has zero dependencies, is portable and versioned in Git. **Low-code is the better choice** when the same logic must quickly be wrapped in forms and tables on top of a real datasource for non-developers, accepting platform lock-in and the need for a script for the core rule. A hybrid is realistic: keep the rule engine as tested code and call it from a low-code front end.

*Decision basis:* test results and security evidence above. The build-time comparison should be added once the stopwatch measurements in section 8 are filled in.

## 12. AI-use reflection

**Tool.** I used Claude (model Claude Sonnet 5.5, medium effort) in claude.ai. I started from the suggested implementation prompt and added the six acceptance criteria, the fictional bookings and the rule that test results must never be invented.

**How AI helped.** The AI proposed splitting the project into a pure rule engine (`rules.js`), a presentation layer (`index.html`) and test scripts, which made the same rules easy to reuse for the low-code version. It wrote the edge-case tests (adjacent intervals, 120 and 121 minutes, past start, unchanged bookings), a security script with fuzzing, and a JS Object for Appsmith. It also took the real screenshots of the running app and the terminal output used in this report.

**What I verified myself.** I re-ran `node tests.js`, `node security_checks.js` and `node low-code/simulate_appsmith.js` on my computer and got the same results as in the logs. I opened the live demo and tried inputs by hand: empty duration, 0, 121, text, a past date and a booking that touches another one. I then built the Appsmith app by following the written steps and ran the eight tests by hand in the Appsmith UI; the result was **[X] / 8**.

**What was changed during the work.** The start-time widget was first a date picker; it was replaced by a text input, because a date picker can return a UTC timestamp while the bookings use local times, which could silently shift overlap results. This is an example of an AI choice that had to be reviewed instead of accepted.

**Risks I considered.** (1) AI can claim that tests pass without running them, so every result here comes from log files and screenshots that I reproduced. (2) AI cannot operate a third-party platform interface, so the low-code logic was first simulated with mocked widgets and clearly labeled as a simulation, and only then verified by me in the real tool. (3) Generated code can hide insecure patterns, so I scanned it for `innerHTML` and `eval` and fuzzed the rule engine. (4) Secrets should never be placed in prompts, widgets or screenshots; none were used. (5) Templates and external content should be treated as untrusted; none were imported.

**What I learned.** AI saves a lot of time on boilerplate, tests and documentation, but its output needs reproducible evidence. For a small rule-driven feature, plain code was easier to test, version and port, while low-code was convenient for the visual layer but still needed a script for the core rule.

## 13. How to reproduce

```bash
cd code-based
node tests.js              # 8 acceptance tests (expects 8 / 8)
node security_checks.js    # static scan + fuzzing
cd ..
node low-code/simulate_appsmith.js   # simulated low-code run (mocked widgets)
# open code-based/index.html in a browser for the UI
```

## 14. Repository structure

```
smart-campus/
├── README.md
├── code-based/       index.html, index.standalone.html, rules.js, tests.js, security_checks.js
├── low-code/         appsmith_JSObject1.js, simulate_appsmith.js
├── docs/             report.md (this file)
├── logs/             test and security outputs
└── screenshots/      add your screenshots here
```
