import { useState, useEffect } from "react";
import { useAuthState } from "react-firebase-hooks/auth";
import { auth, db } from "../lib/firebase";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { handleFirestoreError, OperationType } from "../lib/errorHandlers";
import { motion } from "framer-motion";
import { Loader2, Trophy, GraduationCap, MapPin, Sparkles, ArrowRight, CheckCircle2, AlertCircle } from "lucide-react";
import { AssessmentData, QuizData, CareerResultData } from "../types";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";
import ReactMarkdown from "react-markdown";
import { toast } from "sonner";
import { generateCareerFallback } from "../lib/careerAnalysis";

import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

export default function Result() {
  const [user] = useAuthState(auth);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<CareerResultData | null>(null);
  const [assessment, setAssessment] = useState<AssessmentData | null>(null);
  const [quiz, setQuiz] = useState<QuizData | null>(null);
  const API_BASE_URL = "http://localhost:5000";
  const downloadPDF = () => {
    if (!result || !assessment || !quiz) return;

    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();

    // Header
    doc.setFontSize(22);
    doc.setTextColor(249, 115, 22); // Orange-500
    doc.text("Career Guidance Report", pageWidth / 2, 20, { align: "center" });

    doc.setFontSize(12);
    doc.setTextColor(100);
    doc.text(`Generated for: ${assessment.fullName}`, pageWidth / 2, 30, { align: "center" });
    doc.text(`Date: ${new Date().toLocaleDateString()}`, pageWidth / 2, 37, { align: "center" });

    // Best Career
    doc.setFontSize(16);
    doc.setTextColor(0);
    doc.text("Recommended Career Pathway", 20, 55);
    doc.setFontSize(20);
    doc.setTextColor(249, 115, 22);
    doc.text(result.bestCareer, 20, 65);

    // Analysis
    doc.setFontSize(12);
    doc.setTextColor(50);
    const splitAnalysis = doc.splitTextToSize(result.analysis.replace(/[#*]/g, ''), pageWidth - 40);
    doc.text(splitAnalysis, 20, 80);

    let currentY = 80 + (splitAnalysis.length * 7) + 10;

    // Academic Performance
    doc.setFontSize(14);
    doc.setTextColor(0);
    doc.text("Academic Performance", 20, currentY);
    currentY += 10;

    const academicData = [
      ...Object.entries(assessment.marks11).map(([sub, score]) => [sub, score, "11th"]),
      ...Object.entries(assessment.marks12).map(([sub, score]) => [sub, score, "12th"]),
    ];

    autoTable(doc, {
      startY: currentY,
      head: [['Subject', 'Score', 'Grade']],
      body: academicData,
      theme: 'striped',
      headStyles: { fillColor: [249, 115, 22] },
    });

    currentY = (doc as any).lastAutoTable.finalY + 20;

    // Recommended Colleges
    doc.setFontSize(14);
    doc.text("Top Recommended Colleges", 20, currentY);
    currentY += 10;

    const collegeData = result.colleges.map(c => [c.name, c.location, c.type]);

    autoTable(doc, {
      startY: currentY,
      head: [['College Name', 'Location', 'Type']],
      body: collegeData,
      theme: 'grid',
      headStyles: { fillColor: [59, 130, 246] }, // Blue-500
    });

    doc.save(`${assessment.fullName.replace(/\s+/g, '_')}_Career_Report.pdf`);
    toast.success("Report downloaded successfully!");
  };

  useEffect(() => {
    async function fetchData() {
      if (!user) {
        const localAssessment = localStorage.getItem("assessmentData");
        const localQuiz = localStorage.getItem("quizData");
        const localResult = localStorage.getItem("resultData");

        if (localAssessment) setAssessment(JSON.parse(localAssessment) as AssessmentData);
        if (localQuiz) setQuiz(JSON.parse(localQuiz) as QuizData);
        if (localResult) setResult(JSON.parse(localResult) as CareerResultData);
        setLoading(false);
        return;
      }
      try {
        const assessmentPath = `assessments/${user.uid}`;
        const quizPath = `quizzes/${user.uid}`;
        const resultPath = `results/${user.uid}`;

        const [assessmentSnap, quizSnap, resultSnap] = await Promise.all([
          getDoc(doc(db, "assessments", user.uid)).catch(e => handleFirestoreError(e, OperationType.GET, assessmentPath)),
          getDoc(doc(db, "quizzes", user.uid)).catch(e => handleFirestoreError(e, OperationType.GET, quizPath)),
          getDoc(doc(db, "results", user.uid)).catch(e => handleFirestoreError(e, OperationType.GET, resultPath)),
        ]);

        if (assessmentSnap && assessmentSnap.exists()) setAssessment(assessmentSnap.data() as AssessmentData);
        if (quizSnap && quizSnap.exists()) setQuiz(quizSnap.data() as QuizData);
        if (resultSnap && resultSnap.exists()) setResult(resultSnap.data() as CareerResultData);
      } catch (error) {
        console.error("Result Fetch Error:", error);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [user]);

  const handleAnalyze = async () => {
    if (!assessment || !quiz) return;
    setAnalyzing(true);
    const toastId = toast.loading("Analyzing your career pathway with AI...");
    try {
      const response = await fetch(`${API_BASE_URL}/api/analyze-career`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assessment, quiz }),
      });

      if (!response.ok) throw new Error("Analysis failed");

      const data = await response.json();
      const normalizedData = {
        ...data,
        colleges: Array.isArray(data?.colleges)
          ? data.colleges.map((college: any) => ({
              name: college?.name || "Recommended College",
              location: college?.location || "India",
              type: college?.type || "Top Institution",
            }))
          : [],
      };
      const finalResult: CareerResultData = {
        ...normalizedData,
        userId: user?.uid || quiz.userId || "local-user",
        generatedAt: new Date().toISOString(),
      };

      localStorage.setItem("resultData", JSON.stringify(finalResult));
      if (user) {
        await setDoc(doc(db, "results", user.uid), finalResult);
      }
      setResult(finalResult);
      toast.success("AI analysis complete!", { id: toastId });
    } catch (error: unknown) {
      console.error("Analysis Error:", error);
      const fallback = generateCareerFallback(assessment, quiz);
      const finalResult: CareerResultData = {
        ...fallback,
        userId: user?.uid || quiz.userId || "local-user",
        generatedAt: new Date().toISOString(),
      };

      localStorage.setItem("resultData", JSON.stringify(finalResult));
      if (user) {
        await setDoc(doc(db, "results", user.uid), finalResult);
      }
      setResult(finalResult);
      toast.success("AI service unavailable. Generated professional fallback analysis.", { id: toastId });
    } finally {
      setAnalyzing(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-orange-500" />
      </div>
    );
  }

  if (!assessment || !quiz) {
    return (
      <div className="max-w-2xl mx-auto py-24 text-center">
        <AlertCircle className="h-16 w-16 text-yellow-500 mx-auto mb-6" />
        <h2 className="text-3xl font-bold mb-4">Incomplete Data</h2>
        <p className="text-gray-400 mb-8">
          Please complete both the Academic Assessment and the Aptitude Quiz to see your results.
        </p>
        <div className="flex justify-center gap-4">
          {!assessment && (
            <a href="/assessment" className="rounded-full bg-orange-500 px-8 py-3 font-bold text-white">
              Complete Assessment
            </a>
          )}
          {!quiz && (
            <a href="/quiz" className="rounded-full bg-white px-8 py-3 font-bold text-black">
              Take Quiz
            </a>
          )}
        </div>
      </div>
    );
  }

  const marksData = [
    ...Object.entries(assessment.marks11).map(([sub, score]) => ({ name: `${sub} (11th)`, score, type: "11th" })),
    ...Object.entries(assessment.marks12).map(([sub, score]) => ({ name: `${sub} (12th)`, score, type: "12th" })),
  ];

  return (
    <div className="max-w-6xl mx-auto py-12">
      <div className="mb-12 flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
        <div>
          <h1 className="text-4xl font-bold mb-2">Your Career Analysis</h1>
          <p className="text-gray-400">Based on your academic performance and aptitude.</p>
        </div>
        <div className="flex flex-wrap gap-4">
          {result && (
            <button
              onClick={downloadPDF}
              className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-8 py-4 font-bold text-white transition-all hover:bg-white/10"
            >
              Download Report (PDF)
            </button>
          )}
          {!result && (
            <button
              onClick={handleAnalyze}
              disabled={analyzing}
              className="flex items-center gap-2 rounded-full bg-orange-500 px-10 py-4 text-lg font-bold text-white transition-all hover:bg-orange-600 disabled:opacity-50"
            >
              {analyzing ? <Loader2 className="h-5 w-5 animate-spin" /> : <Sparkles className="h-5 w-5" />}
              Generate AI Analysis
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Summary & Charts */}
        <div className="lg:col-span-1 space-y-8">
          <div className="rounded-3xl border border-white/10 bg-white/5 p-8">
            <h3 className="text-xl font-bold mb-6 flex items-center gap-2">
              <Trophy className="h-5 w-5 text-orange-500" />
              Quiz Performance
            </h3>
            <div className="flex items-center justify-center py-6">
              <div className="relative h-40 w-40 flex items-center justify-center rounded-full border-8 border-white/5">
                <div className="text-center">
                  <span className="text-4xl font-bold text-orange-500">{quiz.score}</span>
                  <span className="text-gray-500 text-sm block">/ 100</span>
                </div>
                <svg className="absolute inset-0 h-full w-full -rotate-90">
                  <circle
                    cx="80"
                    cy="80"
                    r="72"
                    fill="transparent"
                    stroke="currentColor"
                    strokeWidth="8"
                    strokeDasharray={452}
                    strokeDashoffset={452 - (452 * quiz.score) / 100}
                    className="text-orange-500"
                  />
                </svg>
              </div>
            </div>
            <p className="text-center text-sm text-gray-400">Aptitude Score</p>
          </div>

          <div className="rounded-3xl border border-white/10 bg-white/5 p-8">
            <h3 className="text-xl font-bold mb-6">Academic Summary</h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={marksData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#333" horizontal={false} />
                  <XAxis type="number" hide />
                  <YAxis dataKey="name" type="category" width={100} tick={{ fill: "#999", fontSize: 10 }} />
                  <Tooltip
                    contentStyle={{ backgroundColor: "#111", border: "1px solid #333", borderRadius: "12px" }}
                    itemStyle={{ color: "#f97316" }}
                  />
                  <Bar dataKey="score" radius={[0, 4, 4, 0]}>
                    {marksData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.type === "11th" ? "#3b82f6" : "#a855f7"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Right Column: AI Results */}
        <div className="lg:col-span-2 space-y-8">
          {result ? (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-8"
            >
              {/* Best Career */}
              <div className="rounded-[2.5rem] border border-orange-500/30 bg-gradient-to-br from-orange-500/10 to-transparent p-12">
                <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-orange-500 px-4 py-1 text-sm font-bold text-white">
                  BEST RECOMMENDATION
                </div>
                <h2 className="text-5xl font-extrabold mb-6 tracking-tight">{result.bestCareer}</h2>
                <div className="prose prose-invert max-w-none text-gray-400 leading-relaxed">
                  <ReactMarkdown>{result.analysis}</ReactMarkdown>
                </div>
              </div>

              {/* Alternative Careers */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {result.alternativeCareers.map((career, i) => (
                  <div key={i} className="rounded-3xl border border-white/10 bg-white/5 p-8">
                    <h4 className="text-sm font-bold text-gray-500 mb-2 uppercase tracking-widest">Alternative Path {i + 1}</h4>
                    <h3 className="text-2xl font-bold text-white">{career}</h3>
                  </div>
                ))}
              </div>

              {/* Colleges */}
              <div className="rounded-3xl border border-white/10 bg-white/5 p-8">
                <h3 className="text-2xl font-bold mb-8 flex items-center gap-2">
                  <GraduationCap className="h-6 w-6 text-orange-500" />
                  Top Recommended Colleges (India)
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {result.colleges.map((college, i) => (
                    <div key={i} className="flex items-center gap-4 rounded-2xl border border-white/5 bg-white/5 p-6 transition-colors hover:bg-white/10">
                      <div className="h-12 w-12 rounded-xl bg-orange-500/20 flex items-center justify-center text-orange-500">
                        <MapPin className="h-6 w-6" />
                      </div>
                      <div>
                        <h4 className="font-bold text-white">{college.name}</h4>
                        <p className="text-sm text-gray-400">{college.location} • {college.type}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center rounded-[2.5rem] border border-white/10 bg-white/5 p-12 text-center">
              <Sparkles className="h-16 w-16 text-gray-600 mb-6" />
              <h3 className="text-2xl font-bold mb-4">AI Analysis Pending</h3>
              <p className="text-gray-400 max-w-md">
                Click the button above to generate your personalized career pathway analysis using our advanced AI models.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
