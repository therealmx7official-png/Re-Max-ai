# REMAXai

**REMAXai** is a dark charcoal and neon green AI chat platform powered by Gemini through a secure server-side backend — built with **zero exposed API keys** and including both a full-stack web app and a **100% native Kotlin + Jetpack Compose Android app** (zero WebView).

Made By Mx7 Devlopments inc.

---

## Automated Android APK Build (GitHub Actions)

The workflow lives at **`.github/workflows/build-apk.yml`** and is named **`Build REMAXai Android APK`**.

- **Triggers automatically** on every push to `main` (or `master`) and on pull requests
- **Triggers manually** via **`workflow_dispatch`** (**Run workflow** button)
- **Runs on** `ubuntu-latest` with **JDK 17 (Temurin)**, **Android SDK 35**, **Build Tools 35.0.0**, and **Gradle 8.10.2** caching
- **Outputs:**
  - **`REMAXai-debug-apk`** (always built on success — zero signing secrets needed)
  - **`REMAXai-release-apk`** (built automatically when all four `REMAXAI_*` signing secrets are configured)
  - **`REMAXai-build-error-log`** (contains sanitized **`build-error.log`** with Java/Gradle/Kotlin/Android SDK versions and full Gradle output — uploaded **even when the build fails**, plus a readable error summary right on the Actions run page)

### Where to find & download the APK
1. Open your **private `REMAXai` repository** on GitHub.
2. Click the **Actions** tab.
3. In the left sidebar, select **`Build REMAXai Android APK`**.
4. Open the latest run (or click **Run workflow → Run workflow** to start one manually).
5. When it finishes with a green checkmark, scroll to **Artifacts** and download **`REMAXai-debug-apk`** (contains `app-debug.apk`).
6. Extract the `.zip` on your Android phone, allow **Install unknown apps** if prompted, and install `app-debug.apk`.

### If the workflow is missing or cannot run (Permissions Checklist)
GitHub sometimes hides or blocks workflow files in private repos if one of these settings is off:
1. **Check that the file exists on GitHub:** On your repository's **Code** tab, open `.github/workflows/build-apk.yml`.
   - If the `.github/` folder is missing on GitHub, click **Add file → Create new file**, name it `.github/workflows/build-apk.yml`, paste the contents from this project's `.github/workflows/build-apk.yml`, and commit to `main`. *(Some OAuth integrations omit `.github/workflows/` when they lack GitHub's `workflow` permission.)*
2. **Check GitHub Actions is enabled:** Go to **Settings → Actions → General**:
   - Under **Actions permissions**, select **Allow all actions and reusable workflows**.
   - Under **Workflow permissions**, **Read repository contents** is sufficient for this workflow (it only builds and uploads an artifact).
3. **Keep the repo private:** GitHub Free includes 2,000 free Actions minutes/month for private repositories (each APK build takes roughly 3–6 minutes).

### Optional: Signed Release APK Secrets
Never commit keystores, passwords, or API keys. To also produce **`REMAXai-release-apk`**, add these four secrets under **Settings → Secrets and variables → Actions → New repository secret**:

| Secret name | Value |
| --- | --- |
| `REMAXAI_KEYSTORE_BASE64` | Base64-encoded `.jks` release keystore |
| `REMAXAI_STORE_PASSWORD` | Keystore password |
| `REMAXAI_KEY_ALIAS` | Key alias |
| `REMAXAI_KEY_PASSWORD` | Key password |

The workflow decodes the keystore only inside a temporary runner folder and deletes it automatically when the job finishes (`if: always()`).

---

## Project Layout
- **`android-remaxai/`** — Complete native Kotlin + Jetpack Compose Android app (`com.mx7.remaxai`, zero WebView, streams Gemini via `https://remaxai-229015345096.asia-southeast1.run.app/api/chat`). See [`android-remaxai/README.md`](android-remaxai/README.md) for Android Studio build & signing instructions.
- **`.github/workflows/build-apk.yml`** — GitHub Actions workflow (`Build REMAXai Android APK`).
- **`src/`, `server.ts`, `server/`** — Full-stack REMAXai web app and secure server-side Gemini proxy.

### Note on Gradle Wrapper
This Node.js workspace does not include Java/Gradle binaries, so `gradlew`, `gradlew.bat`, and `gradle/wrapper/gradle-wrapper.jar` are not pre-generated here. `gradle/wrapper/gradle-wrapper.properties` (Gradle `8.10.2`) is included, and the workflow automatically generates the wrapper inside CI before running `./gradlew assembleDebug --no-daemon --stacktrace`.
