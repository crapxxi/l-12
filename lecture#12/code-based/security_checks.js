// Run: node security_checks.js  -> static scan + runtime fuzzing of the rules engine (own code only).
const fs = require("fs"), R = require("./rules.js");
let fail = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fail++; };
const html = fs.readFileSync(__dirname + "/index.html", "utf8"), js = fs.readFileSync(__dirname + "/rules.js", "utf8");
for (const bad of ["innerHTML", "outerHTML", "document.write", "eval(", "new Function", "insertAdjacentHTML"])
  ok(!html.includes(bad) && !js.includes(bad), "no use of " + bad);
ok(!/(src|href)\s*=\s*["']https?:/i.test(html), "no external scripts, styles or links (no third-party dependencies)");
ok(!/(api[_-]?key|secret|token|password)/i.test(html + js), "no secrets or credentials in source");
const NOW = new Date("2030-03-01T09:00"), CODES = Object.keys(R.MESSAGES);
const weird = ["", " ", "abc", "<script>alert(1)</script>", "'; DROP TABLE bookings;--", "-5", "60.5", "1e3", "9".repeat(400), null, undefined, NaN, Infinity, {}, [], "0x10", "٣٠"];
let all = true;
for (const d of weird) for (const s of ["2030-03-12T11:30", "", "garbage", "<img src=x onerror=alert(1)>", null, undefined]) for (const b of [true, false, "yes", undefined]) {
  try { const r = R.check({ start: s, durationMin: d, blocked: b }, R.BOOKINGS, NOW); if (typeof r.available !== "boolean" || !CODES.includes(r.code)) all = false; } catch (e) { all = false; }
}
ok(all, "fuzzing (" + weird.length * 6 * 4 + " weird inputs): never throws, always returns a known reason code");
ok(R.check({ start: "2030-03-12T11:30", durationMin: "<b>1</b>", blocked: false }, R.BOOKINGS, NOW).code === "DURATION_INVALID", "markup in duration rejected");
let threw = false; try { "use strict"; (function () { "use strict"; R.BOOKINGS[0].start = "x"; })(); } catch (e) { threw = true; }
ok(threw && R.BOOKINGS[0].start === "2030-03-12T10:00", "booking data is immutable (write attempt blocked)");
console.log(fail ? "\n" + fail + " check(s) failed" : "\nAll security checks passed");
process.exit(fail ? 1 : 0);
