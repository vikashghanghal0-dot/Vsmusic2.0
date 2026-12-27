# Vs Music — Google Play Store & APKPure Release Kit

## 1. Official Upload Links
- **Google Play Console**: https://play.google.com/console (requires $25 one-time developer registration)
- **APKPure Developer Console**: https://developer.apkpure.com/ (free developer upload)
- **GitHub Actions (Download APK & AAB builds)**: https://github.com/vikashghanghal0-dot/Vsmusic2.0/actions

## 2. Mandatory Policy URLs (Publish the app in AI Studio first so these URLs go live)
- **Privacy Policy**: `https://ais-pre-mugxednh3caq3zw3vtxcxf-67200991224.asia-southeast1.run.app/privacy-policy.html`
- **Terms of Service**: `https://ais-pre-mugxednh3caq3zw3vtxcxf-67200991224.asia-southeast1.run.app/terms.html`
- **Account / Data Deletion**: `https://ais-pre-mugxednh3caq3zw3vtxcxf-67200991224.asia-southeast1.run.app/delete-account.html`

## 3. Store Listing Copy (Ready to Paste)
- **App Name**: `Vs Music`
- **Package Name**: `com.vikash.vsmusic`
- **Category**: Music & Audio
- **Version**: `2.5.0` (versionCode `250`)
- **Short Description (76 chars)**: `Stream Hindi, Punjabi, Haryanvi & English music with lyrics, EQ & VIP Studio`
- **Contact Email**: `vikashghanghal0@gmail.com`

### Full Description
Vs Music is a sleek, modern music player built for effortless streaming across Hindi, Punjabi, Haryanvi, Bhojpuri, English, and Bhajan catalogs.

Key Features:
- Background playback with lock-screen & notification media controls
- Synced lyrics & Karaoke spotlight view
- Studio Equalizer (5/10/20-band), Bass Boost, 4D/8D Spatial Audio & Slowed + Reverb
- Local offline music library support
- VIP Black & Gold Studio with AI Mood picks, AI Playlist Generator, Listening Rooms & personalized themes
- Multi-device cloud playlist sync (optional Google Sign-In)
- Custom sleep timer, A-B loop, Car Mode & ambient soundscapes

## 4. Generating Your Permanent Signing Keystore (Required for Play Store!)
Run this once on your computer (keep the `.jks` file and passwords SAFE forever!):

```bash
keytool -genkey -v -keystore vs-music-release.jks \
  -keyalg RSA -keysize 2048 -validity 10000 \
  -alias vsmusic
```

Encode it to Base64 and save these **4 GitHub Repository Secrets** (`Settings -> Secrets and variables -> Actions -> New repository secret`):
1. `KEYSTORE_BASE64` — Base64 output of `vs-music-release.jks`
2. `KEYSTORE_PASSWORD` — Your keystore password
3. `KEY_ALIAS` — `vsmusic`
4. `KEY_PASSWORD` — Your key password

Once those 4 secrets are set, every GitHub Actions build automatically produces:
- **`Vs-Music-PlayStore-AAB`** (`.aab` — upload to **Google Play Console**)
- **`Vs-Music-APKPure-APK`** (signed `.apk` — upload to **APKPure**)

## 5. Required Store Graphic Assets
- **App Icon**: `public/pwa-512x512.png` (512 × 512 PNG)
- **Feature Graphic** (Play Store): 1024 × 500 PNG banner
- **Phone Screenshots**: 4 to 8 vertical screenshots (9:16) of Home, Player, Lyrics, Sound Deck & VIP Studio

## 6. Play Console Data Safety Answers
- **Collects personal info?** Yes (Name, Email — optional, only when signing in with Google)
- **Encrypted in transit?** Yes (HTTPS)
- **Users can request deletion?** Yes (provide `delete-account.html` URL above)
- **Microphone?** Optional (used only when tapping Voice/Hum Search)
- **Content Rating**: Teen / Everyone (streaming music player)
