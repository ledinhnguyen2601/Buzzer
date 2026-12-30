import assert from "node:assert/strict";
import {
  sortBuzzes,
  formatSeconds,
  formatDelta,
  sanitizeTeamName,
  parseQueryParams,
} from "../js/core.js";

const tests = [
  {
    name: "sortBuzzes sorts ascending by timestamp",
    fn() {
      const buzzes = {
        teamB: { name: "Đội B", timestamp: 1000 + 842 },
        teamA: { name: "Đội A", timestamp: 1000 + 500 },
        teamC: { name: "Đội C", timestamp: 1000 + 1200 },
      };
      const sorted = sortBuzzes(buzzes, 1000);
      assert.deepEqual(
        sorted.map((item) => item.key),
        ["teamA", "teamB", "teamC"]
      );
      assert.deepEqual(
        sorted.map((item) => item.elapsedMs),
        [500, 842, 1200]
      );
    },
  },
  {
    name: "sortBuzzes breaks timestamp ties by key ascending",
    fn() {
      const buzzes = {
        teamZ: { name: "Z", timestamp: 2000 },
        teamA: { name: "A", timestamp: 2000 },
        teamM: { name: "M", timestamp: 2000 },
      };
      const sorted = sortBuzzes(buzzes, 1500);
      assert.deepEqual(
        sorted.map((item) => item.key),
        ["teamA", "teamM", "teamZ"]
      );
    },
  },
  {
    name: "formatSeconds formats milliseconds with 3 decimal digits",
    fn() {
      assert.equal(formatSeconds(842), "0.842s");
      assert.equal(formatSeconds(0), "0.000s");
      assert.equal(formatSeconds(12345), "12.345s");
    },
  },
  {
    name: "formatDelta formats positive offsets with plus prefix",
    fn() {
      assert.equal(formatDelta(125), "+0.125s");
      assert.equal(formatDelta(0), "+0.000s");
      assert.equal(formatDelta(2500), "+2.500s");
    },
  },
  {
    name: "negative elapsed and delta values clamp to 0.000s",
    fn() {
      assert.equal(formatSeconds(-50), "0.000s");
      assert.equal(formatDelta(-120), "+0.000s");
      const sorted = sortBuzzes(
        { teamEarly: { name: "Sớm", timestamp: 950 } },
        1000
      );
      assert.equal(sorted[0].elapsedMs, 0);
      assert.equal(formatSeconds(sorted[0].elapsedMs), "0.000s");
    },
  },
  {
    name: "sortBuzzes returns empty array for null or empty object",
    fn() {
      assert.deepEqual(sortBuzzes(null, 1000), []);
      assert.deepEqual(sortBuzzes(undefined, 1000), []);
      assert.deepEqual(sortBuzzes({}, 1000), []);
    },
  },
  {
    name: "sanitizeTeamName trims whitespace and limits to 24 characters",
    fn() {
      assert.equal(sanitizeTeamName("  Đội 1  "), "Đội 1");
      const longName = "  ABCDEFGHIJKLMNOPQRSTUVWXYZ123456  ";
      const sanitized = sanitizeTeamName(longName);
      assert.equal(sanitized.length, 24);
      assert.equal(sanitized, "ABCDEFGHIJKLMNOPQRSTUVWX");
    },
  },
  {
    name: "parseQueryParams parses room, bg, mode, mute, and max",
    fn() {
      const parsed = parseQueryParams("?room=abc&bg=green&mode=mini&mute=1");
      assert.equal(parsed.room, "abc");
      assert.equal(parsed.bg, "green");
      assert.equal(parsed.mode, "mini");
      assert.equal(parsed.mute, true);
      assert.equal(parsed.max, 5);

      const customMax = parseQueryParams("?room=xyz&max=3&mute=0");
      assert.equal(customMax.room, "xyz");
      assert.equal(customMax.max, 3);
      assert.equal(customMax.mute, false);
    },
  },
];

let passed = 0;
for (const testCase of tests) {
  testCase.fn();
  passed += 1;
  console.log(`PASS ${passed}/${tests.length}: ${testCase.name}`);
}

console.log(`All ${passed} tests passed.`);
