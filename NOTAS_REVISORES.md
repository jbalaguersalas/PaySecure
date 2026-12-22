# Notas para el revisor (addons.mozilla.org)

Copia el texto en inglés en el campo **"Notes to Reviewer"** al subir la
versión. Los revisores de Mozilla leen inglés y estas notas evitan
retrasos o rechazos por malentendidos.

---

PaySecure is an open-source (GPLv3) tracker blocker focused on online
shopping. It makes NO network requests and collects NO data.

**1. rules/easyprivacy.json, rules/easyprivacy_index.json, rules/easyprivacy_domains.json**
These are generated files: the public EasyPrivacy list
(https://github.com/easylist/easylist, GPLv3 / CC BY-SA 3.0) converted
to declarativeNetRequest format by tools/build_lists.js (included in the
source repository). Rules affecting payment gateways, anti-fraud and
login providers are removed so payments keep working.

**2. fingerprint.js, compiled from src/fingerprint.ts (registered in the MAIN world, opt-in, off by default)**
Anti-fingerprinting protection similar to Brave's "farbling": adds tiny,
per-site deterministic noise to Canvas, WebGL, AudioBuffer readbacks and
reduces navigator.hardwareConcurrency/deviceMemory/languages entropy.
Function.prototype.toString is proxied only so these wrapped functions
keep reporting "[native code]"; otherwise anti-bot systems on shopping
sites would block the user. It is never injected on payment, anti-fraud
or login domains, and it stays inactive on checkout pages and on
recognizable 3-D Secure pages (acs., 3ds. hosts, /3ds/ or /acs/ paths),
checked on every read. It sends nothing anywhere:
fingerprint-bridge.js only forwards the *type* of attempt (e.g. "Canvas")
to the extension popup.

**3. Optional <all_urls> permission**
Only requested when the user enables fingerprint protection or automatic
tracking-cookie cleanup, with an explanation shown first. It is released
automatically when both features are disabled.

**4. Unsupported API warnings**
declarativeNetRequest.getMatchedRules and setExtensionActionOptions are
feature-detected before use (they exist in Chrome; on Firefox the popup
shows a note instead of the blocked-requests counter).

To build the package: `node tools/build_packages.js`
