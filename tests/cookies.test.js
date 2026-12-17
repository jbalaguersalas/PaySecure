const { test } = require("node:test");
const assert = require("node:assert");
const { loadScript } = require("./load-script");

const { isTrackingCookie, isTrackingCookieName, cookieRemovalDetails } = loadScript("lists.js");

const trackerDomains = new Set(["doubleclick.net", "hotjar.com"]);
const cookieNamed = (name, domain = "tienda.es") => ({ name, domain });

test("tracking cookie names are detected", () => {
  const names = [
    "_ga", "_ga_ABC123XYZ", "_gid", "_gat", "_gat_UA-1234-1", "_gcl_au", "__utma", "__utmz",
    "_fbp", "_fbc", "_hjSessionUser_1234567", "_hjSession_1234567", "_hjid",
    "_hjAbsoluteSessionInProgress", "_clck", "_clsk", "_uetsid", "_ttp", "hubspotutk", "__hstc",
    "ajs_anonymous_id", "_ym_uid", "AMCV_ABC%40AdobeOrg", "cto_bundle"
  ];
  for (const name of names) {
    assert.strictEqual(isTrackingCookieName(name), true, name);
  }
});

test("shop session cookies with similar names are kept", () => {
  const names = [
    "session", "sessionid", "PHPSESSID", "cart", "cart_id", "csrftoken", "auth_token",
    "_gateway_session", "_gat_session", "_garden_id", "_gidx", "_hjson_prefs", "_hjcart",
    "__utmost_cart", "_fbpay", "_clicks", "_ttl", "_tt_session", "_pinterest_token",
    "_cs_session", "ajs_cart", "cto_checkout", "__hsa_cart", "_gcl_session", "_uet_cart",
    "wordpress_logged_in_abc", "woocommerce_cart_hash", "_shopify_s", "_stripe_mid"
  ];
  for (const name of names) {
    assert.strictEqual(isTrackingCookieName(name), false, name);
  }
});

test("cookies from tracker domains and their subdomains are tracking", () => {
  assert.strictEqual(isTrackingCookie(cookieNamed("id", ".doubleclick.net"), trackerDomains), true);
  assert.strictEqual(isTrackingCookie(cookieNamed("id", "stats.hotjar.com"), trackerDomains), true);
});

test("a normal shop cookie is not tracking", () => {
  assert.strictEqual(isTrackingCookie(cookieNamed("session"), trackerDomains), false);
  assert.strictEqual(isTrackingCookie(cookieNamed("id", "notdoubleclick.net"), trackerDomains), false);
});

test("cookieRemovalDetails builds the URL without the leading dot", () => {
  const details = cookieRemovalDetails({
    name: "_ga", domain: ".Tienda.es", path: "/es", secure: true, storeId: "0"
  });
  assert.deepStrictEqual({ ...details }, { url: "https://tienda.es/es", name: "_ga", storeId: "0" });
});

test("cookieRemovalDetails uses http when the cookie is not secure and / by default", () => {
  const details = cookieRemovalDetails({ name: "_gid", domain: "tienda.es", secure: false, storeId: "0" });
  assert.strictEqual(details.url, "http://tienda.es/");
});

test("cookieRemovalDetails keeps the partition key", () => {
  const partitionKey = { topLevelSite: "https://tienda.es" };
  const details = cookieRemovalDetails({
    name: "_fbp", domain: ".facebook.net", path: "/", secure: true, storeId: "0", partitionKey
  });
  assert.strictEqual(details.partitionKey.topLevelSite, partitionKey.topLevelSite);
});
