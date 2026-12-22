import { test } from "node:test";
import assert from "node:assert/strict";
import { ALL_IDS, parseReminders, toNotifications } from "./reminders.ts";

test("one weekly notification per chosen day, at the chosen time", () => {
  const list = toNotifications({ days: [2, 4, 4], time: "18:05" });
  assert.deepEqual(list.map((n) => n.schedule?.on), [{ weekday: 2, hour: 18, minute: 5 }, { weekday: 4, hour: 18, minute: 5 }]);
  const ids = ALL_IDS.map((x) => x.id);
  assert.ok(list.every((n) => ids.includes(n.id)), "every reminder can be cancelled later");
});

test("damaged saved reminders are ignored", () => {
  for (const bad of [null, "x", '{"days":[0],"time":"10:00"}', '{"days":[1],"time":"25:00"}', '{"days":1,"time":"10:00"}'])
    assert.equal(parseReminders(bad), null);
  assert.deepEqual(parseReminders('{"days":[1],"time":"09:30"}'), { days: [1], time: "09:30" });
});
