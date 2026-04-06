import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(express.json({ limit: "20mb" }));

app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
  res.header("Access-Control-Allow-Headers", "Content-Type, Authorization");

  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});

if (!process.env.GEMINI_API_KEY) {
  console.warn("GEMINI_API_KEY missing in .env");
}

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || "",
});

const SUBJECT_ALIASES: Record<string, string[]> = {
  tamil: ["tamil", "tam", "language i"],
  english: ["english", "eng", "language ii"],
  mathematics: ["mathematics", "maths", "math", "mathematics standard", "mathematics applied"],
  physics: ["physics", "phy"],
  chemistry: ["chemistry", "chem"],
  biology: ["biology", "bio", "botany", "zoology"],
  computerScience: ["computer science", "computer", "cs", "informatics practices", "ip"],
};

type ParsedMarksheet = {
  extracted: boolean;
  confidence: number;
  warnings: string[];
  marks: Record<string, number>;
};

function normalizeSubject(rawSubject: string): string | null {
  const cleaned = rawSubject.toLowerCase().replace(/[^a-z\s]/g, " ").replace(/\s+/g, " ").trim();
  for (const [key, aliases] of Object.entries(SUBJECT_ALIASES)) {
    if (aliases.some((alias) => cleaned.includes(alias))) return key;
  }
  return null;
}

function parseMarkValue(raw: unknown): number | null {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return raw >= 0 && raw <= 100 ? raw : null;
  }
  if (typeof raw !== "string") return null;
  const match = raw.match(/(\d{1,3}(?:\.\d+)?)/);
  if (!match) return null;
  const value = Number(match[1]);
  return Number.isFinite(value) && value >= 0 && value <= 100 ? value : null;
}

function toParsedResult(raw: any): ParsedMarksheet {
  const marks: Record<string, number> = {};

  const candidateMaps: unknown[] = [];
  if (raw?.marks && typeof raw.marks === "object") candidateMaps.push(raw.marks);
  if (raw?.subjects && Array.isArray(raw.subjects)) candidateMaps.push(raw.subjects);
  if (Array.isArray(raw)) candidateMaps.push(raw);

  for (const mapLike of candidateMaps) {
    if (Array.isArray(mapLike)) {
      for (const row of mapLike) {
        const subject = normalizeSubject(String(row?.subject || row?.name || ""));
        const mark = parseMarkValue(row?.mark ?? row?.score ?? row?.marks ?? row?.value);
        if (subject && mark !== null) marks[subject] = mark;
      }
      continue;
    }

    const entries = Object.entries(mapLike as Record<string, unknown>);
    for (const [subjectRaw, value] of entries) {
      const subject = normalizeSubject(subjectRaw);
      const mark = parseMarkValue(value);
      if (subject && mark !== null) marks[subject] = mark;
    }
  }

  const confidence = Math.max(
    0,
    Math.min(100, Number(raw?.confidence || raw?.overallConfidence || (Object.keys(marks).length >= 5 ? 85 : 55)))
  );
  const warnings = Array.isArray(raw?.warnings)
    ? raw.warnings.map((item: unknown) => String(item))
    : Object.keys(marks).length < 5
      ? ["Low confidence extraction. Please verify values manually before saving."]
      : [];

  return {
    extracted: Object.keys(marks).length >= 3,
    confidence,
    warnings,
    marks,
  };
}

app.post("/api/process-marksheet", async (req, res) => {
  try {
    const { year, fileName, mimeType, dataUrl } = req.body || {};
    if (!year || !["11", "12"].includes(String(year))) {
      return res.status(400).json({ success: false, message: "Invalid year provided." });
    }
    if (!fileName || !mimeType || !dataUrl || typeof dataUrl !== "string") {
      return res.status(400).json({ success: false, message: "Missing required marksheet payload." });
    }
    if (!process.env.GEMINI_API_KEY) {
      return res.json({
        success: false,
        message: "AI parsing unavailable. Enter marks manually for now.",
      });
    }

    const dataUrlMatch = dataUrl.match(/^data:([^;]*);base64,(.+)$/);
    if (!dataUrlMatch?.[1] || !dataUrlMatch?.[2]) {
      return res.status(400).json({ success: false, message: "Invalid file data format." });
    }
    const safeMimeTypeRaw = String(dataUrlMatch[1] || mimeType || "application/octet-stream").trim().toLowerCase();
    const safeMimeType = safeMimeTypeRaw || "application/octet-stream";
    const base64Data = dataUrlMatch[2];
    const isSupportedVisionInput = safeMimeType === "application/pdf" || safeMimeType.startsWith("image/");

    if (!isSupportedVisionInput) {
      return res.json({
        success: true,
        parsed: {
          extracted: false,
          confidence: 0,
          warnings: [
            `Uploaded successfully (${safeMimeType}), but auto-extraction currently supports PDF and image files.`,
          ],
          marks: {},
        },
      });
    }

    const prompt = `
Extract Class ${year} subject marks out of 100 from this marksheet.
Return valid JSON only:
{
  "marks": {
    "Tamil": 0,
    "English": 0,
    "Mathematics": 0,
    "Physics": 0,
    "Chemistry": 0,
    "Biology": 0,
    "Computer Science": 0
  },
  "confidence": 0,
  "warnings": ["string"]
}
Rules:
- Only include subjects that are visible in the document.
- Convert all extracted marks to numbers between 0 and 100.
- confidence must be 0-100 integer.
`;

    const response = await ai.models.generateContent({
      model: "gemini-1.5-flash",
      contents: [
        { text: prompt },
        {
          inlineData: {
            mimeType: safeMimeType,
            data: base64Data,
          },
        },
      ],
    });

    const rawText = String(response.text || "").trim();
    const cleaned = rawText.replace(/```json/g, "").replace(/```/g, "").trim();
    let parsedModelOutput: any = {};
    try {
      parsedModelOutput = JSON.parse(cleaned);
    } catch {
      parsedModelOutput = {};
    }

    const parsed = toParsedResult(parsedModelOutput);
    return res.json({ success: true, parsed });
  } catch (error: any) {
    console.error("Marksheet processing error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Marksheet processing failed. Please verify marks manually.",
    });
  }
});

app.post("/api/analyze-career", async (req, res) => {
  try {
    const { assessment, quiz } = req.body;

    if (!assessment || !quiz) {
      return res.status(400).json({ error: "Missing assessment or quiz data" });
    }

    const prompt = `
You are a professional career counselor AI.
Analyze the student profile and generate practical career guidance.

Name: ${assessment.fullName}
Skills: ${assessment.skills?.join(", ")}
Interests: ${assessment.interests}
Favourite Subjects: ${assessment.favouriteSubjects}
11th Marks (Tamil, English, Mathematics, Physics, Chemistry, Biology, Computer Science): ${JSON.stringify(assessment.marks11)}
12th Marks (Tamil, English, Mathematics, Physics, Chemistry, Biology, Computer Science): ${JSON.stringify(assessment.marks12)}
11th Marksheet Proof: ${assessment.marksheet11Url || "Not provided"}
12th Marksheet Proof: ${assessment.marksheet12Url || "Not provided"}
Quiz Score: ${quiz.score}

Return valid JSON only, no markdown, no code fences:
{
  "bestCareer": "string",
  "alternativeCareers": ["string", "string", "string"],
  "analysis": "2-4 sentence explanation",
  "colleges": [
    { "name": "string", "location": "string", "type": "Government/Private/Autonomous" }
  ]
}
`;

    const response = await ai.models.generateContent({
      model: "gemini-1.5-flash",
      contents: prompt,
    });

    const rawText = String(response.text || "").trim();
    const cleaned = rawText.replace(/```json/g, "").replace(/```/g, "").trim();

    let result: any;
    try {
      result = JSON.parse(cleaned);
    } catch {
      result = {
        bestCareer: "Software Engineering",
        alternativeCareers: ["Data Science", "AI Engineer", "Business Analytics"],
        analysis: cleaned || "Career analysis generated from your marks and quiz score.",
        colleges: [
          { name: "IIT Madras", location: "Chennai", type: "Government" },
          { name: "NIT Trichy", location: "Tamil Nadu", type: "Government" },
          { name: "Anna University", location: "Chennai", type: "Government" },
        ],
      };
    }

    res.json({
      bestCareer: result?.bestCareer || "Engineering",
      alternativeCareers: Array.isArray(result?.alternativeCareers)
        ? result.alternativeCareers.slice(0, 3)
        : ["Data Science", "Management", "Design"],
      analysis: result?.analysis || "Career analysis generated using your marks and aptitude score.",
      colleges: Array.isArray(result?.colleges)
        ? result.colleges.map((college: any) => ({
            name: college?.name || "Recommended College",
            location: college?.location || "India",
            type: college?.type || "Top Institution",
          }))
        : [],
    });
  } catch (error: any) {
    console.error("AI Error:", error.message);

    res.status(500).json({
      error: "AI failed",
      details: error.message,
    });
  }
});

async function startServer() {
  try {
    if (process.env.NODE_ENV !== "production") {
      const vite = await createViteServer({
        root: "frontend",
        server: { middlewareMode: true },
        appType: "spa",
      });
      app.use(vite.middlewares);
    } else {
      const distPath = path.join(process.cwd(), "frontend/dist");
      app.use(express.static(distPath));

      app.get("*", (req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }

    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error("Server failed to start:", err);
  }
}

startServer();
