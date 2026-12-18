// Cookies removed, saved at most once per delay instead of once per cookie.
// readTotal() and writeTotal(total) talk to the storage.
function createRemovedCounter(
  readTotal: () => Promise<number>,
  writeTotal: (total: number) => Promise<unknown>,
  delayMs: number
) {
  let pending = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;

  function add(amount: number): void {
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
function createFingerprintLog(storage: chrome.storage.StorageArea, maxPerTab: number) {
  const received = new Map<number, number>(); // tabId -> alerts received this load
  // Written one after another so two simultaneous messages cannot overwrite each other.
  let queue: Promise<void> = Promise.resolve();

  const keyFor = (tabId: number) => "fp_" + tabId;

  async function readKinds(key: string): Promise<string[]> {
    const saved = await storage.get({ [key]: [] });
    return saved[key] as string[];
  }

  function record(tabId: number, kind: string): Promise<void> {
    const count = received.get(tabId) || 0;
    if (count >= maxPerTab) {
      return queue;
    }
    received.set(tabId, count + 1);
    queue = queue.then(async () => {
      const key = keyFor(tabId);
      const kinds = await readKinds(key);
      if (!kinds.includes(kind)) {
        await storage.set({ [key]: [...kinds, kind] });
      }
    }).catch(() => {});
    return queue;
  }

  function kinds(tabId: number): Promise<string[]> {
    return readKinds(keyFor(tabId));
  }

  // The tab closed: only the count goes.
  function forget(tabId: number): void {
    received.delete(tabId);
  }

  // A new page starts from zero.
  function reset(tabId: number): Promise<void> {
    forget(tabId);
    return storage.remove(keyFor(tabId));
  }

  return { record: record, kinds: kinds, forget: forget, reset: reset };
}

// The browser loads this as a plain script, and the tests read these from `self`
// (see tests/load-script.js).
Object.assign(self, { createRemovedCounter, createFingerprintLog });
