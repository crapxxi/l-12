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
