import { useState } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { Loader2, Save, Upload } from "lucide-react";
import { useAuthState } from "react-firebase-hooks/auth";
import { doc, setDoc } from "firebase/firestore";
import imageCompression from "browser-image-compression";
import { auth, db } from "../lib/firebase";
import { handleFirestoreError, OperationType } from "../lib/errorHandlers";
import type { AssessmentData, CoreSubjectKey } from "../types";

const SUBJECTS: { key: CoreSubjectKey; label: string; required: boolean }[] = [
  { key: "tamil", label: "Tamil", required: true },
  { key: "english", label: "English", required: true },
  { key: "mathematics", label: "Mathematics", required: true },
  { key: "physics", label: "Physics", required: true },
  { key: "chemistry", label: "Chemistry", required: true },
  { key: "biology", label: "Biology", required: false },
  { key: "computerScience", label: "Computer Science", required: false },
];

type MarksForm = Record<CoreSubjectKey, string>;
type ExtractedMarksheetPayload = {
  extracted: boolean;
  confidence: number;
  warnings: string[];
  marks: Partial<Record<CoreSubjectKey, number>>;
};

type FileProof = {
  name: string;
  type: string;
  size: number;
  dataUrl: string;
  extraction: ExtractedMarksheetPayload;
};

const MAX_FILE_SIZE_MB = 12;
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;
const API_BASE_URL = "http://localhost:5000";

function createEmptyMarks(): MarksForm {
  return {
    tamil: "",
    english: "",
    mathematics: "",
    physics: "",
    chemistry: "",
    biology: "",
    computerScience: "",
  };
}

function parseMark(value: string): number | null {
  if (value.trim() === "") return null;
  const parsed = Number(value);
  if (Number.isNaN(parsed)) return null;
  return parsed;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Unable to read file."));
    reader.readAsDataURL(file);
  });
}

async function prepareFileForProcessing(file: File): Promise<File> {
  const isImage = file.type.startsWith("image/");
  if (!isImage || file.size <= 2 * 1024 * 1024) {
    return file;
  }

  return imageCompression(file, {
    maxSizeMB: 1.8,
    maxWidthOrHeight: 2200,
    useWebWorker: true,
  });
}

function toMarksForm(
  prev: MarksForm,
  extracted: Partial<Record<CoreSubjectKey, number>>
): MarksForm {
  const next = { ...prev };
  for (const subject of SUBJECTS) {
    const extractedValue = extracted[subject.key];
    if (typeof extractedValue === "number" && extractedValue >= 0 && extractedValue <= 100) {
      next[subject.key] = String(Math.round(extractedValue));
    }
  }
  return next;
}

export default function Assessment() {
  const navigate = useNavigate();
  const [user] = useAuthState(auth);
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    fullName: "",
    skills: "",
    interests: "",
    favouriteSubjects: "",
    marks11: createEmptyMarks(),
    marks12: createEmptyMarks(),
  });
  const [proof11, setProof11] = useState<FileProof | null>(null);
  const [proof12, setProof12] = useState<FileProof | null>(null);
  const [uploadingProof, setUploadingProof] = useState<"11" | "12" | null>(null);

  const updateMarks = (year: "marks11" | "marks12", key: CoreSubjectKey, value: string) => {
    setFormData((prev) => ({
      ...prev,
      [year]: {
        ...prev[year],
        [key]: value,
      },
    }));
  };

  const handleProofUpload = async (year: "11" | "12", file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_FILE_SIZE_BYTES) {
      alert(`Please upload a file smaller than ${MAX_FILE_SIZE_MB}MB.`);
      return;
    }

    setUploadingProof(year);
    try {
      const preparedFile = await prepareFileForProcessing(file);
      const dataUrl = await readFileAsDataUrl(preparedFile);
      const extractionDefault: ExtractedMarksheetPayload = {
        extracted: false,
        confidence: 0,
        warnings: ["Could not extract marks automatically. Please verify marks manually."],
        marks: {},
      };

      let extraction: ExtractedMarksheetPayload = extractionDefault;
      try {
        const response = await fetch(`${API_BASE_URL}/api/process-marksheet`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            year,
            fileName: preparedFile.name,
            mimeType: preparedFile.type || "application/octet-stream",
            dataUrl,
          }),
        });
        if (response.ok) {
          const parsed = await response.json();
          if (parsed?.success && parsed?.parsed) {
            extraction = {
              extracted: Boolean(parsed.parsed.extracted),
              confidence: Number(parsed.parsed.confidence || 0),
              warnings: Array.isArray(parsed.parsed.warnings) ? parsed.parsed.warnings : [],
              marks: parsed.parsed.marks || {},
            };
          } else if (typeof parsed?.message === "string") {
            extraction = {
              ...extractionDefault,
              warnings: [parsed.message],
            };
          }
        }
      } catch {
        extraction = extractionDefault;
      }

      const payload: FileProof = {
        name: preparedFile.name,
        type: preparedFile.type,
        size: preparedFile.size,
        dataUrl,
        extraction,
      };

      if (year === "11") {
        setProof11(payload);
        if (Object.keys(extraction.marks).length > 0) {
          setFormData((prev) => ({
            ...prev,
            marks11: toMarksForm(prev.marks11, extraction.marks),
          }));
        }
      } else {
        setProof12(payload);
        if (Object.keys(extraction.marks).length > 0) {
          setFormData((prev) => ({
            ...prev,
            marks12: toMarksForm(prev.marks12, extraction.marks),
          }));
        }
      }
    } catch (error) {
      console.error(error);
      alert("Unable to upload marksheet proof. Please try again.");
    } finally {
      setUploadingProof(null);
    }
  };

  const validateStep1 = () => {
    if (!formData.fullName.trim() || !formData.interests.trim() || !formData.favouriteSubjects.trim()) {
      alert("Please complete full name, interests, and favourite subjects.");
      return false;
    }
    return true;
  };

  const validateMarks = (marks: MarksForm, classLabel: string) => {
    for (const subject of SUBJECTS.filter((item) => item.required)) {
      const value = parseMark(marks[subject.key]);
      if (value === null || value < 0 || value > 100) {
        alert(`Enter valid ${classLabel} marks (0-100) for ${subject.label}.`);
        return false;
      }
    }

    const biology = parseMark(marks.biology);
    const computerScience = parseMark(marks.computerScience);
    if ((biology === null || biology < 1 || biology > 100) && (computerScience === null || computerScience < 1 || computerScience > 100)) {
      alert(`${classLabel}: Enter at least 1 mark in Biology or Computer Science.`);
      return false;
    }

    const optionalTargets: CoreSubjectKey[] = ["biology", "computerScience"];
    for (const key of optionalTargets) {
      const value = parseMark(marks[key]);
      if (value !== null && (value < 0 || value > 100)) {
        alert(`Enter valid ${classLabel} marks (0-100) for ${key === "biology" ? "Biology" : "Computer Science"}.`);
        return false;
      }
    }
    return true;
  };

  const toNumberMarks = (marks: MarksForm) =>
    SUBJECTS.reduce(
      (acc, subject) => {
        const parsed = parseMark(marks[subject.key]);
        acc[subject.key] = parsed ?? 0;
        return acc;
      },
      {} as AssessmentData["marks11"]
    );

  const handleSave = async () => {
    if (!validateMarks(formData.marks11, "11th Standard")) return;
    if (!validateMarks(formData.marks12, "12th Standard")) return;
    if (!proof11 || !proof12) {
      alert("Please upload 11th and 12th marksheet proofs.");
      return;
    }

    setLoading(true);
    try {
      const localUser = (() => {
        try {
          return JSON.parse(localStorage.getItem("user") || "null") as { email?: string } | null;
        } catch {
          return null;
        }
      })();

      const payload: AssessmentData = {
        userId: user?.uid || localUser?.email || "local-user",
        fullName: formData.fullName.trim(),
        skills: formData.skills
          .split(",")
          .map((skill) => skill.trim())
          .filter(Boolean),
        interests: formData.interests.trim(),
        favouriteSubjects: formData.favouriteSubjects.trim(),
        marks11: toNumberMarks(formData.marks11),
        marks12: toNumberMarks(formData.marks12),
        marksheet11Url: proof11.name,
        marksheet12Url: proof12.name,
        marksheet11Processing: {
          extracted: proof11.extraction.extracted,
          confidence: proof11.extraction.confidence,
          warnings: proof11.extraction.warnings,
        },
        marksheet12Processing: {
          extracted: proof12.extraction.extracted,
          confidence: proof12.extraction.confidence,
          warnings: proof12.extraction.warnings,
        },
        updatedAt: new Date().toISOString(),
      };

      localStorage.setItem("assessmentData", JSON.stringify(payload));
      try {
        localStorage.setItem(
          "assessmentProofs",
          JSON.stringify({
            marksheet11: {
              name: proof11.name,
              dataUrl: proof11.dataUrl,
            },
            marksheet12: {
              name: proof12.name,
              dataUrl: proof12.dataUrl,
            },
          })
        );
      } catch {
        // Large files can exceed localStorage quotas; keep metadata via assessmentData.
      }

      if (user) {
        await setDoc(doc(db, "assessments", user.uid), payload).catch((error) =>
          handleFirestoreError(error, OperationType.WRITE, `assessments/${user.uid}`)
        );
      }

      alert("Assessment saved successfully.");
      navigate("/quiz");
    } catch (error) {
      console.error(error);
      alert("Error saving assessment. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl py-12">
      <h1 className="mb-3 text-3xl font-bold">Academic Assessment</h1>
      <p className="mb-8 text-gray-400">Add details, marks, and 11th/12th marksheet proofs.</p>

      <div className="mb-8 h-2 overflow-hidden rounded-full bg-zinc-800">
        <div
          className="h-2 rounded-full bg-orange-500 transition-all duration-300"
          style={{ width: `${(step / 4) * 100}%` }}
        />
      </div>

      {step === 1 && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-4 rounded-3xl border border-white/10 bg-white/5 p-8">
          <input
            placeholder="Full Name"
            className="w-full rounded-xl bg-zinc-900 p-3"
            value={formData.fullName}
            onChange={(e) => setFormData((prev) => ({ ...prev, fullName: e.target.value }))}
          />
          <input
            placeholder="Interests (e.g., Coding, Design, Finance)"
            className="w-full rounded-xl bg-zinc-900 p-3"
            value={formData.interests}
            onChange={(e) => setFormData((prev) => ({ ...prev, interests: e.target.value }))}
          />
          <input
            placeholder="Favourite Subjects"
            className="w-full rounded-xl bg-zinc-900 p-3"
            value={formData.favouriteSubjects}
            onChange={(e) => setFormData((prev) => ({ ...prev, favouriteSubjects: e.target.value }))}
          />
          <input
            placeholder="Skills (comma separated, optional)"
            className="w-full rounded-xl bg-zinc-900 p-3"
            value={formData.skills}
            onChange={(e) => setFormData((prev) => ({ ...prev, skills: e.target.value }))}
          />
          <button
            type="button"
            onClick={() => {
              if (validateStep1()) setStep(2);
            }}
            className="rounded-xl bg-white px-5 py-2 font-semibold text-black"
          >
            Next
          </button>
        </motion.div>
      )}

      {step === 2 && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-4 rounded-3xl border border-white/10 bg-white/5 p-8">
          <h2 className="text-xl font-semibold">11th Standard Marks</h2>
          {SUBJECTS.map((subject) => (
            <input
              key={`11-${subject.key}`}
              type="number"
              min={0}
              max={100}
              placeholder={`11th ${subject.label}${subject.required ? " *" : " (optional)"}`}
              className="w-full rounded-xl bg-zinc-900 p-3"
              value={formData.marks11[subject.key]}
              onChange={(e) => updateMarks("marks11", subject.key, e.target.value)}
            />
          ))}
          <p className="text-xs text-gray-400">
            Biology or Computer Science: at least 1 mark in either subject is enough for this class.
          </p>
          <div className="flex gap-3">
            <button type="button" onClick={() => setStep(1)} className="rounded-xl border border-white/15 px-5 py-2">
              Back
            </button>
            <button
              type="button"
              onClick={() => {
                if (validateMarks(formData.marks11, "11th Standard")) setStep(3);
              }}
              className="rounded-xl bg-white px-5 py-2 font-semibold text-black"
            >
              Next
            </button>
          </div>
        </motion.div>
      )}

      {step === 3 && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-4 rounded-3xl border border-white/10 bg-white/5 p-8">
          <h2 className="text-xl font-semibold">12th Standard Marks</h2>
          {SUBJECTS.map((subject) => (
            <input
              key={`12-${subject.key}`}
              type="number"
              min={0}
              max={100}
              placeholder={`12th ${subject.label}${subject.required ? " *" : " (optional)"}`}
              className="w-full rounded-xl bg-zinc-900 p-3"
              value={formData.marks12[subject.key]}
              onChange={(e) => updateMarks("marks12", subject.key, e.target.value)}
            />
          ))}
          <p className="text-xs text-gray-400">
            Biology or Computer Science: at least 1 mark in either subject is enough for this class.
          </p>
          <div className="flex gap-3">
            <button type="button" onClick={() => setStep(2)} className="rounded-xl border border-white/15 px-5 py-2">
              Back
            </button>
            <button
              type="button"
              onClick={() => {
                if (validateMarks(formData.marks12, "12th Standard")) setStep(4);
              }}
              className="rounded-xl bg-white px-5 py-2 font-semibold text-black"
            >
              Next
            </button>
          </div>
        </motion.div>
      )}

      {step === 4 && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-5 rounded-3xl border border-white/10 bg-white/5 p-8">
          <h2 className="text-xl font-semibold">Upload Marksheet Proofs</h2>
          <p className="text-sm text-gray-400">Upload marksheets in any format (KB/MB supported, up to 12MB each).</p>

          <label className="block rounded-xl border border-white/10 bg-zinc-900 p-4">
            <span className="mb-2 inline-flex items-center gap-2 text-sm font-semibold">
              <Upload className="h-4 w-4" />
              11th Marksheet Proof
            </span>
            <input
              type="file"
              accept="*/*"
              className="block w-full text-sm"
              onChange={(e) => handleProofUpload("11", e.target.files?.[0])}
            />
            <p className="mt-2 text-xs text-gray-400">
              {uploadingProof === "11" ? "Processing upload..." : proof11 ? `Uploaded: ${proof11.name}` : "No file uploaded"}
            </p>
            {proof11?.extraction.extracted && (
              <p className="mt-1 text-xs text-emerald-400">
                Marks extracted automatically (confidence {proof11.extraction.confidence}%).
              </p>
            )}
            {!proof11?.extraction.extracted && proof11 && (
              <p className="mt-1 text-xs text-yellow-400">{proof11.extraction.warnings[0]}</p>
            )}
          </label>

          <label className="block rounded-xl border border-white/10 bg-zinc-900 p-4">
            <span className="mb-2 inline-flex items-center gap-2 text-sm font-semibold">
              <Upload className="h-4 w-4" />
              12th Marksheet Proof
            </span>
            <input
              type="file"
              accept="*/*"
              className="block w-full text-sm"
              onChange={(e) => handleProofUpload("12", e.target.files?.[0])}
            />
            <p className="mt-2 text-xs text-gray-400">
              {uploadingProof === "12" ? "Processing upload..." : proof12 ? `Uploaded: ${proof12.name}` : "No file uploaded"}
            </p>
            {proof12?.extraction.extracted && (
              <p className="mt-1 text-xs text-emerald-400">
                Marks extracted automatically (confidence {proof12.extraction.confidence}%).
              </p>
            )}
            {!proof12?.extraction.extracted && proof12 && (
              <p className="mt-1 text-xs text-yellow-400">{proof12.extraction.warnings[0]}</p>
            )}
          </label>

          <div className="flex gap-3">
            <button type="button" onClick={() => setStep(3)} className="rounded-xl border border-white/15 px-5 py-2">
              Back
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={loading || uploadingProof !== null}
              className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-5 py-2 font-semibold text-white disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save Assessment
            </button>
          </div>
        </motion.div>
      )}
    </div>
  );
}
