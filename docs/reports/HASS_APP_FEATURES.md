# 🛡️ HASS (Help And Safety System) — Complete App Features Analysis
**Document Version:** 1.0.0  
**Last Updated:** September 2026  
**Author / Developer:** Devendra Botkewar / Adarsh Mhaske  
**Platform:** React Native (Expo v51) • TypeScript • Supabase • Google Gemini AI • httpSMS

---

## 📋 Executive Overview

**HASS (Help And Safety System)** ek modern, life-saving personal safety application hai jise women, students, senior citizens aur solo travelers ki emergency protection ke liye design kiya gaya hai. 

App ka core architecture **"Zero-Failure Resilience"** par aadharit hai: chahe user offline ho, low battery par ho, ya network zone se bahar ho, app multi-channel communication (SIM-based SMS, Push Notifications, WhatsApp, Phone Calls, aur Offline Queuing) ke zariye emergency alerts deliver karne ki kshamata rakhta hai.

---

## 📱 1. Screen-by-Screen Architecture

App me total **10 primary screens** hain jo do main flows me banti hain:

```
HASS Application
│
├── 🔐 Auth Flow
│   ├── SignInScreen (Email / Phone / Google OAuth)
│   ├── SignUpScreen (New user registration)
│   ├── OTPScreen (6-digit mobile verification)
│   └── ForgotPasswordScreen (Password recovery)
│
└── 🏠 Main Dashboard Flow
    ├── HomeMainScreen (Hero SOS button & Quick Access)
    ├── SOSMainScreen (Live emergency countdown, alarm & status)
    ├── ContactsMainScreen (Emergency contacts directory)
    ├── CheckInScreen (Automated safety countdown timer)
    ├── HistoryMainScreen (Past SOS incidents & delivery audit)
    └── SettingsMainScreen (ICE Medical ID, profile & diagnostics)
```

---

## ⚡ 2. Detailed Features Breakdown

### 2.1 🔐 Authentication & Onboarding
* **Dual Login Mode:** User Email-Password se ya Phone Number + OTP se login kar sakta hai.
* **Google OAuth Integration:** Deep linking (`expo-linking`) ke sath Google sign-in support.
* **SIM-Gateway Phone OTP:** httpSMS integration ke zariye Indian mobile numbers par instant OTP delivery (Fast2SMS fallback ke sath).
* **Automatic Session Persistence:** Supabase Auth session token securely store hota hai, user ko bar-bar login nahi karna padta.
* **Branded Splash Screen:** App launch hone par 2-second animated logo aur branding screen.

---

### 2.2 🚨 Emergency SOS System (Life-Saving Core)
* **Glowing Circular SOS Hero:** Home screen par live pulsing animation ke sath circular SOS button (`#E21E49`), jo haptic feedback ke sath emergency trigger karta hai.
* **5-Second Safe Countdown:** False alarms rokne ke liye SOS dabane par 5-second ka audible countdown chalta hai jisme user alert cancel kar sakta hai.
* **Instant Silent SOS:** Agar user khatre me hai aur aawaz nahi karna chahta, to wo turant silent emergency trigger kar sakta hai.
* **Audio Siren / Alarm:** Emergency mode me device se loud distress alarm bajaya ja sakta hai (`expo-av`).
* **Direct Guardian Call:** SOS screen par single tap se primary guardian ko regular cellular phone call lagane ka button (`Linking.openURL('tel:...')`).
* **Direct WhatsApp Emergency Dispatch:** Ek tap me pre-filled Google Maps location link ke sath WhatsApp chat open karne ka button.
* **Real-Time Delivery Tracker:** SOS screen par live status dikhta hai ki kis-kis contact ko alert deliver hua (`DELIVERED`, `SENT`, `PENDING`).
* **🏥 Nearby Emergency & Essential Services:** SOS screen par user ki live location se 5km radius me available emergency resources ka real-time radar:
  - 🏥 Hospitals, Trauma Centers & ICUs
  - 👮 Police Stations & Control Rooms
  - 🚒 Fire Stations & Rescue Services
  - 💊 24x7 Pharmacies & Medical Stores
  - 🩸 Blood Banks & Diagnostic Labs
  - 🏛️ Government Relief & Disaster Help Centers
* **1-Tap Direct Helpline & Navigation:** Har service card par 1-tap direct phone dialer (`CALL`) aur Google Maps turn-by-turn navigation (`DIRECTIONS`).
* **Zero-Failure Triple-Tier Engine:** Google Places API ➔ OpenStreetMap Overpass Engine ➔ Verified National Emergency Directory (`112`, `108`, `101`, `104`, `1077`) fallback.
* **Idle & Active Access:** SOS trigger hone par aur normal idle mode dono me user asani se nearby services access kar sakta hai.
* **⚡ 1-Minute Sequential Escalation Chain (Watchdog):**
  - Jab SOS active hota hai to Tier 1 (Primary Guardian) ko pehla alert jata hai aur 60-second watchdog timer start ho jata hai.
  - **Auto-Escalation to Secondary Contact:** Agar 1 minute (60s) ke andar Primary Contact acknowledge nahi karta, to system automatically **Level 2 Escalated Alert** ke sath Secondary Contact ko dispatch kar deta hai.
  - **Auto-Escalation to 3rd Contact / 112:** Agar Secondary Contact bhi agle 60s me respond nahi karta (total 2 min), to **Level 3 Critical Alert** ke sath 3rd Contact aur National Emergency Helpline (`112`) elevate ho jata hai.
  - **Live Visual Ladder UI:** Screen par live 60s progress bar, dynamic `CALL [NAME]` button, aur `[⏩ Escalate Now]` / `[✅ Contact Responded / Safe]` controls.

---

### 2.3 📡 Multi-Channel Alert Dispatch
SOS trigger hone par app contacts ko teen alag-alag channels se alert bhejta hai:

1. **FCM Push Notifications:** Jin contacts ke paas HASS app installed hai, unhe instant high-priority Heads-up Notification sound ke sath milta hai.
2. **SIM-Based SMS Gateway (httpSMS):** Android phone ke SIM card se contacts ko direct SMS jata hai:
   ```text
   SOS: Devendra Botkewar NEEDS HELP!
   Location: https://maps.google.com/?q=20.9320,77.7523
   Time: 05/09/2026, 02:15 PM
   Call them NOW! - HASS
   ```
3. **Fast2SMS / Twilio Fallback:** Agar SIM gateway offline ho to international/domestic cloud SMS APIs par automatic fallback hota hai.
4. **Audit Logging:** Har notification ka status (`sent`, `delivered`, `failed`) database ke `notification_records` table me save hota hai.

---

### 2.4 🗺️ Live Geolocation & Radar Tracking
* **Continuous GPS Tracking:** `expo-location` ke zariye high-accuracy latitude, longitude aur accuracy fetch hoti hai.
* **Background Location Engine:** App background me ya phone lock hone par bhi location track karne ke liye `expo-task-manager` task (`HASS_BACKGROUND_LOCATION`) configured hai.
* **Interactive Google Map Window:** Home aur SOS screens par embed kiya gaya map component jo user ki real-time position, movement radar, aur accuracy circle display karta hai.
* **Live Location Updates Table:** SOS ke dauran har 10-30 seconds me location coordinates Supabase ke `location_updates` table me stream hote hain.

---

### 2.5 ⏱️ Safety Check-In Timer (Automated Watchdog)
* **Pre-Set Timers:** Raat ko travel karte waqt ya akele walk karte waqt 15 min, 30 min, 45 min, 1 hour ya custom timer set kiya ja sakta hai.
* **Visual Progress & Notifications:** Screen par circular/bar progress timer chalta hai aur expiry se pehle push notification se check-in karne ka reminder deta hai.
* **Automatic SOS Elevation:** **Sabse bada safety feature!** Agar timer khatam hone par user ne check-in confirm nahi kiya ya timer extend nahi kiya, to system maan leta hai ki user khatre me hai aur **automatic SOS trigger karke contacts ko message bhej deta hai!**

---

### 2.6 🤖 Google Gemini Safety AI Advisor
* **Powered by Gemini API:** `geminiService.ts` ke zariye Google ke advanced LLM se connected hai.
* **Real-time First-Aid & Threat Guidance:** User emergency halat me turant AI se guidance le sakta hai:
  * CPR kaise karein
  * Road accident me bleeding kaise rokein
  * Burns, fractures aur snake bites ke first-aid steps
  * Harassment ya stalking ke time immediate legal & safety precautions
* **Offline Fallback Knowledge Base:** Agar internet band ho, tab bhi pre-cached emergency first-aid protocols available rehte hain.

---

### 2.7 🩺 Medical ID & ICE (In Case of Emergency) Profile
Accident ya unconscious state me paramedics aur helpers ke liye:
* **Blood Group:** (A+, B+, O+, AB+, etc.)
* **Allergies:** (Penicillin, Peanuts, Dust, etc.)
* **Chronic Medical Conditions:** (Asthma, Diabetes, Heart Disease, Epilepsy)
* **Current Medications:** Jo dawaiya user roz leta hai
* **Emergency Notes & Organ Donor Status:** Specific instructions jo emergency responders ko janna zaroori hain.
* **Primary Guardian Phone Number:** Direct ICE contact.

---

### 2.8 🔋 Device Safety Health & Diagnostics Radar
* **Battery Level Monitor:** Phone ka battery percentage aur charging status (`expo-battery`) monitor karta hai.
* **Network Connectivity:** Online / Offline / WiFi / Cellular status live detect hota hai (`NetInfo`).
* **Permissions Health Radar:** `PermissionModal` ke zariye 4 mandatory permissions ka live audit karta hai:
  1. Foreground Location
  2. Background Location ("Always Allow")
  3. Push Notifications
  4. SMS Dispatch Permissions

---

### 2.9 👥 Emergency Contacts Management
* **Contacts Directory:** User apne bharosemand dosto aur parivar ko add/edit/delete kar sakta hai.
* **Contact Classification:** Categories jaise `Parent`, `Family`, `Doctor`, `Police`, `Friend`, `Guardian`.
* **HASS App Auto-Detection:** System check karta hai ki samne wale contact ke paas HASS app installed hai ya nahi (Push Notification vs SMS route decide karne ke liye).
* **Direct Quick Actions:** Ek tap me direct Call ya Message karne ki suvidha.

---

### 2.10 📋 Incident History & Delivery Logs
* **Past SOS Records:** Purane sabhi emergency incidents ki chronological list.
* **Incident Metrics:** Har incident ki date, exact time, total duration, aur location coordinates ka record.
* **Delivery Confirmation:** Kis contact ko kitne baje SMS/Push deliver hua, uska complete audit trail.

---

### 2.11 📴 Offline-First Queue System (`offlineQueue.ts`)
* Agar user kisi aisi jagah par SOS dabata hai jahan mobile tower ya internet bilkul nahi hai:
  1. Alert dismiss ya drop nahi hota.
  2. Local `AsyncStorage` encrypted queue me save ho jata hai.
  3. Jaise hi phone me network wapas aata hai, queue processor background me pending SOS aur location updates cloud par sync kar deta hai.

---

## 🗄️ 3. Database Schema (Supabase PostgreSQL)

Database me total **9 production tables** Row Level Security (RLS) ke sath active hain:

| Table Name | Purpose / Data Stored |
| :--- | :--- |
| `users` | User profile, phone, email, medical ID, blood group, allergies |
| `contacts` | Emergency contacts list, relation type, verification status |
| `sos_events` | Active & past SOS records, trigger timestamp, status (`active`/`resolved`) |
| `location_updates` | Real-time GPS stream coordinates linked to SOS events |
| `check_ins` | Active safety timers, durations, expiry time, status (`safe`/`expired`) |
| `device_tokens` | FCM push notification tokens for multi-device delivery |
| `notification_records` | SMS, WhatsApp, and FCM delivery logs with status & error messages |
| `safety_history` | Historical timeline of incidents, safe markups, and durations |
| `user_settings` | App preferences, auto-call settings, dark mode configs |

---

## ☁️ 4. Supabase Edge Functions (Serverless Backend)

| Function Name | Technology | Trigger / Role |
| :--- | :--- | :--- |
| **`send-sms-hook`** | Deno TS | Supabase Auth OTP hook (httpSMS SIM-Gateway + Fast2SMS fallback) |
| **`send-sms-fast2sms`**| Deno TS | Emergency SOS alert SMS with Google Maps location link |
| **`send-fcm-push`** | Deno TS | Firebase Cloud Messaging push alerts to contact devices |
| **`send-sms-twilio`** | Deno TS | International SMS delivery via Twilio API |
| **`send-whatsapp`** | Deno TS | WhatsApp emergency broadcast messaging |

---

## 🎨 5. Design System & Aesthetics
* **Theme:** Dark Brutalist / Cyberpunk Minimalist (`#0A0A0C` AMOLED pure black background).
* **Color Palette:**
  * Emergency Crimson: `#E21E49` / `#FF3B69` (SOS & Alerts)
  * Electric Cyan: `#38BDF8` / `#60A5FA` (Profiles & Actions)
  * Emerald Safe: `#10B981` / `#34D399` (Safety & Safe Status)
  * Warning Amber: `#F59E0B` (Timers & Check-ins)
* **Micro-interactions:** Haptic vibration feedback, pulse animations, and interactive modals.

---

## 📊 Summary Feature Matrix

| Feature | Status | Technology Used |
| :--- | :---: | :--- |
| Phone Login with SIM OTP | ✅ Active | httpSMS + Supabase Auth Hook |
| One-Tap Circular SOS | ✅ Active | Animated Pulse + Haptics |
| Live GPS Stream | ✅ Active | Expo Location + Task Manager |
| Google Maps View | ✅ Active | React Native Maps / WebView |
| Automated Safety Timer | ✅ Active | CheckInScreen + Auto SOS trigger |
| AI Safety Advisor | ✅ Active | Google Gemini 1.5 Flash API |
| Medical ICE Profile | ✅ Active | Supabase Profile + Medical ID Modal |
| Device Diagnostics | ✅ Active | Battery, NetInfo, PermissionService |
| Offline Resilience | ✅ Active | AsyncStorage Offline Queue |
| Multi-Channel SMS/FCM | ✅ Active | Edge Functions (httpSMS, FCM, Fast2SMS) |
