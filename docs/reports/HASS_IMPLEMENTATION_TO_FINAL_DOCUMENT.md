# HASS (Help And Safety System)
## Project Implementation Se Final Tak: Tools, Architecture & Steps Guide
**Document Attribution:** Created by AM (*Adarsh Mhaske & Devendra Botkewar*)  
**Version:** v1.0.0 Production Release • October 2026  
**Generated PDF File:** [`HASS_IMPLEMENTATION_TO_FINAL_DOCUMENT.pdf`](file:///d:/hass-app/HASS_IMPLEMENTATION_TO_FINAL_DOCUMENT.pdf)  
**Direct Download APK:** [wMsGkiaa7SIrTcrwu4pFHGE5JGX5jV4TDm8j-DbHDQY.apk](https://expo.dev/artifacts/eas/wMsGkiaa7SIrTcrwu4pFHGE5JGX5jV4TDm8j-DbHDQY.apk)

---

## 🛠️ 1. Technology Stack: Kya-Kya Tools & Software Use Hue

| Domain / Category | Technology / Tool | Exact Version | Purpose / Project Me Role |
| :--- | :--- | :--- | :--- |
| **Mobile Framework** | React Native & Expo SDK | RN 0.74.5 / SDK 51 | Core cross-platform native engine with direct Android OS hardware bridge. |
| **Programming Language** | TypeScript | v5.3.3 | Strict end-to-end type safety, eliminating runtime null and undefined errors. |
| **Backend & Database** | Supabase PostgreSQL | v2.45.0 (Deno) | Cloud database, auth management, Row Level Security (RLS) & real-time sync. |
| **Geolocation & Maps** | Expo Location & Leaflet/OSM | v17.0.1 / Overpass | High-accuracy satellite GPS tracking, 5km emergency places & satellite map view. |
| **Hardware Integrations** | Expo Haptics, AV, Battery | v13.0, v14.0, v8.0 | Emergency siren audio playback, physical haptic buzz, battery telemetry reading. |
| **Authentication & Browser**| expo-web-browser & Linking | v13.0.3 / v6.3.1 | In-app Chrome Custom Tabs for Google OAuth (crash-proof) and deep link routing. |
| **Telephony & SMS** | httpSMS + Fast2SMS + Twilio | REST API / DLT-free | SIM-based Android gateway for free direct SMS, Indian OTP routing & WhatsApp alerts. |
| **Artificial Intelligence** | Google Gemini 1.5 Flash | v1beta REST API | Live emergency survival AI advisor delivering immediate tactical threat assessment. |
| **Cloud Build & Signing** | EAS Build (Expo CLI) | v25.3.0 / Java 17 | Remote cloud compiler generating production-signed standalone Android APK files. |

---

## 🗄️ 2. Backend & Relational Database Architecture (Supabase)

Supabase PostgreSQL cloud database par 5 core relational tables design kiye gaye:

1. **`users` Table:** Stores user safety profile, Google OAuth metadata (`full_name`, `name`, `avatar_url`), blood group, address, and ICE parent contact.
2. **`contacts` Table:** Maintains the 3-tier Trusted Circle escalation list with phone numbers and verification status (`is_verified`).
3. **`sos_events` Table:** Logs every life-safety trigger with timestamped event audit trail and resolution status.
4. **`location_updates` Table:** High-frequency breadcrumb trail providing live coordinates (`lat`, `lon`), battery level, and Google Maps rescue links.
5. **`safety_incidents` Table:** Powers the orbital satellite hazard map with live accident, fire, flood, and road blockage markers with perimeter radii.

---

## 🚀 3. Step-by-Step Implementation Lifecycle: Shuru Se Final Tak

### Step 1: Project Setup & Native Configuration
* **Expo & TypeScript Initialization:** Initialized clean project with Expo SDK 51 and TypeScript strict configuration.
* **Android Manifest Permissions (`app.json`):** Configured Android permissions for `ACCESS_FINE_LOCATION`, `ACCESS_BACKGROUND_LOCATION`, `CALL_PHONE`, `READ_CONTACTS`, `POST_NOTIFICATIONS`, `VIBRATE`, and `WAKE_LOCK`.
* **EAS Cloud Setup:** Linked project to Expo EAS Project ID `b7864c52-1ef0-44b4-95f4-ff4cbf9eca9a` under owner `sid_kelvin`.

### Step 2: Authentication Engine & OAuth Setup
* **Multi-Method Login:** Integrated Phone OTP sign-in, Email/Password sign-in, and 1-Tap Quick Demo bypass for instant evaluation.
* **PKCE OAuth Exchange:** Connected Supabase v2 PKCE flow using `supabase.auth.exchangeCodeForSession(code)`.
* **Deep Linking (`hass://`):** Registered custom URL scheme `hass://auth/callback` to catch external authentication redirects.

### Step 3: Core SOS State Machine & Tactile Hardware Engine
* **Deterministic Reducer (`HASSContext.tsx`):** Handled transitions: `idle ➔ countdown (5s) ➔ active ➔ resolved`.
* **Sub-100ms Tactile Trigger:** Heavy physical haptic buzz (`expo-haptics`) paired with dual-tone siren audio (`expo-av`).
* **Breathing Pulse Animation:** Designed an intuitive breathing pulse animation on central SOS hero buttons to reassure the user.

### Step 4: Real-Time Telemetry & Breadcrumb Tracking
* **Satellite GPS:** High-accuracy location watching via `Location.watchPositionAsync`.
* **Device Telemetry:** Simultaneously synced battery percentage (`expo-battery`) and network connectivity (`NetInfo`) with every coordinate update.
* **Google Maps URL Dispatch:** Auto-generated direct turn-by-turn navigation links attached to every SOS message.

### Step 5: Alert Dispatch Pipeline (SMS, WhatsApp & 1-Tap Direct Calling)
* **1-Tap Direct Guardian Call:** Instant call trigger via `Linking.openURL('tel:...')` bypassing the dialer.
* **httpSMS SIM-Gateway:** Deployed dedicated Android SIM gateway on personal phone to send free direct SMS alerts without TRAI DLT template blocks.
* **WhatsApp Emergency Dispatch:** Formatted `+91` Indian WhatsApp templates with live coordinates and address.
* **Fail-Safe SMS Backup Chain:** `httpSMS (SIM) ➔ Fast2SMS (OTP/Quick) ➔ Twilio API (Global)`.

### Step 6: Disaster & Safety Map with Satellite Hybrid Layer
* **Orbital Satellite Imagery:** Integrated `l=sat,skl` photographic satellite tiles showing real buildings and street names.
* **Tactical Markers:** Deployed color-coded hazard markers (Accident: Red, Flood: Cyan, Fire: Orange, Blockage: Amber).
* **Layer Selector Modal:** Enabled 1-tap toggling between Satellite Hybrid, Tactical Dark Radar, and Hazard Perimeters.

### Step 7: Strict 5km Radius Nearby Emergency Services
* **Zero-Mock Haversine Filter:** Strict `<= 5.0 km` distance filter eliminating distant and fake places.
* **OpenStreetMap Nominatim Engine:** Fetched real, active hospitals, police stations, and medical pharmacies around live GPS coordinates.
* **National Helplines Fallback:** Displays 112, 108, 101, and 104 if no hospital exists within 5km, preventing empty or crashed UI.

### Step 8: AI Safety Advisor (Google Gemini 1.5 Flash)
* **Real-Time Crisis AI:** Integrated Gemini 1.5 Flash API to evaluate distress situations and output immediate survival guidance in simple steps.
* **Arranged Protection Hub:** Positioned Safety AI Advisor and Mini Radar Window side-by-side on the home screen.

### Step 9: Silent Background Escalation Watchdog
* **Visual Clutter Removed:** Removed the visual ladder countdown card from the screen as requested for a stress-free UI.
* **60-Second Background Watchdog:** Silently monitors responses: Tier 1 (Guardian) ➔ 60s timeout ➔ Tier 2 (Contact 2) ➔ 120s timeout ➔ Tier 3 (Police 112).
* **System Notifications:** Dispatches high-priority system notifications on the `hass_emergency` notification channel.

### Step 10: Google Auth Fix & Instant Profile Auto-Sync
* **In-App Browser Integration:** Installed `expo-web-browser` and implemented `WebBrowser.openAuthSessionAsync` to permanently prevent Chrome browser crashes (`ERR_UNKNOWN_URL_SCHEME`).
* **Profile Metadata Auto-Sync:** Implemented `profileService.syncProfileFromAuthUser` to automatically extract Google's `full_name`, `name`, `avatar_url`, `picture`, and `email` directly into the profile and upsert into the Supabase `users` table.
* **Dynamic Header Avatar:** Rendered real Google profile picture and personalized user greeting on the home screen.

### Step 11: Production Hardening, Quality Assurance & EAS APK Build
* **TypeScript Audit:** Ran `npx tsc --noEmit` — 0 compile errors (Strict Mode Passed).
* **Git Versioning:** Committed all hardened changes under commit `1027a80`.
* **EAS Cloud Compilation:** Built standalone Android APK under EAS Build ID `9956aaea-f416-4ef7-a02e-031872d5b618`.
* **Release Artifact:** Generated production APK available for direct download.

---

## 📊 4. Complete Lifecycle Summary Matrix

| Step # | Feature / Milestone | Key Tools / Libraries | Files Modified | Status |
| :---: | :--- | :--- | :--- | :---: |
| **1** | Project Init & Config | Expo SDK 51, TypeScript | `app.json`, `package.json` | **COMPLETE** |
| **2** | Database & Edge Funcs | Supabase PostgreSQL, Deno | `database/schema.sql`, Edge Functions | **COMPLETE** |
| **3** | State & Telemetry Engine | React Context, Expo Location | `HASSContext.tsx`, `location.ts` | **COMPLETE** |
| **4** | SMS & Telephony Gateway | httpSMS, Fast2SMS, Twilio | `send-sms-hook`, `emergencyPlaces.ts` | **COMPLETE** |
| **5** | Satellite Disaster Map | OpenStreetMap, Photographic Sat | `SafetyMapScreen.tsx`, `GoogleMapWindow.tsx` | **COMPLETE** |
| **6** | Strict 5km Nearby Radius | Haversine Math, OSM Nominatim | `emergencyPlacesService.ts`, `NearbyHelpList.tsx` | **COMPLETE** |
| **7** | Silent Escalation Watchdog | expo-notifications, Timers | `SOSMainScreen.tsx`, `notifications.ts` | **COMPLETE** |
| **8** | AI Advisor & Dashboard | Google Gemini 1.5 Flash API | `geminiService.ts`, `HomeMainScreen.tsx` | **COMPLETE** |
| **9** | Google Auth & Profile Sync | expo-web-browser, Supabase Auth | `SignInScreen.tsx`, `profileService.ts`, `App.tsx` | **COMPLETE** |
| **10** | Android APK Cloud Release | EAS CLI, Gradle, Android SDK 34 | `eas.json`, Build #9956aaea | **COMPLETE** |
