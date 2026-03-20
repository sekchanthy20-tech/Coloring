import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: (process.env.GEMINI_API_KEY || (import.meta as any).env?.VITE_GEMINI_API_KEY || "") });

export interface WorksheetData {
  theme: string;
  coloringObject: {
    name: string;
    description: string;
    imagePrompt: string;
  };
  busyScene: {
    name: string;
    description: string;
    imagePrompt: string;
  };
  tracingWords: {
    text: string;
    count: number;
  }[];
  hiddenObjects: {
    name: string;
    icon: string;
    count: number;
  }[];
  wordSearch: {
    words: string[];
    grid: string[][];
  };
  maze: {
    grid: number[][]; // 0: path, 1: wall, 2: start, 3: end
  };
}

export async function generateColoringImage(prompt: string): Promise<string> {
  let lastError: any = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: {
          parts: [
            {
              text: `A simple, clean black and white coloring book page line art of: ${prompt}. No shading, no gradients, thick outlines, white background.`,
            },
          ],
        },
        config: {
          imageConfig: {
            aspectRatio: "1:1",
          },
        },
      });

      for (const part of response.candidates?.[0]?.content?.parts || []) {
        if (part.inlineData) {
          return `data:image/png;base64,${part.inlineData.data}`;
        }
      }
    } catch (err) {
      lastError = err;
      console.warn(`Image generation attempt ${attempt + 1} failed:`, err);
      // Wait a bit before retrying
      await new Promise(resolve => setTimeout(resolve, 1000 * (attempt + 1)));
    }
  }
  throw lastError || new Error("No image generated after 3 attempts");
}

export async function generateWorksheetData(theme: string = "Animals", customWords: string[] = [], level: number = 1, customTracing: { text: string, count: number }[] = []): Promise<WorksheetData> {
  const wordCount = level <= 2 ? 5 : level <= 5 ? 8 : level <= 8 ? 12 : 15;
  
  const wordsPrompt = customWords.length > 0 
    ? `Use exactly these words for the word search: ${customWords.join(", ")}.`
    : `Generate ${wordCount} words related to the theme for the word search.`;

  const tracingPrompt = customTracing.length > 0
    ? `Use exactly these words and counts for the tracing section: ${customTracing.map(t => `${t.text} (${t.count} times)`).join(", ")}.`
    : `Generate 3-5 tracing words related to ${theme}. Each word should be repeated 3-5 times.`;

  const gridSize = level <= 3 ? 8 : level <= 7 ? 12 : 16;
  const directions = level <= 3 ? "horizontal,vertical" : level <= 6 ? "horizontal,vertical,diagonal" : "horizontal,vertical,diagonal,backwards";
  const hiddenObjectsCount = level <= 3 ? 3 : level <= 7 ? 5 : 8;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `Generate a 4-page kids worksheet data for the theme: ${theme} at difficulty Level ${level}/10. 
    The complexity of all activities (vocabulary, maze paths, hidden item placement, word search density) MUST strictly scale with Level ${level}.

    Page 1: A coloring object and tracing words. ${tracingPrompt}
    Page 2: A "Busy Scene" for a Hidden Objects game. Provide a detailed description of a black and white line art scene related to ${theme}. 
    Complexity: Level ${level} (1: simple, 10: extremely cluttered/complex).
    Items to find: Provide ${hiddenObjectsCount} types of items. For each item, specify a 'count' (how many of that item are hidden in the scene, between 1 and 5).
    For icons, provide a very simple black and white line art emoji or a simple character.

    Page 3: A ${gridSize}x${gridSize} word search grid. ${wordsPrompt} Allowed directions: ${directions}.
    Page 4: A ${gridSize}x${gridSize} maze grid (0: path, 1: wall, 2: start, 3: end). Complexity should match Level ${level}.
    Return as JSON.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          theme: { type: Type.STRING },
          coloringObject: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              description: { type: Type.STRING },
              imagePrompt: { type: Type.STRING, description: "A detailed prompt for generating a coloring book style image of this object." }
            },
            required: ["name", "description", "imagePrompt"]
          },
          busyScene: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              description: { type: Type.STRING },
              imagePrompt: { type: Type.STRING, description: "A detailed prompt for generating a very busy, cluttered black and white line art scene for a hidden objects game." }
            },
            required: ["name", "description", "imagePrompt"]
          },
          tracingWords: {
            type: Type.ARRAY,
            items: { 
              type: Type.OBJECT,
              properties: {
                text: { type: Type.STRING },
                count: { type: Type.NUMBER }
              },
              required: ["text", "count"]
            }
          },
          hiddenObjects: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                icon: { type: Type.STRING, description: "A simple emoji or short description of the icon." },
                count: { type: Type.NUMBER }
              },
              required: ["name", "icon", "count"]
            }
          },
          wordSearch: {
            type: Type.OBJECT,
            properties: {
              words: { type: Type.ARRAY, items: { type: Type.STRING } },
              grid: {
                type: Type.ARRAY,
                items: { type: Type.ARRAY, items: { type: Type.STRING } }
              }
            },
            required: ["words", "grid"]
          },
          maze: {
            type: Type.OBJECT,
            properties: {
              grid: {
                type: Type.ARRAY,
                items: { type: Type.ARRAY, items: { type: Type.NUMBER } }
              }
            },
            required: ["grid"]
          }
        },
        required: ["theme", "coloringObject", "busyScene", "tracingWords", "hiddenObjects", "wordSearch", "maze"]
      }
    }
  });

  return JSON.parse(response.text);
}
