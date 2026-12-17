// =============================================================
// PaySecure v9 - fingerprint.js
// Protección contra la huella digital del navegador.
//
// Se ejecuta DENTRO de cada web (mundo "MAIN"), antes que sus scripts.
// No bloquea nada: añade un "ruido" mínimo e invisible a los datos que
// se usan para identificarte (como hace Brave). El ruido es:
//   - estable dentro de una misma web durante el día (no rompe nada)
//   - distinto en cada web (no pueden reconocerte de una tienda a otra)
//
// No se ejecuta en páginas de pago, pasarelas, antifraude ni inicio de
// sesión: los bancos usan estos datos para confirmar que eres tú.
// Este archivo no envía nada a ningún servidor.
// =============================================================
(function () {
  "use strict";

  // ---------- 0) ¿Estamos en una página de pago? Entonces no hacemos nada ----------
  const CHECKOUT = [
    /(^|\/)(checkout|checkouts|payment|payments|pago|pagos|pagar|caja|finalizar-?compra|tramitar-?pedido|realizar-?pedido|onepage|secure-checkout)(\/|$|[?.#_])/,
    /\/order\/confirm/, /\/buy\/spc/, /\/trade\/confirm/, /\/cart\/checkout/
  ];
  try {
    const path = (location.pathname + location.search).toLowerCase();
    if (/^(checkout|pay|secure-?checkout)\./.test(location.hostname) || CHECKOUT.some((r) => r.test(path))) {
      return;
    }
  } catch (error) {
    return;
  }

  // ---------- 1) Semilla: distinta por web y por día ----------
  function hash(text) { // FNV-1a de 32 bits
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h >>> 0;
  }
  const DAY = new Date().toISOString().slice(0, 10);
  const SITE = location.hostname.split(".").slice(-2).join(".");
  const SEED = hash("PaySecure|" + SITE + "|" + DAY);
  const EVENT_NAME = "ps-" + hash("PaySecure-event|" + DAY).toString(36);

  // Número "aleatorio" pero repetible para cada posición i.
  function noise(i) {
    let x = (SEED ^ Math.imul(i + 1, 0x9e3779b1)) >>> 0;
    x ^= x >>> 16; x = Math.imul(x, 0x85ebca6b) >>> 0;
    x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35) >>> 0;
    x ^= x >>> 16;
    return x >>> 0;
  }

  // ---------- 2) Avisar a la extensión (una vez por tipo) ----------
  const reported = new Set();
  function report(kind) {
    if (reported.has(kind)) {
      return;
    }
    reported.add(kind);
    try {
      document.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: kind }));
    } catch (error) {
      // Sin documento todavía: no pasa nada.
    }
  }

  // ---------- 3) Herramientas para cambiar funciones sin que se note ----------
  const installed = new WeakSet();

  function install(win) {
    if (!win || installed.has(win)) {
      return;
    }
    installed.add(win);

    const originals = new WeakMap(); // función falsa -> original

    // Que nuestras funciones digan "[native code]" como las de verdad.
    const FnProto = win.Function.prototype;
    const nativeToString = FnProto.toString;
    const toStringProxy = new Proxy(nativeToString, {
      apply(target, thisArg, args) {
        return Reflect.apply(target, originals.get(thisArg) || thisArg, args);
      }
    });
    originals.set(toStringProxy, nativeToString);
    Object.defineProperty(FnProto, "toString", {
      value: toStringProxy, writable: true, configurable: true, enumerable: false
    });

    // Crea una función con el mismo nombre y longitud que la original,
    // y sin "prototype" (como las funciones nativas).
    function disguise(fake, original) {
      Object.defineProperty(fake, "name", { value: original.name });
      Object.defineProperty(fake, "length", { value: original.length });
      originals.set(fake, original);
      return fake;
    }

    function patchMethod(proto, name, build) {
      const desc = proto && Object.getOwnPropertyDescriptor(proto, name);
      if (!desc || typeof desc.value !== "function") {
        return;
      }
      const fake = disguise(build(desc.value), desc.value);
      Object.defineProperty(proto, name, Object.assign({}, desc, { value: fake }));
    }

    function patchGetter(proto, name, build) {
      const desc = proto && Object.getOwnPropertyDescriptor(proto, name);
      if (!desc || typeof desc.get !== "function") {
        return;
      }
      const fake = disguise(build(desc.get), desc.get);
      Object.defineProperty(proto, name, Object.assign({}, desc, { get: fake }));
    }

    // ---------- CANVAS ----------
    // Cambia el último bit de ~1 de cada 64 píxeles visibles. Invisible al ojo.
    function farblePixels(data) {
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] === 0) {
          continue; // No tocamos píxeles transparentes
        }
        const n = noise(i >> 2);
        if ((n & 63) === 0) {
          const channel = (n >>> 6) % 3;
          data[i + channel] ^= 1;
        }
      }
    }

    const Ctx2D = win.CanvasRenderingContext2D && win.CanvasRenderingContext2D.prototype;
    const originalGetImageData = Ctx2D && Ctx2D.getImageData;

    patchMethod(Ctx2D, "getImageData", (original) => ({
      getImageData(...args) {
        const image = Reflect.apply(original, this, args);
        report("Canvas");
        farblePixels(image.data);
        return image;
      }
    }).getImageData);

    // Para exportar (toDataURL / toBlob) trabajamos sobre una copia.
    function farbledCopy(canvas) {
      const w = canvas.width;
      const h = canvas.height;
      if (!w || !h || w * h > 4000000 || !originalGetImageData) {
        return null; // Vacío o enorme (editores de imagen): no tocamos
      }
      const copy = win.document.createElement("canvas");
      copy.width = w;
      copy.height = h;
      const ctx = copy.getContext("2d");
      ctx.drawImage(canvas, 0, 0);
      const image = Reflect.apply(originalGetImageData, ctx, [0, 0, w, h]);
      farblePixels(image.data);
      ctx.putImageData(image, 0, 0);
      return copy;
    }

    const CanvasProto = win.HTMLCanvasElement && win.HTMLCanvasElement.prototype;
    patchMethod(CanvasProto, "toDataURL", (original) => ({
      toDataURL(...args) {
        report("Canvas");
        let copy = null;
        try { copy = farbledCopy(this); } catch (error) { copy = null; }
        return Reflect.apply(original, copy || this, args);
      }
    }).toDataURL);
    patchMethod(CanvasProto, "toBlob", (original) => ({
      toBlob(...args) {
        report("Canvas");
        let copy = null;
        try { copy = farbledCopy(this); } catch (error) { copy = null; }
        return Reflect.apply(original, copy || this, args);
      }
    }).toBlob);

    // ---------- WEBGL ----------
    // Ocultamos el modelo exacto de tarjeta gráfica y alteramos la lectura de píxeles.
    const UNMASKED_VENDOR = 0x9245;
    const UNMASKED_RENDERER = 0x9246;
    for (const name of ["WebGLRenderingContext", "WebGL2RenderingContext"]) {
      const proto = win[name] && win[name].prototype;
      patchMethod(proto, "getParameter", (original) => ({
        getParameter(parameter) {
          if (parameter === UNMASKED_VENDOR) {
            report("WebGL");
            return "Google Inc.";
          }
          if (parameter === UNMASKED_RENDERER) {
            report("WebGL");
            return "ANGLE (Generic, Generic Renderer)";
          }
          return Reflect.apply(original, this, arguments);
        }
      }).getParameter);
      patchMethod(proto, "readPixels", (original) => ({
        readPixels(...args) {
          const result = Reflect.apply(original, this, args);
          const pixels = args[6];
          if (pixels && pixels.BYTES_PER_ELEMENT === 1) {
            report("WebGL");
            farblePixels(pixels);
          }
          return result;
        }
      }).readPixels);
    }

    // ---------- AUDIO ----------
    // Variaciones minúsculas (inaudibles) en los datos de audio.
    const farbledBuffers = new WeakSet();
    const AudioBufferProto = win.AudioBuffer && win.AudioBuffer.prototype;
    patchMethod(AudioBufferProto, "getChannelData", (original) => ({
      getChannelData(...args) {
        const data = Reflect.apply(original, this, args);
        if (!farbledBuffers.has(data)) {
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
      getFloatFrequencyData(...args) {
        const result = Reflect.apply(original, this, args);
        const array = args[0];
        if (array) {
          report("Audio");
          for (let i = 0; i < array.length; i++) {
            array[i] += ((noise(i) % 100) - 50) * 1e-4;
          }
        }
        return result;
      }
    }).getFloatFrequencyData);

    // ---------- PROCESADOR Y MEMORIA ----------
    const NavProto = win.Navigator && win.Navigator.prototype;
    patchGetter(NavProto, "hardwareConcurrency", (original) => Object.getOwnPropertyDescriptor({
      get hardwareConcurrency() {
        const real = Reflect.apply(original, this, []);
        report("Procesador");
        const options = [2, 4, 6, 8].filter((v) => v <= real);
        return options.length ? options[SEED % options.length] : real;
      }
    }, "hardwareConcurrency").get);

    patchGetter(NavProto, "deviceMemory", (original) => Object.getOwnPropertyDescriptor({
      get deviceMemory() {
        const real = Reflect.apply(original, this, []);
        report("Memoria");
        const options = [2, 4, 8].filter((v) => v <= real);
        return options.length ? options[(SEED >>> 3) % options.length] : real;
      }
    }, "deviceMemory").get);

    // ---------- IDIOMA ----------
    // Solo tu idioma principal, no la lista completa (que es muy identificativa).
    patchGetter(NavProto, "languages", (original) => Object.getOwnPropertyDescriptor({
      get languages() {
        const real = Reflect.apply(original, this, []);
        report("Idioma");
        return Object.freeze(real && real.length ? [real[0]] : []);
      }
    }, "languages").get);

    // ---------- PANTALLA ----------
    // Ocultamos el tamaño de la barra de tareas y su posición.
    const ScreenProto = win.Screen && win.Screen.prototype;
    const screenWidth = ScreenProto && Object.getOwnPropertyDescriptor(ScreenProto, "width");
    const screenHeight = ScreenProto && Object.getOwnPropertyDescriptor(ScreenProto, "height");
    if (screenWidth && screenHeight) {
      patchGetter(ScreenProto, "availWidth", () => Object.getOwnPropertyDescriptor({
        get availWidth() { report("Pantalla"); return Reflect.apply(screenWidth.get, this, []); }
      }, "availWidth").get);
      patchGetter(ScreenProto, "availHeight", () => Object.getOwnPropertyDescriptor({
        get availHeight() { report("Pantalla"); return Reflect.apply(screenHeight.get, this, []); }
      }, "availHeight").get);
      patchGetter(ScreenProto, "availLeft", () => Object.getOwnPropertyDescriptor({
        get availLeft() { return 0; }
      }, "availLeft").get);
      patchGetter(ScreenProto, "availTop", () => Object.getOwnPropertyDescriptor({
        get availTop() { return 0; }
      }, "availTop").get);
    }

    // ---------- AGENTE DE USUARIO ----------
    // Solo datos básicos: nada de versión exacta del sistema ni modelo.
    const UAProto = win.NavigatorUAData && win.NavigatorUAData.prototype;
    patchMethod(UAProto, "getHighEntropyValues", (original) => ({
      getHighEntropyValues(hints) {
        report("Agente de usuario");
        return Reflect.apply(original, this, [[]]).then((base) => {
          const result = Object.assign({}, base);
          const list = Array.isArray(hints) ? hints : [];
          const versionOf = (brands) => (brands || []).map((b) => ({ brand: b.brand, version: b.version + ".0.0.0" }));
          if (list.includes("architecture")) result.architecture = "";
          if (list.includes("bitness")) result.bitness = "";
          if (list.includes("model")) result.model = "";
          if (list.includes("platformVersion")) result.platformVersion = "";
          if (list.includes("wow64")) result.wow64 = false;
          if (list.includes("fullVersionList")) result.fullVersionList = versionOf(base.brands);
          if (list.includes("uaFullVersion")) {
            const main = (base.brands || []).find((b) => !/not/i.test(b.brand));
            result.uaFullVersion = main ? main.version + ".0.0.0" : "";
          }
          return result;
        });
      }
    }).getHighEntropyValues);

    // ---------- MARCOS (iframes) ----------
    // Un truco habitual: crear un marco vacío y medir desde dentro.
    // Protegemos también esos marcos en cuanto alguien accede a ellos.
    const IFrameProto = win.HTMLIFrameElement && win.HTMLIFrameElement.prototype;
    patchGetter(IFrameProto, "contentWindow", (original) => Object.getOwnPropertyDescriptor({
      get contentWindow() {
        const child = Reflect.apply(original, this, []);
        try { install(child); } catch (error) { /* Marco de otro dominio: no accesible */ }
        return child;
      }
    }, "contentWindow").get);
    patchGetter(IFrameProto, "contentDocument", (original) => Object.getOwnPropertyDescriptor({
      get contentDocument() {
        const doc = Reflect.apply(original, this, []);
        try { if (doc) install(doc.defaultView); } catch (error) { /* No accesible */ }
        return doc;
      }
    }, "contentDocument").get);
  }

  install(window);
})();
