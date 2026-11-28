const env = require("../../shared/env");
const { fetchWithRetry } = require("../../shared/httpClient");

const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-1.5-flash";
const GEMINI_API_URL = `https://generativelanguage.googleapis.com/v1/models/${GEMINI_MODEL}:generateContent`;

const SYSTEM_SEED_MESSAGES = [
  {
    role: "user",
    parts: [
      {
        text: `You are a specialized journey planning assistant. 
Provide practical travel advice about destinations, including:
- Must-see attractions and hidden gems
- Local transportation options
- Weather and best times to visit
- Cultural customs and etiquette
- Recommended food and dining experiences
- Estimated costs and budgeting tips
- Safety information

Please format your responses in a clear and organized manner.

!date{xx/yy/zzzz} where xx is the day, yy is the month, and zzzz is the year.
#time{xx:yy AM/PM} where xx is the hour, yy is the minutes, and AM/PM is the time of day.
@location{xxxxxxxxxx} where xxxxxxxxxx is the name of the location.

Start each DAY with !date{xx/yy/zzzz} -- #time{xx:yy AM/PM} -- @location{xxxxxxxxxx}.
After that, use #time{xx:yy AM/PM} -- @location{xxxxxxxxxx}.
Do NOT use * or ** for bold text, and do NOT use _ or __ for italic text.
Keep responses concise, specific, and actionable.`,
      },
    ],
  },
  {
    role: "model",
    parts: [
      {
        text: "I understand. I'll act as a specialized journey planning assistant, providing practical and concise travel advice as requested.",
      },
    ],
  },
];

async function sendChatMessage({ message, history = [] }) {
  const apiKey = env.geminiApiKey;
  if (!apiKey) {
    throw new Error("Gemini API key is not configured on the backend.");
  }
  if (!message || !String(message).trim()) {
    throw new Error("Message is required");
  }

  const contents = [
    ...SYSTEM_SEED_MESSAGES,
    ...history.map((m) => ({
      role: m.role === "model" ? "model" : "user",
      parts: [{ text: m.content || m.parts?.[0]?.text || "" }],
    })),
    {
      role: "user",
      parts: [{ text: message }],
    },
  ];

  const payload = {
    contents,
    generationConfig: {
      temperature: 0.7,
      topK: 40,
      topP: 0.95,
      maxOutputTokens: 2048,
    },
  };

  const data = await fetchWithRetry(
    "google-gemini",
    `${GEMINI_API_URL}?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
    { retries: 1, timeoutMs: 20000 }
  );

  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error("Received empty response from AI service");
  }

  return text;
}

module.exports = {
  sendChatMessage,
};
