📱 1. Emergency SOS System (Core Feature)
Files: 

SOSMainScreen.tsx
, 

HASSContext.tsx

Kaise kaam karta hai:

Press & Hold (5s Countdown): User screen par bane bade SOS button ko daba kar rakhta hai (Press & Hold). Ek 5-second ka countdown chalu hota hai jisme pulse animation aur continuous haptic vibrations hoti hai
Release to Cancel: Agar galti se press ho jaye, to 5 second ke andar hath chhodne par emergency cancel ho jati hai aur countdown reset ho jata hai.
SOS Trigger: 5 second pure hote hi heavy vibration hoti hai aur SOS Active state me chala jata hai.
Active Screen Actions:
Call 112: Ek tap me police/emergency helpline dial karne ka option.(option nhi chaiye click krne per dirct call lgna chaihiye)
I'm Safe (Resolve SOS): Danger khatam hone par "I'm Safe" tap karne par status resolved hota hai.
Cancel SOS: Emergency cancel karne ka option.
📍 2. Real-Time GPS Tracking & Location Sharing (nhi hota kyu ki mobile ki gps ki permision leta hi nhi aur notification bhi nhi ati)
Files: 

location.ts
, 

HASSContext.tsx

Kaise kaam karta hai:

SOS trigger hote hi device ki high-accuracy GPS coordinates (Latitude, Longitude, Accuracy) fetch hoti hain.(mobile ka gps hi allow nhi hia toh on kaise hoga)
fake information :Background location task start ho jata hai jo har 10 second / 10 meter par naya location capture karta hai (app background me ho ya screen lock ho tab bhi). Realtime Supabase Channel (sos:<sosId>) ke through coordinates broadcast hoti hain. Live Google Maps link (https://maps.google.com/?q=lat,lng) generate hota hai jo contacts ko bheja jata hai. 
ye link automatic send nhi hoti jaise ki koi otp ata hai agar app install na ho toh lekin hita nhi (ek twiloo no. se jani chaiye ya uske ki whatup me (bina open kiye send))
👥 3. Trusted Circle (Emergency Contacts Management)
Files: 

ContactsMainScreen.tsx

Kaise kaam karta hai:

User apne family members ya dosto ke numbers add kar sakta hai.
Contacts ko Primary ⭐ ya Secondary category di ja sakti hai.
Duplicate number check, verification badge (Verified) aur Has HASS App indicator display hota hai.
Add, Edit, aur Delete karne ka complete interface available hai.
🚨 4. Multi-Channel Emergency Alert Dispatch
Files: 

HASSContext.tsx
, 

supabase/functions/

Kaise kaam karta hai: sirf tu soch raha hai lekin aisa nhi hota -- Jab SOS trigger hota hai, app background me auto-detect karke contacts ko alerts bhejti hai:

FCM Push Notification (

send-fcm-push
): Agar contact ke phone me bhi HASS app installed hai, to direct high-priority siren/alert notification jati hai.
Indian SMS (

send-sms-fast2sms
): Indian numbers (+91) par Fast2SMS gateway ke through turant SOS message + live location link deliver hota hai.
International SMS (

send-sms-twilio
): International numbers par Twilio SMS service se message deliver hota hai.
WhatsApp Alerts (

send-whatsapp
): WhatsApp ke through emergency link bhejne ka Edge function tayyar hai.
📶 5. Offline-First Architecture & Auto-Sync Queue
Files: 

offlineQueue.ts

Kaise kaam karta hai:

Agar SOS trigger karte waqt ya track hote waqt Network / Internet na ho:
App fail nahi hoti; ek local event ID generate hoti hai.
Sara data (SOS Start, Location updates, Cancel/Resolve) local encrypted storage (AsyncStorage) me queue ho jata hai.
NetInfo continuous network connectivity check karta rehta hai.
Jaise hi internet wapas connect hota hai, queue automatically background me Supabase cloud database se sync ho jati hai.
📊 6. Main Dashboard & Device Diagnostics
Files: 

HomeMainScreen.tsx

Kaise kaam karta hai:

Live Safety Status: Top par badge dikhata hai — YOU ARE SAFE (Green) ya SOS ACTIVE (Red).
Emergency Card: Ek tap me SOS trigger screen par jane ka shortcut.
Quick Actions: Contacts count, History, Check-In, aur Settings tak quick access.
Device Status Monitor: Real-time diagnostics check:
app ke 1st time open krne per sari permission mange
📍 Location Services (Enabled/Disabled)
🔔 Notifications Status
🌐 Network Status (Connected/Offline)
🔋 Battery Level
📜 7. Safety History & Incident Log
Files: 

HistoryMainScreen.tsx

Kaise kaam karta hai:

Puraani sabhi safety events ka complete log store hota hai (sos, sos_resolved, sos_cancelled, check_in, alert_sent).
Filter tabs: All, 🚨 SOS, aur ⏰ Check-In.
Har event ke sath exact time, event type, description aur "📍 View on map" button hota hai jisse purani location dekhi ja sakti hai.
⚙️ 8. User Settings & Safety Preferences
Files: 

SettingsMainScreen.tsx

Kaise kaam karta hai:

User Profile card (Name aur Registered Phone Number).
Toggles for:
Safety Check-In: Periodic safety reminders.
Location Services: Emergency tracking permissions.
Push Notifications: Alert preferences.
Help & Support, FAQ, Privacy Policy links aur secure Logout button. lekin ye properly work nhi krta like real app bs show krta hai ki mai hu like prototype
🔐 9. Authentication & Security
Files: 

SignInScreen.tsx
, 

SignUpScreen.tsx
, 

OTPScreen.tsx
, 

ForgotPasswordScreen.tsx

Kaise kaam karta hai:

Phone Number OTP Login: (extact no. structure ke nusar no. enter ho Phone number dalkar SMS OTP se instant login.(no.pe otp nhi ata hai )
Email + Password Login & Signup: Email aur strong password ke sath account creation.
Forgot Password: Password reset flow. (ye bhi kam nhi krta )
Database Security (RLS): Supabase Row Level Security enabled hai, jisse koi bhi user dusre user ka private contact ya location data access nahi kar sakta.
google authentication coomping soon dikhata hai ( lekin properly work nhi krta like real app bs show krta hai ki mai hu like prototype)
jo fetaure dikhte hai unhe kaam krna chaiye ektra content daal skte ho like real app
jaise snapchat insta loaction ki permission magta hai vaise ye requierd permission magni chaiye nhi toh feature 