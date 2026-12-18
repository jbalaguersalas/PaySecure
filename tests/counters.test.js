const { test } = require("node:test");
const assert = require("node:assert");
const { loadScripts, same } = require("./load-script");

const { createRemovedCounter, createFingerprintLog } = loadScripts(["src/counters.js"]);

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

test("the counter saves once per delay and keeps the total", (_, done) => {
  const storage = fakeStorage({ cookiesRemoved: 10 });
  const counter = createRemovedCounter(
    async () => (await storage.get({ cookiesRemoved: 0 })).cookiesRemoved,
    async (total) => storage.set({ cookiesRemoved: total }),
    20
  );

  counter.add(3);
  counter.add(4);
  assert.strictEqual(storage.reads.length, 0);

  setTimeout(() => {
    assert.strictEqual(storage.data.cookiesRemoved, 17);
    assert.strictEqual(counter.pending(), 0);
    done();
  }, 60);
});

test("what is still not saved is counted in the total until it is", (_, done) => {
  const storage = fakeStorage({ cookiesRemoved: 0 });
  const counter = createRemovedCounter(
    async () => (await storage.get({ cookiesRemoved: 0 })).cookiesRemoved,
    async (total) => storage.set({ cookiesRemoved: total }),
    1000
  );
  counter.add(5);
  assert.strictEqual(counter.pending(), 5);
  done();
});

test("each kind of fingerprint attempt is saved once per page load", async () => {
  const storage = fakeStorage();
  const log = createFingerprintLog(storage, 50);

  await log.record(1, "Canvas");
  await log.queue;
  await log.record(1, "Canvas");
  await log.record(1, "WebGL");
  await log.queue;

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