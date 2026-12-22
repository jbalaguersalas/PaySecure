// Runs in the page (MAIN world) before its own scripts. It adds tiny noise to the
// values used for fingerprinting, as Brave does. The noise is stable within a site
// for a day, so nothing breaks, and different on every site, so shops cannot link you.
(function () {
  "use strict";

  // The page APIs are patched by name, so their shapes are not worth typing.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  type Dynamic = any;

  // Do nothing on checkout and 3-D Secure pages: banks use these values to confirm it is you.
  const CHECKOUT = [
    /(^|\/)(checkout|checkouts|payment|payments|pago|pagos|pagar|caja|finalizar-?compra|tramitar-?pedido|realizar-?pedido|onepage|secure-checkout)(\/|$|[?.#_])/,
    /\/order\/confirm/, /\/buy\/spc/, /\/trade\/confirm/, /\/cart\/checkout/
  ];
  // Whole path segments only, so /acsesorios or /challenges stay protected.
  const BANK_PATH = /(^|\/)(3ds|3ds2|acs|challenge)(\/|$)/;
  // Needs a domain after the label: acs.org is not a bank subdomain.
  const BANK_HOST = /^(acs|3ds|3dsecure)\.[^.]+\.[^.]+/;

  function isSensitivePage(page: Location): boolean {
    const path = page.pathname.toLowerCase();
    return /^(checkout|pay|secure-?checkout)\./.test(page.hostname) || BANK_HOST.test(page.hostname) ||
      BANK_PATH.test(path) || CHECKOUT.some((r) => r.test(path + page.search.toLowerCase()));
  }

  // Looks at the frame and the parents it can read. Called on every read, because
  // single-page shops move to checkout without reloading.
  function isExempt(win: Dynamic): boolean {
    try {
      for (let frame = win; ; frame = frame.parent) {
        if (isSensitivePage(frame.location)) {
          return true;
        }
        if (!frame.parent || frame.parent === frame) {
          return false;
        }
      }
    } catch (error) {
      return false; // reached a cross-origin parent
    }
  }

  // Pages that load straight into checkout are not even patched.
  if (isExempt(window)) {
    return;
  }

  // Reflect.apply with a loose result: its own typing turns it into unknown.
  const apply: (target: Dynamic, self: unknown, args: unknown[]) => Dynamic = Reflect.apply;

  function hash(text: string): number { // 32-bit FNV-1a
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h >>> 0;
  }
  function hostnameOf(url: string): string {
    try {
      return new URL(url).hostname;
    } catch (error) {
      return "";
    }
  }

  // Host of the site in the address bar, so an embedded tracker gets different
  // noise on every shop.
  function topHostname(): string {
    try {
      return window.top!.location.hostname;
    } catch (error) {
      // cross-origin top
    }
    const ancestors = location.ancestorOrigins;
    if (ancestors && ancestors.length) {
      return hostnameOf(ancestors[ancestors.length - 1]);
    }
    // Without ancestorOrigins (older Firefox) the referrer is the best guess. It
    // names the parent, not the top, and is lost if the frame hides or reloads it.
    let frame: Window = window;
    try {
      while (frame.parent !== frame && frame.parent.document) {
        frame = frame.parent; // about:blank inherits from its parent
      }
    } catch (error) {
      // cross-origin parent
    }
    return hostnameOf(frame.document.referrer) || frame.location.hostname;
  }

  // Short list: enough for the shops our users visit.
  const DOUBLE_SUFFIXES = [
    "com.es", "org.es", "nom.es", "co.uk", "org.uk", "com.mx", "com.ar", "com.br",
    "com.co", "com.pe", "com.ve", "com.au", "co.nz", "co.jp", "co.in", "co.za", "com.tr"
  ];
  function siteOf(host: string): string {
    const labels = host.split(".");
    const keep = DOUBLE_SUFFIXES.includes(labels.slice(-2).join(".")) ? 3 : 2;
    return labels.slice(-keep).join(".");
  }

  const DAY = new Date().toISOString().slice(0, 10);
  const SITE = siteOf(topHostname());
  const SEED = hash("PaySecure|" + SITE + "|" + DAY);
  const EVENT_NAME = "ps-" + hash("PaySecure-event|" + DAY).toString(36);

  // Repeatable pseudo-random number for position i.
  function noise(i: number): number {
    let x = (SEED ^ Math.imul(i + 1, 0x9e3779b1)) >>> 0;
    x ^= x >>> 16; x = Math.imul(x, 0x85ebca6b) >>> 0;
    x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35) >>> 0;
    x ^= x >>> 16;
    return x >>> 0;
  }

  // Tell the extension about each kind of attempt only once.
  const reported = new Set<string>();
  function report(kind: string): void {
    if (reported.has(kind)) {
      return;
    }
    reported.add(kind);
    try {
      document.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: kind }));
    } catch (error) {
      // no document yet
    }
  }

  const installed = new WeakSet<object>();

  function install(win: Dynamic): void {
    if (!win || installed.has(win)) {
      return;
    }
    installed.add(win);

    const exempt = () => isExempt(win);
    const originals = new WeakMap<object, unknown>(); // fake function -> original

    // Make our functions print "[native code]" like the real ones.
    const FnProto = win.Function.prototype;
    const nativeToString = FnProto.toString;
    const toStringProxy = new Proxy(nativeToString, {
      apply(target, thisArg, args) {
        return apply(target, originals.get(thisArg) || thisArg, args);
      }
    });
    originals.set(toStringProxy, nativeToString);
    Object.defineProperty(FnProto, "toString", {
      value: toStringProxy, writable: true, configurable: true, enumerable: false
    });

    // Same name and length as the original, and no prototype (like native functions).
    function disguise(fake: Dynamic, original: Dynamic): Dynamic {
      Object.defineProperty(fake, "name", { value: original.name });
      Object.defineProperty(fake, "length", { value: original.length });
      originals.set(fake, original);
      return fake;
    }

    function patchMethod(proto: Dynamic, name: string, build: (original: Dynamic) => Dynamic): void {
      const desc = proto && Object.getOwnPropertyDescriptor(proto, name);
      if (!desc || typeof desc.value !== "function") {
        return;
      }
      const fake = disguise(build(desc.value), desc.value);
      Object.defineProperty(proto, name, Object.assign({}, desc, { value: fake }));
    }

    function patchGetter(proto: Dynamic, name: string, build: (original: Dynamic) => Dynamic): void {
      const desc = proto && Object.getOwnPropertyDescriptor(proto, name);
      if (!desc || typeof desc.get !== "function") {
        return;
      }
      const fake = disguise(build(desc.get), desc.get);
      Object.defineProperty(proto, name, Object.assign({}, desc, { get: fake }));
    }

    // Sets the last bit of about 1 in 32 visible pixels. Half of them already have
    // that value. Setting instead of flipping matters: a same-site frame is patched
    // by its own script and again by the parent, and two flips would cancel out.
    function farblePixels(data: Dynamic): void {
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] === 0) {
          continue; // leave transparent pixels alone
        }
        const n = noise(i >> 2);
        if ((n & 31) === 0) {
          const channel = (n >>> 6) % 3;
          data[i + channel] = (data[i + channel] & 254) | ((n >>> 5) & 1);
        }
      }
    }

    const Ctx2D = win.CanvasRenderingContext2D && win.CanvasRenderingContext2D.prototype;
    const originalGetImageData = Ctx2D && Ctx2D.getImageData;

    patchMethod(Ctx2D, "getImageData", (original) => ({
      getImageData(this: Dynamic, ...args: unknown[]) {
        const image = apply(original, this, args);
        if (!exempt()) {
          report("Canvas");
          farblePixels(image.data);
        }
        return image;
      }
    }).getImageData);

    // toDataURL and toBlob work on a copy.
    function farbledCopy(canvas: HTMLCanvasElement): HTMLCanvasElement | null {
      const w = canvas.width;
      const h = canvas.height;
      if (!w || !h || w * h > 4000000 || !originalGetImageData) {
        return null; // empty or huge (image editors): leave it
      }
      const copy = win.document.createElement("canvas");
      copy.width = w;
      copy.height = h;
      const ctx = copy.getContext("2d")!;
      ctx.drawImage(canvas, 0, 0);
      const image = apply(originalGetImageData, ctx, [0, 0, w, h]);
      farblePixels(image.data);
      ctx.putImageData(image, 0, 0);
      return copy;
    }

    const CanvasProto = win.HTMLCanvasElement && win.HTMLCanvasElement.prototype;
    patchMethod(CanvasProto, "toDataURL", (original) => ({
      toDataURL(this: HTMLCanvasElement, ...args: unknown[]) {
        if (exempt()) return apply(original, this, args);
        report("Canvas");
        let copy: HTMLCanvasElement | null = null;
        try { copy = farbledCopy(this); } catch (error) { copy = null; }
        return apply(original, copy || this, args);
      }
    }).toDataURL);
    patchMethod(CanvasProto, "toBlob", (original) => ({
      toBlob(this: HTMLCanvasElement, ...args: unknown[]) {
        if (exempt()) return apply(original, this, args);
        report("Canvas");
        let copy: HTMLCanvasElement | null = null;
        try { copy = farbledCopy(this); } catch (error) { copy = null; }
        return apply(original, copy || this, args);
      }
    }).toBlob);

    // Hide the exact GPU model and perturb pixel reads.
    const UNMASKED_VENDOR = 0x9245;
    const UNMASKED_RENDERER = 0x9246;
    for (const name of ["WebGLRenderingContext", "WebGL2RenderingContext"]) {
      const proto = win[name] && win[name].prototype;
      patchMethod(proto, "getParameter", (original) => ({
        getParameter(this: Dynamic, ...args: Dynamic[]) {
          if (exempt()) return apply(original, this, args);
          const parameter = args[0];
          if (parameter === UNMASKED_VENDOR) {
            report("WebGL");
            return "Google Inc.";
          }
          if (parameter === UNMASKED_RENDERER) {
            report("WebGL");
            return "ANGLE (Generic, Generic Renderer)";
          }
          return apply(original, this, args);
        }
      }).getParameter);
      patchMethod(proto, "readPixels", (original) => ({
        readPixels(this: Dynamic, ...args: Dynamic[]) {
          const result = apply(original, this, args);
          const pixels = args[6];
          if (pixels && pixels.BYTES_PER_ELEMENT === 1 && !exempt()) {
            report("WebGL");
            farblePixels(pixels);
          }
          return result;
        }
      }).readPixels);
    }

    // Inaudible changes in the audio data.
    const farbledBuffers = new WeakSet<object>();
    const AudioBufferProto = win.AudioBuffer && win.AudioBuffer.prototype;
    patchMethod(AudioBufferProto, "getChannelData", (original) => ({
      getChannelData(this: Dynamic, ...args: unknown[]) {
        const data = apply(original, this, args);
        if (!farbledBuffers.has(data) && !exempt()) {
          farbledBuffers.add(data);
          report("Audio");
          for (let i = 0; i < data.length; i += 97) {
            data[i] += ((noise(i) % 1000) - 500) * 1e-10;
          }
        }
        return data;
      }
    }).getChannelData);
    const AnalyserProto = win.AnalyserNode && win.AnalyserNode.prototype;
    patchMethod(AnalyserProto, "getFloatFrequencyData", (original) => ({
      getFloatFrequencyData(this: Dynamic, ...args: Dynamic[]) {
        const result = apply(original, this, args);
        const array = args[0];
        if (array && !exempt()) {
          report("Audio");
          for (let i = 0; i < array.length; i++) {
            array[i] += ((noise(i) % 100) - 50) * 1e-4;
          }
        }
        return result;
      }
    }).getFloatFrequencyData);

    const NavProto = win.Navigator && win.Navigator.prototype;
    patchGetter(NavProto, "hardwareConcurrency", (original) => Object.getOwnPropertyDescriptor({
      get hardwareConcurrency() {
        const real = apply(original, this, []);
        if (exempt()) return real;
        report("Procesador");
        // min() gives the same answer when the frame was patched twice.
        return Math.min([2, 4, 6, 8][SEED % 4], real);
      }
    }, "hardwareConcurrency")!.get);

    patchGetter(NavProto, "deviceMemory", (original) => Object.getOwnPropertyDescriptor({
      get deviceMemory() {
        const real = apply(original, this, []);
        if (exempt()) return real;
        report("Memoria");
        return Math.min([2, 4, 8][(SEED >>> 3) % 3], real);
      }
    }, "deviceMemory")!.get);

    // Only the main language: the full list is very identifying.
    patchGetter(NavProto, "languages", (original) => Object.getOwnPropertyDescriptor({
      get languages() {
        const real = apply(original, this, []);
        if (exempt()) return real;
        report("Idioma");
        return Object.freeze(real && real.length ? [real[0]] : []);
      }
    }, "languages")!.get);

    // Hide the taskbar size and position.
    const ScreenProto = win.Screen && win.Screen.prototype;
    const screenWidth = ScreenProto && Object.getOwnPropertyDescriptor(ScreenProto, "width");
    const screenHeight = ScreenProto && Object.getOwnPropertyDescriptor(ScreenProto, "height");
    if (screenWidth && screenHeight) {
      patchGetter(ScreenProto, "availWidth", (original) => Object.getOwnPropertyDescriptor({
        get availWidth() {
          if (exempt()) return apply(original, this, []);
          report("Pantalla");
          return apply(screenWidth.get, this, []);
        }
      }, "availWidth")!.get);
      patchGetter(ScreenProto, "availHeight", (original) => Object.getOwnPropertyDescriptor({
        get availHeight() {
          if (exempt()) return apply(original, this, []);
          report("Pantalla");
          return apply(screenHeight.get, this, []);
        }
      }, "availHeight")!.get);
      patchGetter(ScreenProto, "availLeft", (original) => Object.getOwnPropertyDescriptor({
        get availLeft() { return exempt() ? apply(original, this, []) : 0; }
      }, "availLeft")!.get);
      patchGetter(ScreenProto, "availTop", (original) => Object.getOwnPropertyDescriptor({
        get availTop() { return exempt() ? apply(original, this, []) : 0; }
      }, "availTop")!.get);
    }

    // Basic data only: no exact OS version or device model.
    const UAProto = win.NavigatorUAData && win.NavigatorUAData.prototype;
    patchMethod(UAProto, "getHighEntropyValues", (original) => ({
      getHighEntropyValues(this: Dynamic, hints: unknown) {
        if (exempt()) return apply(original, this, [hints]);
        report("Agente de usuario");
        return apply(original, this, [[]]).then((base: Dynamic) => {
          const result: Dynamic = Object.assign({}, base);
          const list = Array.isArray(hints) ? hints : [];
          const versionOf = (brands: Dynamic) => (brands || []).map((b: Dynamic) => ({ brand: b.brand, version: b.version + ".0.0.0" }));
          if (list.includes("architecture")) result.architecture = "";
          if (list.includes("bitness")) result.bitness = "";
          if (list.includes("model")) result.model = "";
          if (list.includes("platformVersion")) result.platformVersion = "";
          if (list.includes("wow64")) result.wow64 = false;
          if (list.includes("fullVersionList")) result.fullVersionList = versionOf(base.brands);
          if (list.includes("uaFullVersion")) {
            const main = (base.brands || []).find((b: Dynamic) => !/not/i.test(b.brand));
            result.uaFullVersion = main ? main.version + ".0.0.0" : "";
          }
          return result;
        });
      }
    }).getHighEntropyValues);

    // A common trick is to create an empty frame and measure from inside it,
    // so patch frames as soon as they are accessed.
    const IFrameProto = win.HTMLIFrameElement && win.HTMLIFrameElement.prototype;
    patchGetter(IFrameProto, "contentWindow", (original) => Object.getOwnPropertyDescriptor({
      get contentWindow() {
        const child = apply(original, this, []);
        try { install(child); } catch (error) { /* cross-origin frame */ }
        return child;
      }
    }, "contentWindow")!.get);
    patchGetter(IFrameProto, "contentDocument", (original) => Object.getOwnPropertyDescriptor({
      get contentDocument() {
        const doc = apply(original, this, []);
        try { if (doc) install(doc.defaultView); } catch (error) { /* not accessible */ }
        return doc;
      }
    }, "contentDocument")!.get);
  }

  install(window);
})();
