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
