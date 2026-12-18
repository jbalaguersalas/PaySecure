// Shapes shared by the scripts. Types only: nothing is emitted.

interface State {
  enabled: boolean;
  forceHttps: boolean;
  autoClean: boolean;
  fingerprint: boolean;
  paymentAlert: boolean;
  pausedSites: string[];
}

type SettingKey = "enabled" | "forceHttps" | "autoClean" | "fingerprint" | "paymentAlert";

// The features that need the optional "all sites" permission.
type Feature = "autoClean" | "fingerprint";

interface UrlFilter {
  filter: string;
  label: string;
}

interface Category {
  id: number;
  name: string;
  short: string;
  description: string;
  domains: string[];
  urlFilters?: UrlFilter[];
}

// One entry of RULE_INDEX: a blocked domain or a blocked URL path.
interface TrackerRule {
  categoryId: number;
  label: string;
  domain?: string;
  filter?: string;
}

// What background.js answers to the popup and the welcome page.
interface StatusReply {
  ok: true;
  state: State;
  siteAccess: boolean;
  cookiesRemoved: number;
  safeTab?: boolean;
  fingerprintKinds?: string[];
}

interface ErrorReply {
  ok: false;
  error: string;
}

// openSafeWindow only answers { ok: true }.
type Reply = StatusReply | ErrorReply | { ok: true };

// A tracker in the popup list, with how many times it was blocked.
interface DetailItem {
  ruleId: string;
  label: string;
  categoryId: number;
  count: number;
}

// The few cookie fields we read (chrome.cookies.Cookie has more).
type CookieInfo = Pick<chrome.cookies.Cookie, "name" | "domain"> &
  Partial<Pick<chrome.cookies.Cookie, "path" | "secure" | "storeId" | "partitionKey">>;

// @types/chrome types these as enums; the rules take the plain strings.
type RequestType = `${chrome.declarativeNetRequest.ResourceType}`;

type MessageSender = chrome.runtime.MessageSender;
