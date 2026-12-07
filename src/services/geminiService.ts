// =============================================
// HASS - Gemini AI Safety Advisor Service
// Real-time AI Safety Bot + Offline Emergency Knowledge Base
// =============================================

export interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
}

const GEMINI_SYSTEM_INSTRUCTION = `You are the HASS Safety AI Advisor — an intelligent, life-saving personal safety, tactical decision-making, and emergency medical advisor.
Your primary role is to logically analyze any situation described by the user, assess danger levels, and provide smart, realistic, step-by-step guidance.
Guidelines:
1. THINK LOGICALLY: Carefully analyze the user's specific circumstances, environment, time, or question. Do not give generic or repetitive responses. Address their exact question.
2. MULTI-LINGUAL: If the user asks in Hindi or Hinglish, answer in fluent, respectful, natural Hindi or Hinglish. If in English, respond in English.
3. IMMEDIATE ACTIONS FIRST: Give the 2-3 most critical steps to take right now, followed by logical situational reasoning.
4. CALM & ACTIONABLE TONE: Keep advice grounded, practical, and easy to read during stressful moments.
5. EMERGENCY CONTACTS: When life or physical harm is threatened, remind the user to trigger HASS SOS or dial 112 (Police/Emergency) / 108 (Ambulance).`;

// Modern Gemini models supported by current Google API
const GEMINI_MODELS = [
  'gemini-2.5-flash',
  'gemini-flash-latest',
  'gemini-2.5-flash-lite',
  'gemini-2.5-pro',
];

// Offline Knowledge Base for Zero-Cloud Emergency Scenarios
const OFFLINE_KNOWLEDGE: { keywords: string[]; answer: string }[] = [
  {
    keywords: ['stranger', 'followed', 'following', 'stalker', 'chasing', 'suspicious person'],
    answer: `🚨 IF FOLLOWED BY A STRANGER:
1. **Do not go home or into isolated spots** — Head immediately towards well-lit public places (shops, petrol pumps, restaurants).
2. **Cross the street confidently** — Change direction to verify if they are following you.
3. **Trigger HASS Safety Check-in** or send a live location link to your parent.
4. **Make noise or pretend to call** — Hold your phone to your ear and say loudly: "I'm right around the corner, see you in 2 minutes."
5. **Call 112 directly** if they continue to follow or confront you.`,
  },
  {
    keywords: ['cpr', 'cardiac', 'heart attack', 'unconscious', 'breathing stopped'],
    answer: `🩺 EMERGENCY ADULT CPR PROTOCOL:
1. **Call 112 / Ambulance (108) immediately**.
2. **Check response & breathing** — Tap shoulders firmly: "Are you okay?". Check chest for breathing.
3. **Place hands in center of chest** — Interlock fingers with heels of palms on sternum.
4. **Push hard and fast** — 100–120 compressions per minute (to the beat of "Stayin' Alive"). Compress chest at least 2 inches (5 cm) deep.
5. **Allow full chest recoil** after each compression. Do not stop until paramedics arrive.`,
  },
  {
    keywords: ['bleed', 'bleeding', 'cut', 'wound', 'blood'],
    answer: `🩸 SEVERE BLEEDING PROTOCOL:
1. **Apply direct firm pressure** on the wound using a clean cloth, sterile pad, or clothing.
2. **Do NOT remove the cloth** if it gets soaked — add more cloth on top and maintain pressure.
3. **Elevate the injured limb** above heart level if no fracture is suspected.
4. **Keep the person calm and warm** to prevent shock.
5. Seek immediate emergency medical care if bleeding does not stop after 5-10 minutes of direct pressure.`,
  },
  {
    keywords: ['choke', 'choking', 'heimlich', 'cannot breathe'],
    answer: `⚠️ ADULT CHOKING (HEIMLICH MANEUVER):
1. **Ask: "Are you choking?"** — If they cannot cough or speak:
2. **5 Back Blows** — Lean them forward and deliver 5 sharp blows between shoulder blades with heel of hand.
3. **5 Abdominal Thrusts** — Stand behind them, make a fist above navel, grasp fist with other hand, pull inward and upward sharply.
4. Alternate 5 back blows and 5 abdominal thrusts until object is expelled or person becomes unconscious.
5. If unconscious, lower to ground and begin chest compressions (CPR).`,
  },
  {
    keywords: ['cab', 'taxi', 'ride', 'uber', 'ola', 'driver', 'wrong route'],
    answer: `🚗 CAB / RIDE SAFETY PROTOCOL:
1. **Verify details before boarding** — Match license plate, driver face, and car model with the booking app.
2. **Sit in the rear seat** — Gives you two exit options and maintains safe distance from driver.
3. **Share ride status** — Use HASS "Share WhatsApp Alert + Maps Link" with your parent.
4. **If driver deviates or acts suspiciously**:
   - Speak on phone firmly: "Dad, we are near [Landmark], I'll be home in 10 mins."
   - Keep window rolled halfway down.
   - Tap HASS SOS or Silent SOS immediately if feeling threatened.`,
  },
  {
    keywords: ['night', 'dark', 'walk alone', 'walking', 'isolated'],
    answer: `🌙 NIGHT TRAVEL PROTOCOL:
1. **Set a 15-minute Safety Check-In timer** in HASS before beginning your walk.
2. **Keep one ear free** from headphones to stay aware of surroundings and approaching vehicles.
3. **Stay on well-lit main streets** — Avoid shortcuts through deserted alleys or parks.
4. **Carry keys in hand** — Ready to unlock your door or use for defense if cornered.
5. **Trust your intuition** — If something feels off, enter the nearest open store or business.`,
  },
  {
    keywords: ['burn', 'fire', 'hot water'],
    answer: `🔥 FIRST-AID FOR MINOR BURNS:
1. **Cool immediately with clean, cool running water** for 10-20 minutes (do NOT use ice or freezing water).
2. **Remove tight items** (rings, bracelets) before swelling begins.
3. **Do NOT pop blisters** or apply butter/toothpaste/oil.
4. Cover loosely with a clean, dry, non-stick sterile bandage.
5. Seek medical attention for large burns, burns on face/joints, or electrical/chemical burns.`,
  },
];

export async function askGeminiSafetyAdvisor(
  prompt: string,
  history: ChatMessage[] = []
): Promise<string> {
  const cleanPrompt = prompt.trim();
  if (!cleanPrompt) return 'Please ask a safety or first-aid question.';

  const apiKey = process.env.EXPO_PUBLIC_GEMINI_API_KEY || '';

  // 1. If API key exists, call Gemini API
  if (apiKey) {
    try {
      const contents: any[] = [
        {
          role: 'user',
          parts: [{ text: `${GEMINI_SYSTEM_INSTRUCTION}\n\nUser Question: ${cleanPrompt}` }],
        },
      ];

      // Add recent history if available
      if (history.length > 0) {
        const recent = history.slice(-4);
        const historyText = recent
          .map((m) => `${m.sender === 'user' ? 'User' : 'Advisor'}: ${m.text}`)
          .join('\n');
        contents[0].parts[0].text = `${GEMINI_SYSTEM_INSTRUCTION}\n\nRecent Conversation:\n${historyText}\n\nUser Question: ${cleanPrompt}`;
      }

      // Attempt calling modern models in priority order
      for (const model of GEMINI_MODELS) {
        try {
          const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                contents,
                generationConfig: {
                  temperature: 0.4,
                  maxOutputTokens: 1000,
                },
              }),
            }
          );

          if (response.ok) {
            const data = await response.json();
            const candidateText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
            if (candidateText && candidateText.trim().length > 0) {
              return candidateText.trim();
            }
          } else {
            console.warn(`Gemini model ${model} returned HTTP ${response.status}`);
          }
        } catch (modelErr) {
          console.warn(`Model ${model} call error:`, modelErr);
        }
      }
    } catch (apiErr) {
      console.warn('Gemini API calls failed, falling back to offline engine:', apiErr);
    }
  }

  // 2. Intelligent Offline Fallback Engine
  const lower = cleanPrompt.toLowerCase();
  for (const item of OFFLINE_KNOWLEDGE) {
    if (item.keywords.some((kw) => lower.includes(kw))) {
      return item.answer;
    }
  }

  // Default intelligent safety advice
  return `🛡️ HASS Safety Advice for: "${cleanPrompt}"

1. **Assess Immediate Threat**: If you are in active danger or face physical threat, trigger the SOS button on the home screen immediately.
2. **Move to Safety**: Head towards bright lights, populated areas, or public establishments.
3. **Contact Trusted Support**: Call your emergency contact or dial 112 directly.
4. **Document Details**: Note any vehicle numbers, descriptions, or landmarks around you.

Stay calm and keep your live location shared with your trusted circle.`;
}
