import { describe, expect, it } from "vitest";

import { isIphoneSafari, shouldOfferInstall } from "./install-prompt";

const SAFARI =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const CHROME_IOS =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/130.0 Mobile/15E148 Safari/604.1";
const FIREFOX_IOS =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/130.0 Mobile/15E148 Safari/605.1.15";
const EDGE_IOS =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) EdgiOS/130.0 Mobile/15E148 Safari/605.1.15";
const ANDROID_CHROME =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36";
const MAC_SAFARI =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";

describe("isIphoneSafari", () => {
  it("accepts iPhone Safari", () => {
    expect(isIphoneSafari(SAFARI)).toBe(true);
  });

  it("rejects other iPhone browsers, Android and desktop Safari", () => {
    for (const ua of [CHROME_IOS, FIREFOX_IOS, EDGE_IOS, ANDROID_CHROME, MAC_SAFARI]) {
      expect(isIphoneSafari(ua)).toBe(false);
    }
  });
});

describe("shouldOfferInstall", () => {
  it("offers on iPhone Safari that is not installed and has not shown it", () => {
    expect(shouldOfferInstall({ userAgent: SAFARI, standalone: false, shown: false })).toBe(true);
  });

  it("does not offer when installed, when shown before, or on other browsers", () => {
    expect(shouldOfferInstall({ userAgent: SAFARI, standalone: true, shown: false })).toBe(false);
    expect(shouldOfferInstall({ userAgent: SAFARI, standalone: false, shown: true })).toBe(false);
    expect(shouldOfferInstall({ userAgent: CHROME_IOS, standalone: false, shown: false })).toBe(
      false,
    );
  });
});
