import { useAuthState } from "react-firebase-hooks/auth";
import { auth, db } from "../lib/firebase";
import { doc, getDoc } from "firebase/firestore";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { CheckCircle2, Circle, GraduationCap, LayoutDashboard, ListChecks, Trophy, ArrowRight, Loader2 } from "lucide-react";
import { AssessmentData, QuizData, CareerResultData } from "../types";
import { handleFirestoreError, OperationType } from "../lib/errorHandlers";

export default function Dashboard() {
  const [user] = useAuthState(auth);
  const localUser = (() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "null") as { email?: string } | null;
    } catch {
      return null;
    }
  })();
  const [assessment, setAssessment] = useState<AssessmentData | null>(null);
  const [quiz, setQuiz] = useState<QuizData | null>(null);
  const [result, setResult] = useState<CareerResultData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchData() {
      if (!user) {
        try {
          const localAssessment = localStorage.getItem("assessmentData");
          const localQuiz = localStorage.getItem("quizData");
          const localResult = localStorage.getItem("resultData");
          if (localAssessment) setAssessment(JSON.parse(localAssessment) as AssessmentData);
          if (localQuiz) setQuiz(JSON.parse(localQuiz) as QuizData);
          if (localResult) setResult(JSON.parse(localResult) as CareerResultData);
        } catch (error) {
          console.error("Local Dashboard Data Error:", error);
        }
        setLoading(false);
        return;
      }
      try {
        const [assessmentSnap, quizSnap, resultSnap] = await Promise.all([
          getDoc(doc(db, "assessments", user.uid)).catch(e => handleFirestoreError(e, OperationType.GET, "assessments")),
          getDoc(doc(db, "quizzes", user.uid)).catch(e => handleFirestoreError(e, OperationType.GET, "quizzes")),
          getDoc(doc(db, "results", user.uid)).catch(e => handleFirestoreError(e, OperationType.GET, "results")),
        ]);

        if (assessmentSnap && assessmentSnap.exists()) setAssessment(assessmentSnap.data() as AssessmentData);
        if (quizSnap && quizSnap.exists()) setQuiz(quizSnap.data() as QuizData);
        if (resultSnap && resultSnap.exists()) setResult(resultSnap.data() as CareerResultData);
      } catch (error) {
        console.error("Dashboard Fetch Error:", error);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [user]);

  if (loading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-orange-500" />
      </div>
    );
  }

  const steps = [
    {
      id: "assessment",
      title: "Academic Assessment",
      description: "Enter your 11th & 12th marks, skills, and interests.",
      completed: !!assessment,
      link: "/assessment",
      icon: <GraduationCap className="h-6 w-6" />,
    },
    {
      id: "quiz",
      title: "Aptitude Quiz",
      description: "Take a 20-question quiz to assess your career interests.",
      completed: !!quiz,
      link: "/quiz",
      icon: <ListChecks className="h-6 w-6" />,
    },
    {
      id: "result",
      title: "AI Career Guidance",
      description: "Get your personalized career pathway recommendations.",
      completed: !!result,
      link: "/result",
      icon: <Trophy className="h-6 w-6" />,
      disabled: !assessment || !quiz,
    },
  ];

  const nextStep = steps.find(s => !s.completed);
  const displayName = user?.displayName?.split(" ")[0] || localUser?.email?.split("@")[0] || "Student";

  return (
    <div className="max-w-5xl mx-auto py-12">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-12 flex flex-col md:flex-row justify-between items-start md:items-center gap-6"
      >
        <div>
          <h1 className="text-4xl font-bold mb-2">Welcome, {displayName}!</h1>
          <p className="text-gray-400">Track your progress and discover your ideal career path.</p>
        </div>
        {nextStep && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="rounded-2xl border border-orange-500/50 bg-orange-500/10 px-6 py-3 flex items-center gap-3"
          >
            <div className="h-2 w-2 rounded-full bg-orange-500 animate-pulse" />
            <span className="text-sm font-bold text-orange-500 uppercase tracking-wider">Next Step: {nextStep.title}</span>
          </motion.div>
        )}
      </motion.div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-12">
        {steps.map((step, index) => (
          <motion.div
            key={step.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
            className={cn(
              "relative overflow-hidden rounded-3xl border p-8 transition-all",
              step.completed ? "border-orange-500/30 bg-orange-500/5" : "border-white/10 bg-white/5",
              step.disabled && "opacity-50 grayscale pointer-events-none"
            )}
          >
            <div className="flex justify-between items-start mb-6">
              <div className={cn(
                "h-12 w-12 rounded-2xl flex items-center justify-center",
                step.completed ? "bg-orange-500 text-white" : "bg-white/10 text-gray-400"
              )}>
                {step.icon}
              </div>
              {step.completed ? (
                <CheckCircle2 className="h-6 w-6 text-orange-500" />
              ) : (
                <Circle className="h-6 w-6 text-gray-600" />
              )}
            </div>
            <h3 className="text-xl font-bold mb-2">{step.title}</h3>
            <p className="text-gray-400 text-sm mb-8">{step.description}</p>
            
            <Link
              to={step.link}
              className={cn(
                "flex items-center justify-between w-full rounded-2xl px-6 py-3 font-bold transition-all",
                step.completed 
                  ? "bg-orange-500 text-white hover:bg-orange-600" 
                  : "bg-white text-black hover:bg-gray-100"
              )}
            >
              {step.completed ? "Update" : "Start Now"}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </motion.div>
        ))}
      </div>

      {result && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="rounded-3xl border border-orange-500/30 bg-gradient-to-br from-orange-500/10 to-transparent p-12 text-center"
        >
          <Trophy className="h-16 w-16 text-orange-500 mx-auto mb-6" />
          <h2 className="text-3xl font-bold mb-4">Your Career Result is Ready!</h2>
          <p className="text-gray-400 mb-8 max-w-2xl mx-auto">
            Based on your academic performance and quiz results, we've identified 
            <span className="text-white font-bold"> {result.bestCareer} </span> 
            as your best career pathway.
          </p>
          <Link
            to="/result"
            className="inline-flex items-center gap-2 rounded-full bg-orange-500 px-10 py-4 text-lg font-bold text-white transition-all hover:bg-orange-600 hover:shadow-[0_0_30px_rgba(249,115,22,0.4)]"
          >
            View Full Analysis
            <ArrowRight className="h-5 w-5" />
          </Link>
        </motion.div>
      )}
    </div>
  );
}

function cn(...inputs: any[]) {
  return inputs.filter(Boolean).join(" ");
}
