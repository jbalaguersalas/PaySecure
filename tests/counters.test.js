const { test } = require("node:test");
const assert = require("node:assert");
const { loadScripts, same } = require("./load-script");

const { createRemovedCounter, createFingerprintLog } = loadScripts(["counters.js"]);

// Short delay, so no test leaves a real timer waiting.
const DELAY_MS = 5;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function counterOn(storage, writeTotal) {
  return createRemovedCounter(
    async () => (await storage.get({ cookiesRemoved: 0 })).cookiesRemoved,
    writeTotal || (async (total) => storage.set({ cookiesRemoved: total })),
    DELAY_MS
  );
}

// A fake storage where reads and writes can be resolved by hand.
function fakeStorage(initial = {}) {
  const data = { ...initial };
  const reads = [];
  return {
    data: data,
    reads: reads,
    get: async (keys) => {
      reads.push(keys);
      const result = {};
      for (const [key, fallback] of Object.entries(keys)) {
        result[key] = key in data ? data[key] : fallback;
      }
      return result;
    },
    set: async (values) => Object.assign(data, values),
    remove: async (key) => { delete data[key]; }
  };
}

test("the counter saves once per delay and keeps the total", async () => {
  const storage = fakeStorage({ cookiesRemoved: 10 });
  const counter = counterOn(storage);

  counter.add(3);
  counter.add(4);
  assert.strictEqual(storage.reads.length, 0);

  await wait(DELAY_MS * 8);
  assert.strictEqual(storage.data.cookiesRemoved, 17);
  assert.strictEqual(counter.pending(), 0);
  assert.strictEqual(storage.reads.length, 1);
});

test("what is still not saved is counted in the total until it is", async () => {
  const storage = fakeStorage({ cookiesRemoved: 0 });
  const counter = counterOn(storage);

  counter.add(5);
  assert.strictEqual(counter.pending(), 5);

  await wait(DELAY_MS * 8);
  assert.strictEqual(counter.pending(), 0);
});

test("if saving fails, nothing is lost: it is saved with the next one", async () => {
  const storage = fakeStorage({ cookiesRemoved: 10 });
  let writes = 0;
  const counter = counterOn(storage, async (total) => {
    writes++;
    if (writes === 1) {
      throw new Error("storage busy");
    }
    return storage.set({ cookiesRemoved: total });
  });

  counter.add(3);
  await wait(DELAY_MS * 8);
  assert.strictEqual(counter.pending(), 3);
  assert.strictEqual(storage.data.cookiesRemoved, 10);

  counter.add(2);
  await wait(DELAY_MS * 8);
  assert.strictEqual(storage.data.cookiesRemoved, 15);
  assert.strictEqual(counter.pending(), 0);
});

test("each kind of fingerprint attempt is saved once per page load", async () => {
  const storage = fakeStorage();
  const log = createFingerprintLog(storage, 50);

  await log.record(1, "Canvas");
  await log.record(1, "Canvas");
  await log.record(1, "WebGL");

  same(storage.data.fp_1, ["Canvas", "WebGL"]);
  same(await log.kinds(1), ["Canvas", "WebGL"]);
});

test("a fake flood of alerts is capped per tab", async () => {
  const storage = fakeStorage();
  const log = createFingerprintLog(storage, 2);

  await Promise.all([
    log.record(7, "Canvas"), log.record(7, "WebGL"),
    log.record(7, "Audio"), log.record(7, "Memoria")
  ]);

  same(storage.data.fp_7, ["Canvas", "WebGL"]);
});

test("a new page or a new tab start from zero", async () => {
  const storage = fakeStorage({ fp_2: ["Canvas"] });
  const log = createFingerprintLog(storage, 50);

  await log.reset(2);
  same(await log.kinds(2), []);
  same(storage.data, {});

  log.record(2, "WebGL");
  log.forget(2);
  await log.record(2, "WebGL"); // the cap forgets the closed tab
  same(storage.data.fp_2, ["WebGL"]);
});