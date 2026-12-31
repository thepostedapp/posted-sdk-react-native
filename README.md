# posted-sdk React Native

`@posted-sdk/react-native` reports app installs to Posted. Posted attributes each install to your ad campaign and reports the conversion to the ad network.

The SDK has two functions. Call them on every app launch; each one sends its report once per install.

- `reportInstall()` reports the install.
- `setPurchasesUserId()` is optional. It links the install to a RevenueCat or Superwall user, so purchases can be credited to your campaigns. The purchases themselves come from a webhook (see [Purchases](#purchases)).

The SDK does not report signups or other in-app events.

- [Requirements](#requirements)
- [Get your app ID and API key](#get-your-app-id-and-api-key)
- [1. Install](#1-install)
- [2. Report the install](#2-report-the-install)
- [3. Verify the integration](#3-verify-the-integration)
- [Purchases](#purchases)
- [Configuration](#configuration)
- [Privacy](#privacy)
- [Troubleshooting](#troubleshooting)
- [Support](#support)

## Requirements

- React Native `>=0.72`
- Expo and bare React Native projects are both supported. Bare projects don't need Expo Modules.

## Get your app ID and API key

Both come from your campaign in the [Posted dashboard](https://app.postedapp.com).

1. Open the campaign that promotes your app and click **Set up conversion tracking**. The campaign has to be active or paused, and link to the App Store or Google Play.
2. Click **Start tracking**, then **Copy instructions**. The copied text contains your **app ID** (`app_…`) and an **API key**. If your iOS and Android apps have different app IDs, the instructions list both; use the right one in each build.

Pass these as `appID` and `apiKey` to `reportInstall()`. One API key works for all apps in your account.

To see your keys again, or to create or delete one, open [Settings](https://app.postedapp.com/dashboard/settings) and choose **Conversion tracking API keys**. Only the brand admin can create and delete keys. Deleting a key stops every app that uses it, so release your app with a new key before you delete the old one.

## 1. Install

```sh
npm install @posted-sdk/react-native@^1.1.1
```

### Expo

```sh
npx expo install @react-native-async-storage/async-storage expo-device expo-application expo-constants expo-localization
```

Then rebuild the native app (`npx expo run:ios` / `npx expo run:android`, or a new EAS build).

### Bare React Native

```sh
npm install @react-native-async-storage/async-storage react-native-device-info
cd ios && pod install
```

Then rebuild the native app.

## 2. Report the install

Call `reportInstall()` once per launch, as early as possible: in your entry file, or in your root component.

```ts
// index.js (or app/_layout.tsx with Expo Router)
import { reportInstall } from "@posted-sdk/react-native";

reportInstall({
  apiKey: "<YOUR_API_KEY>",
  appID: "<YOUR_APP_ID>",
});
```

You don't need to `await` it. It never throws, and it doesn't block app startup.

## 3. Verify the integration

1. Use a **real device** and a build installed from the App Store, TestFlight or Google Play (internal testing is fine). Simulators, emulators and Expo Go are not a reliable test.
2. Run the app with a **fresh install**. Uninstalling clears the SDK's storage, so a reinstall reports again.
3. Watch the logs. Nothing is logged on success. On failure, you'll see a line starting with `🔗[Posted:INSTALL_ERROR]` (see [Troubleshooting](#troubleshooting)).

A report without an error means Posted received the install. It doesn't mean the install was matched to an ad.

**Before release:** a TestFlight or development build proves that your app ID and API key work, but it doesn't switch the campaign to counting installs. That happens after the first install from the App Store or Google Play. Google Play test tracks count too: an internal testing install can switch the campaign before your public release.

**To test attribution**, once the campaign counts installs: open the campaign's own link on the test device, install the app from there, and open it within a few minutes on the same network. Installs from people who didn't use a campaign link are reported but not attributed.

## Purchases

If your app sells through RevenueCat or Superwall, Posted can credit purchases to your campaigns. This needs `@posted-sdk/react-native` 1.1.1 or newer, and two steps. Without both, no purchases are counted.

### 1. Pass the user ID

Pass the RevenueCat or Superwall user ID to Posted after the purchases SDK is configured.

```ts
import Purchases from "react-native-purchases";

import { setPurchasesUserId } from "@posted-sdk/react-native";

Purchases.configure({ apiKey: "<REVENUECAT_API_KEY>" });

setPurchasesUserId(config, await Purchases.getAppUserID());
```

With Superwall, pass its user ID instead:

```ts
import Superwall from "expo-superwall/compat";

setPurchasesUserId(config, await Superwall.shared.getUserId());
```

The older `react-native-superwall` can't return the ID, so pass the one you give to `identify()`.

Call it on every launch, with the same config as `reportInstall()`. The ID is sent once per install, and it never throws.

### 2. Add the webhook

Add a Posted webhook in the RevenueCat or Superwall dashboard. Keep any webhook you already have. The exact URL and header are in the setup instructions you copy from a campaign that counts **Purchases**. If the dashboard doesn't offer Purchases, ask your Posted contact to turn it on.

Posted counts a person's first purchase, or their free trial if the campaign counts trials. Sandbox purchases, and purchases from installs that weren't matched to a campaign click, are not counted.

## Configuration

```ts
reportInstall(config: Config): Promise<void>
```

| Field     | Type            | Required | Description                                                                            |
| --------- | --------------- | -------- | -------------------------------------------------------------------------------------- |
| `apiKey`  | `string`        | Yes      | API key from your campaign's setup instructions.                                       |
| `appID`   | `string`        | Yes      | App ID from your campaign's setup instructions.                                        |
| `storage` | `PostedStorage` | No       | Persistent key-value storage. Defaults to `@react-native-async-storage/async-storage`. |

### Custom storage

Pass any storage that persists across launches. Both methods may be sync or async.

```ts
interface PostedStorage {
  getItem(key: string): Promise<string | null> | string | null;
  setItem(key: string, value: string): Promise<void> | void;
}
```

For example, with [`react-native-mmkv`](https://github.com/mrousavy/react-native-mmkv):

```ts
import { MMKV } from "react-native-mmkv";

import { reportInstall } from "@posted-sdk/react-native";

const mmkv = new MMKV();

reportInstall({
  apiKey,
  appID,
  storage: {
    getItem: (key) => mmkv.getString(key) ?? null,
    setItem: (key, value) => mmkv.set(key, value),
  },
});
```

The SDK stores three keys, all prefixed with `Posted_`: the "install reported" flag, the "Purchases user reported" flag and a device ID. If storage is cleared, the install is reported again.

## Privacy

The SDK does not use the IDFA or the Android advertising ID, does not read the clipboard, and requires no App Tracking Transparency prompt.

## Troubleshooting

All SDK log lines start with `🔗[Posted`.

| Log message                                                       | Cause                                                             | Fix                                                                    |
| ----------------------------------------------------------------- | ----------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `Failed to report install: 401`                                   | Wrong API key, or the app ID doesn't match the key                | Compare both with your campaign's setup instructions.                  |
| `Failed to report install: <other status>`                        | Backend rejected or failed the request                            | Retried on the next launch. If it persists, [open an issue](#support). |
| `Error reporting install: ... No device info library found`       | Neither `expo-device` nor `react-native-device-info` is installed | Install one of them and rebuild.                                       |
| `Error reporting install: ... No storage implementation provided` | AsyncStorage isn't installed and no `storage` was passed          | Install `@react-native-async-storage/async-storage` or pass `storage`. |
| `Error reporting install: TypeError: Network request failed`      | Device is offline                                                 | Nothing to do. It's retried on the next launch.                        |
| `Failed to report purchases user: 404`                            | Posted has no record of this install                              | Test with a fresh install.                                             |
| `Failed to report purchases user: <other status>`                 | Backend rejected or failed the request                            | Check the API key and app ID. Retried on the next launch.              |
| Nothing logged                                                    | Success, or the install was already reported                      | Delete the app and reinstall to report again.                          |

## Support

- Found a bug or have a question? [Open an issue](https://github.com/thepostedapp/posted-sdk-react-native/issues).
