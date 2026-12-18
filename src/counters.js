// Cookies removed, saved at most once per delay instead of once per cookie.
// readTotal() and writeTotal(total) talk to the storage.
function createRemovedCounter(readTotal, writeTotal, delayMs) {
  let pending = 0;
  let timer = null;

  function add(amount) {
    pending += amount;
    if (timer) {
      return;
    }
    timer = setTimeout(async () => {
      timer = null;
      const flushing = pending;
      try {
        await writeTotal((await readTotal()) + flushing);
        pending -= flushing;
      } catch {
        // kept in pending and saved with the next one
      }
    }, delayMs);
  }

  return { add: add, pending: () => pending };
}

// Fingerprint attempts per tab. `storage` is chrome.storage.session.
// The event name shared by fingerprint.js and the bridge is derived from the date,
// so a page can fire it and fake alerts. That cannot be fully closed (both
// scripts only talk through DOM events, which the page can see), so the damage
// is capped: maxPerTab alerts per tab and page load.
function createFingerprintLog(storage, maxPerTab) {
  const received = new Map(); // tabId -> alerts received this load
  // Written one after another so two simultaneous messages cannot overwrite each other.
  let queue = Promise.resolve();

  const keyFor = (tabId) => "fp_" + tabId;

  function record(tabId, kind) {
    const count = received.get(tabId) || 0;
    if (count >= maxPerTab) {
      return queue;
    }
    received.set(tabId, count + 1);
    queue = queue.then(async () => {
      const key = keyFor(tabId);
      const saved = await storage.get({ [key]: [] });
      if (!saved[key].includes(kind)) {
        await storage.set({ [key]: [...saved[key], kind] });
      }
    }).catch(() => {});
    return queue;
  }

  async function kinds(tabId) {
    const key = keyFor(tabId);
    const saved = await storage.get({ [key]: [] });
    return saved[key];
  }

  // The tab closed: only the count goes.
  function forget(tabId) {
    received.delete(tabId);
  }

  // A new page starts from zero.
  function reset(tabId) {
    forget(tabId);
    return storage.remove(keyFor(tabId));
  }

  return { record: record, kinds: kinds, forget: forget, reset: reset };
}

// The browser loads this as a plain script, and the tests read these from `self`
// (see tests/load-script.js).
Object.assign(self, { createRemovedCounter, createFingerprintLog });
