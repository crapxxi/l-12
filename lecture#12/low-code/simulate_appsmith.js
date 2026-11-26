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
