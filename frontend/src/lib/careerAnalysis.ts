import type { AssessmentData, CareerResultData, QuizData } from "../types";

type CareerRule = {
  key: string;
  label: string;
  subjects: Array<keyof AssessmentData["marks12"]>;
  baseColleges: CareerResultData["colleges"];
  alternatives: string[];
  why: string;
};

const CAREER_RULES: CareerRule[] = [
  {
    key: "engineering",
    label: "Engineering",
    subjects: ["mathematics", "physics", "computerScience"],
    alternatives: ["Data Science", "Electronics & Communication"],
    why: "Strong mathematics and technical indicators align with engineering pathways.",
    baseColleges: [
      { name: "IIT Madras", location: "Chennai", type: "Government" },
      { name: "NIT Trichy", location: "Tiruchirappalli", type: "Government" },
      { name: "PSG College of Technology", location: "Coimbatore", type: "Private" },
    ],
  },
  {
    key: "medicine",
    label: "Medical & Life Sciences",
    subjects: ["biology", "chemistry", "physics"],
    alternatives: ["Biotechnology", "Pharmacy"],
    why: "Biology and chemistry performance suggests success in medical and life-science careers.",
    baseColleges: [
      { name: "Madras Medical College", location: "Chennai", type: "Government" },
      { name: "CMC Vellore", location: "Vellore", type: "Private" },
      { name: "JIPMER", location: "Puducherry", type: "Government" },
    ],
  },
  {
    key: "commerce",
    label: "Commerce & Management",
    subjects: ["mathematics", "english", "tamil"],
    alternatives: ["Chartered Accountancy", "Business Analytics"],
    why: "Language and quantitative balance fits commerce, finance, and management tracks.",
    baseColleges: [
      { name: "Loyola College", location: "Chennai", type: "Autonomous" },
      { name: "Madras Christian College", location: "Chennai", type: "Autonomous" },
      { name: "SRM Institute", location: "Chennai", type: "Private" },
    ],
  },
];

function averageOfSubjects(
  marks11: AssessmentData["marks11"],
  marks12: AssessmentData["marks12"],
  subjects: Array<keyof AssessmentData["marks12"]>
) {
  const total = subjects.reduce((sum, subject) => sum + (marks11[subject] || 0) + (marks12[subject] || 0), 0);
  const count = subjects.length * 2;
  return count ? total / count : 0;
}

export function generateCareerFallback(assessment: AssessmentData, quiz: QuizData): Omit<CareerResultData, "userId" | "generatedAt"> {
  const scoredRules = CAREER_RULES.map((rule) => ({
    rule,
    score: averageOfSubjects(assessment.marks11, assessment.marks12, rule.subjects),
  })).sort((a, b) => b.score - a.score);

  const top = scoredRules[0];
  const second = scoredRules[1];
  const quizScore = quiz.score;

  const confidenceBand =
    quizScore >= 80 ? "high" : quizScore >= 60 ? "moderate" : "developing";

  const analysis = [
    `Primary recommendation: ${top.rule.label}.`,
    `Reason: ${top.rule.why}`,
    `11th/12th performance in key subjects for this path is ${top.score.toFixed(1)} average.`,
    `Aptitude score is ${quizScore}/100, indicating ${confidenceBand} readiness.`,
    `Suggested next step: build one project and shortlist colleges aligned to ${top.rule.label}.`,
  ].join(" ");

  const alternatives = Array.from(
    new Set([...(top.rule.alternatives || []), second?.rule?.label || "General Sciences"])
  ).slice(0, 3);

  return {
    bestCareer: top.rule.label,
    alternativeCareers: alternatives,
    analysis,
    colleges: top.rule.baseColleges,
  };
}
