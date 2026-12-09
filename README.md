# 🚨 HASS — Help And Safety System
> **Autonomous Personal Safety Engine & Real-Time Emergency Response Platform**  
> *Created by AM (Adarsh Mhaske & Devendra Botkewar)* • **v1.0.0 Production Release**

[![React Native](https://img.shields.io/badge/React_Native-0.74.5-blue.svg)](https://reactnative.dev)
[![Expo](https://img.shields.io/badge/Expo_SDK-51.0.0-black.svg)](https://expo.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.3.3-blue.svg)](https://www.typescriptlang.org)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL_15-green.svg)](https://supabase.com)
[![Android APK](https://img.shields.io/badge/Android_APK-Build_Ready-brightgreen.svg)](https://expo.dev/artifacts/eas/wMsGkiaa7SIrTcrwu4pFHGE5JGX5jV4TDm8j-DbHDQY.apk)

---

## 📱 Quick Download
* **Latest Standalone Android APK:** [Download wMsGkiaa7SIrTcrwu4pFHGE5JGX5jV4TDm8j-DbHDQY.apk](https://expo.dev/artifacts/eas/wMsGkiaa7SIrTcrwu4pFHGE5JGX5jV4TDm8j-DbHDQY.apk)
* **EAS Build Page & QR Code:** [EAS Build #9956aaea](https://expo.dev/accounts/sid_kelvin/projects/hass-app/builds/9956aaea-f416-4ef7-a02e-031872d5b618)

---

## 🎬 Product Promo Video (2-Min HD)

[![HASS Promo Video Preview](promo-video/hass-promo-preview.gif)](https://github.com/Adarsh-Mhaske/hass/blob/main/promo-video/hass-promo.mp4)

> **▶ [Watch Full 2-Minute HD Promo Video (with Audio)](https://github.com/Adarsh-Mhaske/hass/blob/main/promo-video/hass-promo.mp4)** • *(Click the preview or link above to open GitHub's video player)*

---

## 📂 Project Directory Structure

```text
d:\hass-app/
├── App.tsx                      # Main Application Entry Point & Navigation
├── app.json                     # Expo & Android Manifest Configuration
├── eas.json                     # EAS Cloud Build Profiles (Preview & Production)
├── package.json                 # Dependencies & Build Scripts
├── tsconfig.json                # TypeScript Strict Configuration
├── .env                         # Environment Variables (Supabase, Twilio, Gemini)
│
├── src/                         # Application Source Code
│   ├── components/              # 18 Reusable UI & Modal Components
│   │   ├── GoogleMapWindow.tsx      # Live Embedded Google Map Telemetry Window
│   │   ├── NearbyHelpList.tsx       # Strict 5km Radius Nearby Hospital & Police Finder
│   │   ├── EditProfileModal.tsx     # Safety Profile & ICE Info Editor
│   │   ├── MedicalIDModal.tsx       # Emergency Medical ID Card for First Responders
│   │   └── SafetyAIAdvisorModal.tsx # Google Gemini 1.5 Flash Emergency AI Advisor
│   ├── context/                 # State Machine Context (HASSContext.tsx)
│   ├── hooks/                   # Custom React Hooks
│   ├── screens/                 # Application Screens
│   │   ├── auth/                # SignIn, SignUp, OTP, ForgotPassword Screens
│   │   └── main/                # Home, SOS, SafetyMap, Contacts, History, Settings
│   ├── services/                # Backend, Hardware & Cloud Service Connectors
│   │   ├── profileService.ts        # Profile & Google OAuth Auto-Sync Service
│   │   ├── location.ts              # Real-Time GPS Tracking & Breadcrumbs
│   │   ├── notifications.ts         # High-Priority Android Alert Channels
│   │   ├── geminiService.ts         # Google Gemini AI Threat Guidance
│   │   ├── incidentService.ts       # Satellite Hazard Perimeters & Incident Logger
│   │   ├── emergencyPlacesService.ts# OSM Nominatim Strict 5km Radius Search
│   │   └── offlineQueue.ts          # Offline-First SQLite/AsyncStorage Queue
│   ├── theme/                   # Colors, Typography, Spacing Design Tokens
│   ├── types/                   # TypeScript Interfaces & Data Models
│   └── utils/                   # Helpers, Formatters & Haversine Math
│
├── database/                    # SQL Database Schemas & Migrations
│   ├── safety_incidents_schema.sql  # Incident Perimeters & Hazard Reports
│   └── schema.sql                   # Relational User, Contact & Event Schema
│
├── supabase/                    # Supabase Edge Functions (Serverless Microservices)
│   └── functions/
│       ├── send-sms-hook/           # Multi-Provider SMS Engine (httpSMS / Fast2SMS)
│       ├── send-sms-fast2sms/       # Indian DLT/Quick Route SMS Gateway
│       ├── send-sms-twilio/         # Global Fallback SMS Service
│       ├── send-whatsapp/           # Indian (+91) Formatted WhatsApp Dispatcher
│       └── send-fcm-push/           # Firebase High-Priority Siren Alerts
│
├── assets/                      # App Branding, Icons & Splash Screen Assets
├── android/                     # Native Android Platform Build Directory
│
└── docs/                        # Complete Project Documentation & PDF Reports
    ├── pdf/                     # Formatted Printable PDF Documents
    │   ├── HASS_IMPLEMENTATION_TO_FINAL_DOCUMENT.pdf  # Full Implementation Lifecycle Guide (4 Pages)
    │   ├── HASS_PROJECT_DOCUMENTARY.pdf               # Comprehensive Architecture Documentary
    │   ├── HASS_PROJECT_SYNOPSIS.pdf                  # Academic & Technical Project Synopsis
    │   └── TODAYS_WORK_SUMMARY.pdf                    # Daily Engineering & Hardening Summary
    └── reports/                 # Markdown Copies of Documentation
        ├── HASS_IMPLEMENTATION_TO_FINAL_DOCUMENT.md
        ├── HASS_PROJECT_DOCUMENTARY.md
        ├── HASS_PROJECT_SYNOPSIS.md
        ├── HASS_APP_FEATURES.md
        ├── TODAYS_WORK_SUMMARY.md
        ├── REMAINING_WORK.md
        └── rest.md
```

---

## ⚡ Key Highlights & Core Capabilities

1. **Sub-100ms SOS Trigger:** Press & Hold 5-second countdown with breathing pulse and heavy haptic feedback.
2. **Instant Guardian Call:** 1-Tap direct phone call bypassing the dialer for immediate voice connection.
3. **httpSMS Hardware Gateway:** Direct SMS alerts sent through personal Android SIM card — completely free and bypasses Indian TRAI DLT blocks.
4. **Google OAuth & Auto-Sync:** Crash-proof in-app browser (`expo-web-browser`) with automated profile synchronization for Full Name, Email, and Avatar Photo.
5. **Photographic Satellite Hazard Radar:** Orbital satellite hybrid imagery (`l=sat,skl`) with accident, flood, fire, and roadblock markers.
6. **Strict 5km Radius Emergency Services:** Zero fake data — uses OpenStreetMap Nominatim with strict `<= 5.0 km` Haversine radius filtering.
7. **Silent Background Escalation Watchdog:** Automated 60-second watchdog per tier (Tier 1: Guardian ➔ Tier 2: Contact 2 ➔ Tier 3: Police 112) with system notifications.
8. **Google Gemini AI Safety Advisor:** Emergency survival analysis with actionable tactical guidance.
9. **Offline-First Architecture:** Local queue persistence in encrypted AsyncStorage, auto-syncing upon network restoration.

---

## 🚀 Running Locally

```bash
# Install dependencies
npm install

# Start Expo development server
npx expo start

# Type check
npx tsc --noEmit

# Build Standalone Android APK
npm run build:apk
```

---

## 📑 Detailed Documentation
Read the comprehensive guides in the [`docs/`](file:///d:/hass-app/docs) folder:
* [Implementation to Final Lifecycle Guide (PDF)](file:///d:/hass-app/docs/pdf/HASS_IMPLEMENTATION_TO_FINAL_DOCUMENT.pdf)
* [Technical Architecture Documentary (PDF)](file:///d:/hass-app/docs/pdf/HASS_PROJECT_DOCUMENTARY.pdf)
* [Academic Project Synopsis (PDF)](file:///d:/hass-app/docs/pdf/HASS_PROJECT_SYNOPSIS.pdf)
