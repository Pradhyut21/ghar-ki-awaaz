import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { limit } from "../lib/limit";

let now = 0;
const { VERCEL, VERCEL_ENV } = process.env;
beforeEach(() => {
  // Start each case beyond both prior rolling windows.
  now += 3_600_001;
  mock.method(Date, "now", () => now);
  process.env.VERCEL = "1";
  process.env.VERCEL_ENV = "production";
});

afterEach(() => {
  mock.restoreAll();
  if (VERCEL === undefined) delete process.env.VERCEL;
  else process.env.VERCEL = VERCEL;
  if (VERCEL_ENV === undefined) delete process.env.VERCEL_ENV;
  else process.env.VERCEL_ENV = VERCEL_ENV;
});

function action(ip: string, forwarded = "192.0.2.1") {
  return limit(
    new Request("https://example.org/api/note", {
      method: "POST",
      headers: { "x-vercel-forwarded-for": ip, "x-forwarded-for": forwarded },
    }),
  );
}

test("parallel requests share eight slots, and another IP has its own", async () => {
  const result = await Promise.all(
    Array.from({ length: 20 }, (_, i) => action("2001:db8::1", "192.0.2." + i)),
  );
  assert.deepEqual(result, [...Array(8).fill(0), ...Array(12).fill(60)]);
  assert.equal(await action("2001:db8::2"), 0);
});

test("a blocked attempt never delays the next available slot", async () => {
  const ip = "192.0.2.5";
  assert.equal(await action(ip), 0);
  now += 20_000;
  for (let i = 0; i < 7; i++) assert.equal(await action(ip), 0);
  assert.equal(await action(ip), 40);
  now += 39_999;
  assert.equal(await action(ip), 1);
  now++;
  assert.equal(await action(ip), 0);
  assert.equal(await action(ip), 20);
});

test("the instance admits only 80 actions in a rolling hour", async () => {
  for (let i = 0; i < 80; i++) {
    assert.equal(await action("192.0.2." + (1 + Math.floor(i / 8))), 0);
  }
  assert.equal(await action("192.0.2.1"), 3600);
  now += 3_599_999;
  assert.equal(await action("192.0.2.120"), 1);
  now++;
  assert.equal(await action("192.0.2.120"), 0);
});

test("local clients cannot choose identities through headers", async () => {
  delete process.env.VERCEL;
  for (let i = 0; i < 8; i++) assert.equal(await action("192.0.2." + i), 0);
  assert.equal(await action("192.0.2.34"), 60);
});

test("malformed or missing edge IPs share a single bucket", async () => {
  for (let i = 0; i < 8; i++) assert.equal(await action("invalid" + i), 0);
  assert.equal(await limit(new Request("https://example.org/api/reply")), 60);
});
