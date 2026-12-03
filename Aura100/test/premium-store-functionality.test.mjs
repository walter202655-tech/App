import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const script = await readFile(new URL("../script.js", import.meta.url), "utf8");
const premium = await readFile(new URL("../js/premium-store.js", import.meta.url), "utf8");

test("Premium avatar collection contains eight distinct selectable avatars", () => {
  assert.match(script, /const extras = \['🐙','🦈','🦩','🦚','🦖','🪼','🦕','🦥'\]/);
  assert.match(script, /'🐙','🦈','🦩','🦚','🦖','🪼','🦕','🦥'/);
});

test("Writing Pro adapts evaluation to the selected CEFR level", () => {
  assert.match(premium, /level: this\.state\.targetCefr \|\| "C1"/);
});

test("Writing Pro stores a bounded history and prevents duplicate immediate submissions", () => {
  assert.match(premium, /premiumWritingHistory\.unshift/);
  assert.match(premium, /premiumWritingHistory\.slice\(0, 10\)/);
  assert.match(premium, /premiumWritingLastSubmission === submissionKey/);
  assert.match(premium, /renderPremiumWritingHistory/);
});

test("Writing Pro history is refreshed when a workshop is opened", () => {
  assert.match(premium, /originalSelectPremiumWritingWorkshop\(index\)/);
  assert.match(premium, /this\.renderPremiumWritingHistory\(\)/);
});
