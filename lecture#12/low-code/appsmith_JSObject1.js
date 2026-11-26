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
