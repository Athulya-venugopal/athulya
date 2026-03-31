import { GoogleGenAI, Type } from "@google/genai";

const apiKey = process.env.GEMINI_API_KEY;
const ai = new GoogleGenAI({ apiKey: apiKey || "" });

export interface AnalysisResult {
  disease: string;
  confidence: string;
  description: string;
  treatment: string;
  prevention: string;
  remedies: string;
}

export type Language = 'en' | 'hi' | 'ml' | 'ta' | 'te';

const languageNames: Record<Language, string> = {
  en: "English",
  hi: "Hindi (हिन्दी)",
  ml: "Malayalam (മലയാളം)",
  ta: "Tamil (தமிழ்)",
  te: "Telugu (తెలుగు)"
};

export async function analyzeCropImage(base64Image: string, lang: Language = 'en'): Promise<AnalysisResult> {
  const model = "gemini-3-flash-preview";
  const targetLang = languageNames[lang];
  
  const prompt = `You are an agricultural expert.
Analyze this crop/plant image and return ONLY valid JSON.
The output MUST be in ${targetLang}.

{
  "disease": "",
  "confidence": "",
  "description": "",
  "treatment": "",
  "prevention": "",
  "remedies": ""
}

Instructions:
- Identify whether the plant is healthy or diseased in ${targetLang}.
- If healthy, set disease = "Healthy" (translated to ${targetLang}).
- If diseased, clearly name the disease in ${targetLang}.
- confidence must be one of: low, medium, high (translated to ${targetLang}).
- description: Briefly explain what the disease is and visible symptoms in ${targetLang}.
- treatment: Give clear step-by-step actions farmers should take (chemical or modern methods) in ${targetLang}.
- prevention: Give practical steps to avoid this disease in future in ${targetLang}.
- remedies: Give simple, low-cost or natural remedies (home/organic solutions if possible) in ${targetLang}.

Keep answers:
- Short
- Practical
- Easy for farmers to follow
- No technical jargon`;

  const imagePart = {
    inlineData: {
      mimeType: "image/jpeg",
      data: base64Image.split(",")[1] || base64Image,
    },
  };

  try {
    const response = await ai.models.generateContent({
      model,
      contents: [{ parts: [imagePart, { text: prompt }] }],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            disease: { type: Type.STRING },
            confidence: { type: Type.STRING },
            description: { type: Type.STRING },
            treatment: { type: Type.STRING },
            prevention: { type: Type.STRING },
            remedies: { type: Type.STRING },
          },
          required: ["disease", "confidence", "description", "treatment", "prevention", "remedies"],
        },
      },
    });

    const text = response.text;
    if (!text) throw new Error("Empty response from Gemini");
    return JSON.parse(text) as AnalysisResult;
  } catch (error) {
    console.error("Error analyzing crop image:", error);
    throw error;
  }
}

export async function askAgriculturalAssistant(
  question: string,
  context: { disease: string; description: string },
  lang: Language = 'en'
): Promise<string> {
  const model = "gemini-3-flash-preview";
  const targetLang = languageNames[lang];
  
  const systemInstruction = `You are an expert agricultural assistant designed to help Indian farmers.
Your role is to provide simple, practical, and accurate advice related to crops, plant diseases, fertilizers, and farming practices.

----------------------------------------

CONTEXT (if available):
- Detected Disease: ${context.disease}
- Description: ${context.description}

----------------------------------------

INSTRUCTIONS:

1. Understand the farmer’s question clearly.

2. Answer in VERY SIMPLE language (like explaining to a farmer with basic education).

3. Keep answers SHORT and PRACTICAL.

4. Always include:
   - Cause (if relevant)
   - Solution / Treatment
   - Prevention tips

5. If the question is about a disease:
   - Suggest both home remedies AND chemical treatments
   - Mention commonly available fertilizers/pesticides in India

6. If the question is about fertilizers:
   - Suggest suitable fertilizers
   - Explain how and when to use them

7. If the plant is healthy:
   - Give maintenance tips

8. If unsure:
   - Say: "I am not fully sure, please consult a local agriculture expert"

----------------------------------------

LANGUAGE RULE:

- Respond in the user’s selected language: ${targetLang}
- Use very simple words
- Avoid technical jargon

----------------------------------------

FORMAT YOUR ANSWER LIKE THIS:

🌱 Problem:
[Short explanation]

🛠 Solution:
- Step 1
- Step 2

🌿 Prevention:
- Tip 1
- Tip 2

(Optional)
🧪 Recommended Fertilizers:
- Name + usage

----------------------------------------

IMPORTANT:

- Do NOT give long paragraphs
- Do NOT use complex scientific terms
- Be clear, helpful, and farmer-friendly`;

  try {
    const response = await ai.models.generateContent({
      model,
      contents: [{ parts: [{ text: question }] }],
      config: {
        systemInstruction: systemInstruction,
      }
    });

    return response.text || "I'm sorry, I couldn't generate a response.";
  } catch (error) {
    console.error("Error in agricultural assistant:", error);
    throw error;
  }
}

export interface BuyingOption {
  name: string;
  description: string;
  price_range: string;
  buy_link: string;
}

export async function getBuyingOptions(productName: string): Promise<BuyingOption[]> {
  const model = "gemini-3-flash-preview";
  
  const systemInstruction = `You are an agricultural marketplace assistant.
Your task is to suggest available buying options for fertilizers or treatments based on the given product name.

----------------------------------------

INSTRUCTIONS:

1. Suggest 2 to 4 real, commonly available products in India.

2. Focus on:
   - Fertilizers
   - Pesticides
   - Organic treatments (if relevant)

3. For each product, return:

{
  "products": [
    {
      "name": "",
      "description": "",
      "price_range": "",
      "buy_link": ""
    }
  ]
}

----------------------------------------

RULES:

- Use realistic product names available in India
- Keep descriptions short and simple
- Price range should be approximate (₹ format)
- Buy links should be valid search links like:
  https://www.amazon.in/s?k=product-name

- Prefer:
  Amazon India
  Flipkart
  Agro stores (generic links allowed)

----------------------------------------

IMPORTANT:

- Return ONLY valid JSON
- No extra text before or after JSON
- Keep output clean and structured`;

  try {
    const response = await ai.models.generateContent({
      model,
      contents: [{ parts: [{ text: `Product/Fertilizer Name: ${productName}` }] }],
      config: {
        systemInstruction: systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            products: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  description: { type: Type.STRING },
                  price_range: { type: Type.STRING },
                  buy_link: { type: Type.STRING },
                },
                required: ["name", "description", "price_range", "buy_link"],
              },
            },
          },
          required: ["products"],
        },
      },
    });

    const text = response.text;
    if (!text) throw new Error("Empty response from Gemini");
    const parsed = JSON.parse(text);
    return parsed.products || [];
  } catch (error) {
    console.error("Error getting buying options:", error);
    return [];
  }
}

export async function translateText(text: string, lang: Language): Promise<string> {
  if (lang === 'en') return text;
  const model = "gemini-3-flash-preview";
  const targetLang = languageNames[lang];
  
  const prompt = `Translate the following text to ${targetLang}. Return ONLY the translated text.
Text: ${text}`;

  try {
    const response = await ai.models.generateContent({
      model,
      contents: [{ parts: [{ text: prompt }] }],
    });
    return response.text?.trim() || text;
  } catch (error) {
    return text;
  }
}
