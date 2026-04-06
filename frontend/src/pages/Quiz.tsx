import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { Loader2, ArrowRight, ArrowLeft, CheckCircle2 } from "lucide-react";
import { useAuthState } from "react-firebase-hooks/auth";
import { doc, setDoc } from "firebase/firestore";
import { auth, db } from "../lib/firebase";
import { handleFirestoreError, OperationType } from "../lib/errorHandlers";
import type { QuizData, QuizQuestion } from "../types";

const QUESTIONS: QuizQuestion[] = [
  {
    id: 1,
    question: "How comfortable are you with solving mathematical or logical problems?",
    options: ["Very comfortable", "Mostly comfortable", "Sometimes", "Not comfortable"],
    scores: [5, 4, 2, 1],
  },
  {
    id: 2,
    question: "When working on a project, what role do you naturally prefer?",
    options: ["Planning and analysis", "Building and execution", "Creativity and ideas", "Coordination and support"],
    scores: [5, 4, 5, 3],
  },
  {
    id: 3,
    question: "How interested are you in technology and digital tools?",
    options: ["Extremely interested", "Interested", "Neutral", "Not interested"],
    scores: [5, 4, 2, 1],
  },
  {
    id: 4,
    question: "How do you feel about public speaking or presenting ideas?",
    options: ["I enjoy it", "I can do it when needed", "I avoid it", "I am very uncomfortable"],
    scores: [5, 4, 2, 1],
  },
  {
    id: 5,
    question: "Which type of problems do you enjoy most?",
    options: ["Data and analytical", "Design and creative", "People and communication", "Operations and process"],
    scores: [5, 5, 4, 4],
  },
  {
    id: 6,
    question: "How consistent are you with deadlines and task completion?",
    options: ["Always consistent", "Usually consistent", "Sometimes", "Rarely"],
    scores: [5, 4, 2, 1],
  },
  {
    id: 7,
    question: "How much do you like learning new skills independently?",
    options: ["I love self-learning", "I like it", "Only if required", "I prefer not to"],
    scores: [5, 4, 2, 1],
  },
  {
    id: 8,
    question: "What kind of work environment motivates you the most?",
    options: ["Fast-paced and challenging", "Structured and predictable", "Collaborative and social", "Flexible and independent"],
    scores: [5, 4, 4, 5],
  },
  {
    id: 9,
    question: "How interested are you in leadership responsibilities?",
    options: ["Very interested", "Interested", "Not sure", "Not interested"],
    scores: [5, 4, 2, 1],
  },
  {
    id: 10,
    question: "How confident are you in making career decisions based on data and feedback?",
    options: ["Very confident", "Confident", "Somewhat confident", "Not confident"],
    scores: [5, 4, 2, 1],
  },
];

export default function Quiz() {
  const navigate = useNavigate();
  const [user] = useAuthState(auth);

  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [selectedOptions, setSelectedOptions] = useState<(number | null)[]>(Array(QUESTIONS.length).fill(null));
  const [submitting, setSubmitting] = useState(false);

  const answeredCount = useMemo(
    () => selectedOptions.filter((optionIndex) => optionIndex !== null).length,
    [selectedOptions]
  );

  const progress = (answeredCount / QUESTIONS.length) * 100;
  const selectedOption = selectedOptions[currentQuestion];

  const handleOptionSelect = (optionIndex: number) => {
    const next = [...selectedOptions];
    next[currentQuestion] = optionIndex;
    setSelectedOptions(next);
  };

  const handleNext = () => {
    if (currentQuestion < QUESTIONS.length - 1) {
      setCurrentQuestion((prev) => prev + 1);
    }
  };

  const handleBack = () => {
    if (currentQuestion > 0) {
      setCurrentQuestion((prev) => prev - 1);
    }
  };

  const handleSubmit = async () => {
    if (selectedOptions.some((optionIndex) => optionIndex === null)) {
      alert("Please answer all 10 questions before submitting.");
      return;
    }

    setSubmitting(true);

    try {
      const answers = selectedOptions.map((optionIndex, index) => {
        const safeOptionIndex = optionIndex as number;
        return {
          questionId: QUESTIONS[index].id,
          selectedOption: safeOptionIndex,
          score: QUESTIONS[index].scores[safeOptionIndex],
        };
      });

      const totalScore = answers.reduce((sum, answer) => sum + answer.score, 0);
      const maxScore = QUESTIONS.length * 5;
      const normalizedScore = Math.round((totalScore / maxScore) * 100);

      const localUser = (() => {
        try {
          return JSON.parse(localStorage.getItem("user") || "null") as { email?: string } | null;
        } catch {
          return null;
        }
      })();

      const quizPayload: QuizData = {
        userId: user?.uid || localUser?.email || "local-user",
        answers,
        score: normalizedScore,
        completedAt: new Date().toISOString(),
      };

      localStorage.setItem("quizData", JSON.stringify(quizPayload));

      if (user) {
        await setDoc(doc(db, "quizzes", user.uid), quizPayload).catch((error) =>
          handleFirestoreError(error, OperationType.WRITE, `quizzes/${user.uid}`)
        );
      }

      alert("Quiz submitted successfully.");
      navigate("/result");
    } catch (error) {
      console.error(error);
      alert("Error submitting quiz. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl py-12">
      <div className="mb-8 rounded-3xl border border-white/10 bg-white/5 p-8">
        <div className="mb-4 flex items-center justify-between">
          <h1 className="text-3xl font-bold">Career Aptitude Quiz</h1>
          <span className="rounded-full bg-orange-500/20 px-3 py-1 text-sm font-semibold text-orange-400">
            {answeredCount}/{QUESTIONS.length} Answered
          </span>
        </div>

        <p className="mb-4 text-gray-400">
          Question {currentQuestion + 1} of {QUESTIONS.length}
        </p>

        <div className="mb-2 h-2 overflow-hidden rounded-full bg-zinc-800">
          <div
            style={{ width: `${progress}%` }}
            className="h-2 rounded-full bg-orange-500 transition-all duration-300"
          />
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={currentQuestion}
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -24 }}
          transition={{ duration: 0.2 }}
          className="rounded-3xl border border-white/10 bg-white/5 p-8"
        >
          <h2 className="mb-6 text-xl font-semibold">{QUESTIONS[currentQuestion].question}</h2>

          <div className="space-y-3">
            {QUESTIONS[currentQuestion].options.map((option, index) => {
              const isSelected = selectedOption === index;
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => handleOptionSelect(index)}
                  className={`w-full rounded-xl border px-4 py-3 text-left transition-all ${
                    isSelected
                      ? "border-orange-500 bg-orange-500/10 text-white"
                      : "border-white/10 bg-black/30 text-zinc-200 hover:border-zinc-500"
                  }`}
                >
                  <span className="mr-3 inline-flex h-6 w-6 items-center justify-center rounded-full border border-current text-xs">
                    {String.fromCharCode(65 + index)}
                  </span>
                  {option}
                </button>
              );
            })}
          </div>
        </motion.div>
      </AnimatePresence>

      <div className="mt-6 flex items-center justify-between">
        <button
          type="button"
          disabled={currentQuestion === 0 || submitting}
          onClick={handleBack}
          className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-4 py-2 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>

        {currentQuestion === QUESTIONS.length - 1 ? (
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-5 py-2 font-semibold text-white hover:bg-orange-600 disabled:opacity-60"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
            Submit Quiz
          </button>
        ) : (
          <button
            type="button"
            onClick={handleNext}
            disabled={selectedOption === null || submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2 font-semibold text-black hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Next
            <ArrowRight className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
