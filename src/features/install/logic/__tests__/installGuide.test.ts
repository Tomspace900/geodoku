import { describe, expect, it } from "vitest";
import {
  displayModeOf,
  type InstallEnv,
  installGuide,
  isMobileDevice,
} from "../installGuide";

const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1";
const IPAD_AS_MAC =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15";
const ANDROID_CHROME =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const INSTAGRAM_IOS = `${IPHONE} Instagram 350.0.0.0`;
const WINDOWS_CHROME =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function env(overrides: Partial<InstallEnv>): InstallEnv {
  return {
    userAgent: IPHONE,
    maxTouchPoints: 5,
    displayMode: "browser",
    nativePromptReady: false,
    ...overrides,
  };
}

describe("isMobileDevice", () => {
  it("compte un iPad qui se présente en Mac", () => {
    expect(isMobileDevice({ userAgent: IPAD_AS_MAC, maxTouchPoints: 5 })).toBe(
      true,
    );
  });

  it("écarte un PC à écran tactile", () => {
    expect(
      isMobileDevice({ userAgent: WINDOWS_CHROME, maxTouchPoints: 10 }),
    ).toBe(false);
  });
});

describe("installGuide", () => {
  it("iPhone dans le navigateur : marche à suivre iOS", () => {
    expect(installGuide(env({}))).toBe("ios");
  });

  it("iPad qui se présente en Mac : marche à suivre iOS", () => {
    expect(installGuide(env({ userAgent: IPAD_AS_MAC }))).toBe("ios");
  });

  it("Mac sans écran tactile : rien", () => {
    expect(
      installGuide(env({ userAgent: IPAD_AS_MAC, maxTouchPoints: 0 })),
    ).toBeNull();
  });

  it("déjà installée : rien", () => {
    expect(installGuide(env({ displayMode: "standalone" }))).toBeNull();
  });

  it("Android sans invite : le menu du navigateur", () => {
    expect(installGuide(env({ userAgent: ANDROID_CHROME }))).toBe("android");
  });

  it("Android avec invite : l'invite native", () => {
    expect(
      installGuide(env({ userAgent: ANDROID_CHROME, nativePromptReady: true })),
    ).toBe("native");
  });

  it("navigateur intégré d'Instagram : ouvrir dans le navigateur", () => {
    expect(installGuide(env({ userAgent: INSTAGRAM_IOS }))).toBe("in_app");
  });

  it("ordinateur : rien", () => {
    expect(
      installGuide(env({ userAgent: WINDOWS_CHROME, maxTouchPoints: 0 })),
    ).toBeNull();
  });
});

describe("displayModeOf", () => {
  it("app lancée depuis l'écran d'accueil d'un vieil iOS", () => {
    expect(displayModeOf({ standaloneMedia: false, iosStandalone: true })).toBe(
      "standalone",
    );
  });

  it("onglet de navigateur", () => {
    expect(
      displayModeOf({ standaloneMedia: false, iosStandalone: false }),
    ).toBe("browser");
  });
});
