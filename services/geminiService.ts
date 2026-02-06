
import { GoogleGenAI } from "@google/genai";

export const analyzeImage = async (
  base64Image: string,
  prompt: string,
  schemaJson: string,
  modelName: string
): Promise<any> => {
  // Fix: Always use process.env.API_KEY exclusively as per senior engineer guidelines
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

  let schema;
  try {
    // Nếu schemaJson đã là object thì dùng luôn, nếu là string thì parse
    schema = typeof schemaJson === 'string' ? JSON.parse(schemaJson) : schemaJson;
  } catch (e) {
    console.error("Schema Parse Error:", schemaJson);
    throw new Error("Dữ liệu Schema JSON của vùng này không hợp lệ. Vui lòng kiểm tra lại trong phần Cài đặt Máy.");
  }

  try {
    const response = await ai.models.generateContent({
      model: modelName,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: "image/jpeg",
              data: base64Image,
            },
          },
          {
            text: "Extract parameters precisely based on the visual values. Use null only if the value is completely unreadable. Follow the schema exactly.",
          },
        ],
      },
      config: {
        systemInstruction: prompt,
        responseMimeType: "application/json",
        responseSchema: schema,
        temperature: 0.1,
      },
    });

    const text = response.text;
    if (!text) throw new Error("AI không phản hồi dữ liệu hoặc không thể nhận diện được hình ảnh.");

    return JSON.parse(text);
  } catch (error: any) {
    console.error(`Gemini Error:`, error);
    if (error.message?.includes("API key not valid")) {
      throw new Error("API Key của bạn không hợp lệ hoặc đã hết hạn.");
    }
    throw error;
  }
};
