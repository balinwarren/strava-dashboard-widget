# Strava Triathlon Dashboard Widget — Beginner Setup Guide

Bring your Strava race countdown, weekly training hours, streak, Swim/Bike/Run totals, monthly workout heatmap, and latest workout right to your iPhone Home Screen. You don't need any coding experience to set this up—just follow the steps below from start to finish.

---

## What You'll Need

* An **iPhone** with the free **Scriptable** app (available on the iOS App Store) - [Here](https://apps.apple.com/us/app/scriptable/id1405459188)
* An **iPhone** with **iOS 27** which brought the extra large widget to iPhone
* A **Strava** account
* About **10 minutes**

---

## Step 1 — Create Your Free Strava API App

To let your iPhone widget read your Strava workouts, you'll create a free personal connection inside your Strava account.

1. Open [https://www.strava.com/settings/api](https://www.google.com/search?q=https%3A%2F%2Fwww.strava.com%2Fsettings%2Fapi) in your browser and sign in to Strava if asked.
2. Fill out the short form (don't worry about the exact wording—this is just for your own personal use):
   * **Application Name:** Anything you like, such as `Strava Dashboard Widget`
   * **Category:** Choose `Visualizer` (or another option from the list)
   * **Club:** Leave blank
   * **Website:** Enter a placeholder like `https://example.com`
   * **Application Description:** Anything short, like `Personal home screen widget`
3. **Important — Authorization Callback Domain:** Set this to:

   ```text
   open.scriptable.app
   ```

   **Why this matters:** After you log into Strava, Strava needs to know where it's safe to send your login confirmation. Setting this to `open.scriptable.app` lets Strava hand the login right back to the Scriptable app on your iPhone. (Make sure there is no `https://`, no trailing `/`, and no extra spaces.)
4. Accept the terms and click **Create** (or **Save**).
5. On the next screen, find your **Client ID** and **Client Secret** (click **Show** next to Client Secret to reveal it). Keep this page open or jot both down—you'll need them in Step 2.

<img src="./images/step1.png" alt="Display of form to create personal strava api app" width="400">
<img src="./images/step1-2.png" alt="Display of personal app page in strava" width="400">

---

## Step 2 — Install Scriptable & Run the Setup Script (`strava-oauth.js`)

This one-time setup connects your Strava account to Scriptable on your iPhone.

1. Download **Scriptable** from the iOS App Store (it's free).
2. Open Scriptable and tap the **`+`** button in the top-right corner to create a new script.
3. Tap the script title at the top (or the settings icon) and name it `strava-oauth` (or any name you prefer).
4. Copy the entire contents of `strava-oauth.js` and paste it into the blank script editor.
5. Tap the **Play (`▶`)** button in the bottom-right corner to run it.
6. When prompted, enter your **Client ID** and **Client Secret** from Step 1.
7. Safari will open Strava's login page. Sign in if needed, then tap **Authorize**.
8. You'll be redirected back to Scriptable with a confirmation that your Strava login is saved.

### How Staying Logged In Works

For security, Strava access tokens automatically expire every **6 hours**. You **do not** need to log in again when that happens—the widget script automatically refreshes your access in the background using the login details saved securely in your iPhone's Keychain under `"strava"`.

<img src="./images/step2.png" alt="Scriptable app store page" width="250">
<img src="./images/step2-1.png" alt="Add script button screenshot" width="250">
<img src="./images/step2-2.png" alt="Script page screenshot" width="250">
<img src="./images/step2-3.png" alt="Strava api information form screenshot" width="250">

---

## Step 3 — Add the Dashboard Widget Script (`strava-triathlon-dashboard.js`)

The **Strava Triathlon Dashboard** widget is designed for the **Extra Large (4×6)** Home Screen widget slot and displays your race countdown, weekly hours and streak, Swim/Bike/Run cards, monthly workout heatmap, and latest workout.

1. In Scriptable, tap **`+`** in the top-right corner to create a new script.
2. Name it something easy to recognize, such as `Strava Dashboard`.
3. Copy and paste the full code from `strava-triathlon-dashboard.js` into the editor.
4. Tap **Play (`▶`)** once to test it. You should see a preview of your dashboard populated with your Strava data.

> **Good to know:** When you preview this script inside the Scriptable app on an iPhone, it displays at the **Large** size because of how Scriptable checks for iPad. Don't worry—the full **4×6 Extra Large** layout works directly when you place it on your iPhone Home Screen.

<img src="./images/step3.png" alt="Dashboard script page" width="250">
<img src="./images/step3-1.png" alt="Dashboard preview screenshot" width="250">

---

## Step 4 — Add the Extra Large Widget to Your iPhone Home Screen

1. Touch and hold (long-press) an empty spot on your iPhone Home Screen until the apps start to jiggle.
2. Tap **Edit** (or **`+`**) in the top-left corner, then tap **Add Widget**.
3. Search for **Scriptable** and tap it.
4. Swipe left or right until you reach the **Extra Large (4×6)** widget size, then tap **Add Widget**.
5. Tap the new blank widget on your Home Screen (or long-press it and choose **Edit Widget**).
6. Tap **Choose** next to **Script** and select `Strava Dashboard` (or whatever you named the script in Step 3).
7. Tap anywhere outside the widget menu (and tap **Done** in the top-right corner if apps are still jiggling) to save.

<img src="./images/step4.png" alt="Add widget option" width="250">
<img src="./images/step4-1.png" alt="Select Scriptable" width="250">
<img src="./images/step4-2.png" alt="Select Extra Large Option" width="250">
<img src="./images/step4-3.png" alt="Select Dashboard Script" width="250">

---

## Step 5 — Customizing Colors & Race Details (No Coding Needed)

You can personalize your dashboard's colors and race countdown by editing the settings at the very top of `strava-triathlon-dashboard.js` in Scriptable.

Look for lines near the top that look like this:

```javascript
const ACCENT_COLOR = "#FC4C02";
const HEATMAP_COLOR = "#FC4C02";
const SWIM_COLOR = "#00B4D8";
const BIKE_COLOR = "#FC4C02";
const RUN_COLOR = "#2ECC71";
const BACKGROUND_COLOR = "#111111";
const RACE_NAME = "IRONMAN 70.3";
const RACE_DATE = "2026-09-20";
```

**Golden rule:** Only change the text **inside the quotation marks `"..."`**. Leave the variable names, `=`, quotes, and semicolons exactly as they are.

| Setting | What It Controls | Example Value |
| :--- | :--- | :--- |
| `ACCENT_COLOR` | Main highlight color across the widget | `"#FC4C02"` |
| `HEATMAP_COLOR` | Color of active workout squares in the monthly grid | `"#FC4C02"` |
| `SWIM_COLOR` | Color for the Swim card | `"#00B4D8"` |
| `BIKE_COLOR` | Color for the Bike card | `"#FC4C02"` |
| `RUN_COLOR` | Color for the Run card | `"#2ECC71"` |
| `BACKGROUND_COLOR` | Widget background color | `"#111111"` |
| `RACE_NAME` | Race title shown on the countdown | `"IRONMAN 70.3"` |
| `RACE_DATE` | Target race date in `YYYY-MM-DD` format | `"2026-09-20"` |

**Tip for picking colors:** Search **Google Color Picker** in your browser, drag to pick any color you like, and copy the 6-character `#` hex code (for example, `#3B82F6`) into the quotes.

## Result

<img src="./images/result.jpg" alt="Dashboard widget result" width="250">

---

## Troubleshooting Quick Fixes

* **`redirect_uri invalid` error during login**

  * Go back to [https://www.strava.com/settings/api](https://www.google.com/search?q=https%3A%2F%2Fwww.strava.com%2Fsettings%2Fapi) and check **Authorization Callback Domain**.
  * Make sure it is set to `open.scriptable.app` with no `https://`, no slashes, and no extra spaces, then save and try `strava-oauth.js` again.

* **"Missing Strava token" message in the widget**

  * Your Strava login wasn't saved yet or was cleared from Keychain.
  * Open Scriptable, run your `strava-oauth` script again by tapping **Play (`▶`)**, and tap **Authorize** in Safari.

* **Widget hasn't updated right after a workout**

  * iOS controls how often Home Screen widgets refresh to save battery—typically every **15 to 60 minutes**.
  * To force a fresh update right away, open **Scriptable** and tap **Play (`▶`)** on your `Strava Dashboard` script.