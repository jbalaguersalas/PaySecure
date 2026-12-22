// Runs the compiled fingerprint.js inside a fake page.
const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const code = fs.readFileSync(path.join(__dirname, "..", "build", "fingerprint.js"), "utf8");

// The page APIs the script touches. Each window gets its own prototypes.
const PAGE_APIS = `
  var window = this;
  window.CanvasRenderingContext2D = class {
    getImageData() { return { data: new Uint8ClampedArray(40000).fill(100) }; }
  }
  window.HTMLIFrameElement = class {
    get contentWindow() { return this.child; }
  }
  window.Navigator = class {
    get hardwareConcurrency() { return 16; }
  }
`;

// options: parent (a same-origin window), crossOriginTop, referrer
function openPage(url, options = {}) {
  const { hostname, pathname, search } = new URL(url);
  const context = vm.createContext({ URL, CustomEvent: class {} });
  vm.runInContext(PAGE_APIS, context);
  const win = vm.runInContext("window", context);
  win.location = { hostname, pathname, search };
  win.document = { referrer: options.referrer || "", dispatchEvent() {} };
  win.parent = options.parent || win;
  win.top = options.parent ? options.parent.top : win;
  if (options.crossOriginTop) {
    const blocked = { get location() { throw new Error("cross-origin"); }, get document() { throw new Error("cross-origin"); } };
    win.parent = blocked;
    win.top = blocked;
  }
  vm.runInContext(code, context);
  win.pixels = () => Array.from(vm.runInContext("new CanvasRenderingContext2D().getImageData().data", context));
  win.frame = (child) => {
    win.child = child;
    return vm.runInContext("const f = new HTMLIFrameElement(); f.child = window.child; f.contentWindow", context);
  };
  return win;
}

const isNoisy = (pixels) => pixels.some((value) => value !== 100);
const move = (win, pathname) => { win.location.pathname = pathname; };

test("3-D Secure and ACS pages get no noise", () => {
  for (const url of [
    "https://acs.mibanco.es/inicio", "https://3dsecure.banco.com/x", "https://banco.es/3ds/challenge",
    "https://banco.es/a/3ds2/x", "https://banco.es/acs/", "https://banco.es/challenge/1"
  ]) {
    assert.strictEqual(isNoisy(openPage(url).pixels()), false, url);
  }
});

test("names that only look like 3-D Secure keep the noise", () => {
  for (const url of ["https://acs.org/", "https://tienda.es/challenges/", "https://tienda.es/acsesorios", "https://tienda.es/x3ds/"]) {
    assert.strictEqual(isNoisy(openPage(url).pixels()), true, url);
  }
});

test("moving to checkout with pushState stops the noise, also in same-site frames", () => {
  const shop = openPage("https://tienda.es/productos");
  const inner = openPage("https://tienda.es/widget", { parent: shop });
  assert.strictEqual(isNoisy(shop.pixels()), true);
  assert.strictEqual(isNoisy(inner.pixels()), true);

  move(shop, "/checkout");
  assert.strictEqual(isNoisy(shop.pixels()), false);
  assert.strictEqual(isNoisy(inner.pixels()), false);
});

test("patching a frame twice does not undo the noise", () => {
  const shop = openPage("https://tienda.es/");
  const inner = openPage("https://tienda.es/widget", { parent: shop });
  const once = inner.pixels();
  shop.frame(inner);
  assert.strictEqual(isNoisy(once), true);
  assert.deepStrictEqual(inner.pixels(), once);
  assert.deepStrictEqual(shop.pixels(), once);
});

test("the noise depends on the site in the address bar", () => {
  const tracker = (referrer) => openPage("https://tracker.net/pixel", { crossOriginTop: true, referrer }).pixels();
  assert.notDeepStrictEqual(tracker("https://tienda.es/"), tracker("https://otra.es/"));
  assert.deepStrictEqual(tracker("https://www.tienda.es/"), openPage("https://tienda.es/").pixels());
});

test("about:blank frames inherit the site of their parent", () => {
  const shop = openPage("https://tienda.es/");
  const blank = openPage("about:blank", { parent: shop });
  assert.deepStrictEqual(blank.pixels(), shop.pixels());
});

test("two shops under com.es do not share the noise", () => {
  assert.notDeepStrictEqual(openPage("https://uno.com.es/").pixels(), openPage("https://dos.com.es/").pixels());
});
