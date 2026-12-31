import { expoApplication, reactNativeDeviceInfo } from "./optionalModules";

/**
 * decodeURIComponent throws on a stray `%`, and other ad links can put one in the
 * referrer. Decode what is valid and leave the rest, so the install is still sent.
 */
const decodeReferrer = (referrer: string): string =>
  referrer.replace(/(?:%[0-9a-f]{2})+/gi, (encoded) => {
    try {
      return decodeURIComponent(encoded);
    } catch {
      return encoded;
    }
  });

/**
 * The click id carried through the Play Store install referrer (`click_id=…`),
 * or null — always null on iOS, where the App Store passes nothing through.
 */
export const getInstallReferrerClickId = async (): Promise<string | null> => {
  let referrer: string | null = null;
  try {
    referrer =
      (await (expoApplication?.getInstallReferrerAsync() ??
        reactNativeDeviceInfo?.getInstallReferrer?.())) ?? null;
  } catch {
    referrer = null;
  }

  const match = decodeReferrer(referrer ?? "").match(/(?:^|&)click_id=([^&]+)/);
  return match?.[1] || null;
};
