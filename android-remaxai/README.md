# REMAXai Native Android App (Kotlin + Jetpack Compose)

A **100% native Android application** built with **Kotlin + Jetpack Compose** — **zero WebView, zero HTML wrapper**. It streams real Gemini responses from your secure server-side backend (`https://remaxai-229015345096.asia-southeast1.run.app/api/chat`). No Gemini API key is ever bundled inside the APK.

## Key Features
- **Application ID**: `com.mx7.remaxai` (`versionName = 2.0.0`, `versionCode = 2`, `minSdk = 24`, `targetSdk = 35`)
- **Theme**: Dark obsidian/charcoal (`#0A0C0B` / `#121614`) with neon green accents (`#22E56B`), custom adaptive vector launcher icon, and custom Compose logo mark
- **Real Streaming AI Chat**: OkHttp SSE client streaming `delta`, `done`, and `error` events from `/api/chat` with multi-turn context, animated typing indicator, Stop button, Copy response, and Regenerate response
- **Native Markdown Renderer**: Headings, bold/italic, inline code, horizontally scrollable code blocks with Copy button, bullet/numbered lists, blockquotes, and safe clickable `http://` / `https://` links
- **Web Research**: Per-chat Web Search toggle, clickable source cards (title, snippet, domain), honest status reporting when search grounding returns no sources or times out, and one-click **Retry without Web Search**
- **Persistent Local History**: Atomic JSON persistence (`filesDir/remaxai_state_v2.json`) supporting New Chat, Search, Rename dialog, Delete, JSON copy export, and Clear All
- **Explore Prompts**: Curated Research, Coding, Analysis, and Writing starters with category filter tabs
- **Settings & User Profile**: Local display name/email profile, model selector (`Gemini 3.5 Flash Lite` / `Gemini Helium`), response style selector, and default Web Search switch
- **TURBO PRO Preview**: UI-only subscription screen showing **৳200/month** planned pricing, Free vs TURBO PRO comparison, no active payments, and a local waitlist preview form
- **Loading, Error & Offline States**: Live connectivity check, offline banner with Retry, and clear API/rate-limit error cards

## Automated Cloud APK Builds (GitHub Actions — Free)

This repository includes `.github/workflows/build-apk.yml` so GitHub builds a real downloadable APK automatically on Ubuntu — no Android Studio required.

### Step 1: Connect to a private GitHub repository
1. **Recommended (AI Studio):** Click the **GitHub** button in AI Studio chat, authorize your GitHub account securely via OAuth, create a **Private** repository named `REMAXai`, and push the workspace (including both `.github/` and `android-remaxai/`). GitHub Free includes 2,000 free Actions minutes/month for private repositories (each debug APK build takes roughly 3–6 minutes).
2. **Alternative (Manual Git CLI):** Create a new private repository on [GitHub](https://github.com/new), then from the project root folder run:
   ```bash
   git init
   git add .
   git commit -m "Add REMAXai native Android app and APK build workflow"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/REMAXai.git
   git push -u origin main
   ```
   *(Double-check that `keystore.properties`, `*.jks`, and `.env` are **not** committed — `.gitignore` excludes them automatically.)*

### Step 2: Download your APK from GitHub Actions
1. Open your repository on GitHub and click the **Actions** tab.
2. Select **Build REMAXai Android APK** (it runs automatically on push to `main`/`master`, or click **Run workflow** to trigger it manually).
3. Wait for the workflow to finish with a green checkmark.
4. Scroll to the bottom **Artifacts** section and click **REMAXai-debug-apk** to download the `.zip` containing `app-debug.apk`.
5. Extract the `.zip`, copy `app-debug.apk` to your Android phone, tap it in **Files**, allow **Install unknown apps** if prompted, and tap **Install**.

### Step 3: Optional — Build a Signed Release APK on GitHub
By default, the workflow builds the **Debug APK** without needing any secrets. To also generate a signed **Release APK** (`REMAXai-release-apk` artifact):

1. Generate your own private release keystore on a computer with JDK installed:
   ```bash
   keytool -genkeypair -v -keystore remaxai-release.jks -alias remaxai \
     -keyalg RSA -keysize 2048 -validity 10000
   ```
2. Base64-encode the `.jks` file (do **not** commit the `.jks` file itself):
   - **Linux/macOS**: `base64 -w 0 remaxai-release.jks` (macOS: `base64 -i remaxai-release.jks | tr -d '\n'`)
   - **Windows PowerShell**: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("remaxai-release.jks"))`
3. In your GitHub repo, go to **Settings → Secrets and variables → Actions → New repository secret**, and add these 4 secrets:

   | Secret name | Value |
   | --- | --- |
   | `REMAXAI_KEYSTORE_BASE64` | Base64 text output from step 2 |
   | `REMAXAI_STORE_PASSWORD` | Your keystore password |
   | `REMAXAI_KEY_ALIAS` | Your key alias (e.g. `remaxai`) |
   | `REMAXAI_KEY_PASSWORD` | Your key password |

4. Re-run **Build REMAXai Android APK** in the **Actions** tab. Both **REMAXai-debug-apk** and **REMAXai-release-apk** artifacts will appear for download. The workflow decodes the keystore only in a temporary runner folder and deletes it automatically when the job finishes.

## Build & Sign Locally in Android Studio
1. Open **Android Studio** (Ladybug or newer) → **Open** → select `android-remaxai`.
2. Let **Gradle Sync** finish (and generate the local `gradlew` wrapper if desired via `gradle wrapper`).
3. Debug APK: **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
4. Signed Release APK: **Build → Generate Signed App Bundle / APK…** (or copy `keystore.properties.example` to `keystore.properties` and run `./gradlew assembleRelease`).
5. Install via USB:
   ```bash
   adb install -r app/build/outputs/apk/release/app-release.apk
   ```

## Missing / Generated-at-Build Files Note
- `gradlew`, `gradlew.bat`, and `gradle/wrapper/gradle-wrapper.jar` cannot be generated in this Node.js container (no Java/Gradle binary). `gradle/wrapper/gradle-wrapper.properties` is included, and `.github/workflows/build-apk.yml` automatically bootstraps Gradle wrapper v8.10.2 during CI before running `./gradlew assembleDebug`.
- Legacy raster launcher icons (`mipmap-mdpi`…`xxxhdpi`) are not present; Android 8.0+ (API 26+) uses the included crisp adaptive vector icons (`mipmap-anydpi-v26/`).

## Backend Endpoint Check
To point the Android app at a different server URL during development, update `API_BASE_URL` in `app/build.gradle.kts`.

---
Made By Mx7 Devlopments inc.
