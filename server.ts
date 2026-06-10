import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

// Increase limit to receive large base64 images representing PDF page snapshots
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

// Initialize Google GenAI client
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

// API Routes FIRST

// OCR - Extraction text from page base64 snapshot
app.post("/api/pdf/ocr", async (req, res) => {
  try {
    const { imageBase64 } = req.body;
    if (!imageBase64) {
      return res.status(400).json({ error: "imageBase64 is required" });
    }

    const cleanBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, "");

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: [
        {
          inlineData: {
            mimeType: "image/jpeg",
            data: cleanBase64,
          },
        },
        "Tolong lakukan OCR (ekstraksi teks) dari halaman dokumen PDF ini secara akurat. Tulis ulang semua teks yang terlihat dengan mempertahankan struktur paragraf, tabel, atau poin jika ada. Gunakan format Markdown yang rapi. Jawab langsung dengan teks hasil ekstraksi tanpa bertele-tele atau menambahkan kalimat pengantar tambahan.",
      ],
    });

    res.json({ text: response.text });
  } catch (err: any) {
    console.error("OCR Error:", err);
    res.status(500).json({ error: err.message || "Gagal memproses OCR dengan AI." });
  }
});

// Summarize extracted PDF text
app.post("/api/pdf/summarize", async (req, res) => {
  try {
    const { text, pagesCount } = req.body;
    if (!text) {
      return res.status(400).json({ error: "Text content is required" });
    }

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: `Buatlah ringkasan (summary) yang informatif, terstruktur, dan mudah dipahami dalam Bahasa Indonesia dari teks dokumen PDF berikut. Detail dokumen: jumlah halaman = ${pagesCount || "tidak diketahui"}.\n\nTeks:\n${text.substring(0, 100000)}`,
      config: {
        systemInstruction: "Anda adalah asisten analisis PDF profesional. Buat ringkasan dalam Bahasa Indonesia yang mencakup poin-poin penting, intisari dokumen, tantangan, dan kesimpulan menggunakan format Markdown yang elegan dengan bullet point dan sub-heading."
      }
    });

    res.json({ summary: response.text });
  } catch (err: any) {
    console.error("Summarization Error:", err);
    res.status(500).json({ error: err.message || "Gagal membuat ringkasan dengan AI." });
  }
});

// Translate text
app.post("/api/pdf/translate", async (req, res) => {
  try {
    const { text, targetLang } = req.body;
    if (!text || !targetLang) {
      return res.status(400).json({ error: "Text and targetLang are required" });
    }

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: `Terjemahkan teks berikut secara akurat ke bahasa: "${targetLang}". Jaga agar arti, struktur, dan nada tetap alami.\n\nTeks asli:\n${text}`,
      config: {
        systemInstruction: "Anda adalah penerjemah dokumen profesional. Terjemahkan teks secara akurat dengan tetap mempertahankan formatting Markdown jika ada. Langsung hasilkan hasil terjemahan saja, dilarang menambahkan pengantar ataupun catatan kaki."
      }
    });

    res.json({ translatedText: response.text });
  } catch (err: any) {
    console.error("Translation Error:", err);
    res.status(500).json({ error: err.message || "Gagal menerjemahkan teks." });
  }
});

// Conversational Ask PDF AI
app.post("/api/pdf/chat", async (req, res) => {
  try {
    const { messages, contextText } = req.body;
    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: "Messages array is required" });
    }

    const systemPrompt = `Anda adalah Asisten PDF AI yang ramah, profesional, dan pintar. Anda membantu pengguna menjawab pertanyaan dan menerangkan dokumen berdasarkan teks dokumen PDF yang diberikan di bawah ini.\n\nKonteks Dokumen:\n${(contextText || "").substring(0, 80000)}\n\nJawablah pertanyaan pengguna berdasarkan konteks dokumen di atas. Jika jawabannya tidak ada di dalam dokumen, gunakan pengetahuan umum Anda yang relevan tetapi sebutkan secara jujur bahwa informasi tersebut tidak terperinci di dokumen. Berkomunikasilah dalam Bahasa Indonesia secara sopan dan ringkas. Gunakan Markdown untuk struktur dan keterbacaan.`;

    const geminiContents = messages.map((m: any) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: geminiContents,
      config: {
        systemInstruction: systemPrompt,
      },
    });

    res.json({ answer: response.text });
  } catch (err: any) {
    console.error("Chat Error:", err);
    res.status(500).json({ error: err.message || "Gagal mendapatkan respon AI." });
  }
});

// Setup Vite Dev Server / Static Ingress based on environment mode
async function bootstrap() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[PDF Backend] Server is running on port ${PORT}`);
  });
}

bootstrap();
