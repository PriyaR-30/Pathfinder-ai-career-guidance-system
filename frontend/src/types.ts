export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  createdAt: string;
}

export interface Marks {
  [subject: string]: number;
}

export type CoreSubjectKey =
  | "tamil"
  | "english"
  | "mathematics"
  | "physics"
  | "chemistry"
  | "biology"
  | "computerScience";

export type AcademicMarks = Record<CoreSubjectKey, number>;

export interface AssessmentData {
  userId: string;
  fullName: string;
  skills: string[];
  interests: string;
  favouriteSubjects: string;
  marks11: AcademicMarks;
  marks12: AcademicMarks;
  marksheet11Url?: string;
  marksheet12Url?: string;
  marksheet11Processing?: {
    extracted: boolean;
    confidence: number;
    warnings: string[];
  };
  marksheet12Processing?: {
    extracted: boolean;
    confidence: number;
    warnings: string[];
  };
  updatedAt: string;
}

export interface QuizAnswer {
  questionId: number;
  selectedOption: number;
  score: number;
}

export interface QuizData {
  userId: string;
  answers: QuizAnswer[];
  score: number;
  completedAt: string;
}

export interface CollegeRecommendation {
  name: string;
  location: string;
  type: string;
}

export interface CareerResultData {
  userId: string;
  bestCareer: string;
  alternativeCareers: string[];
  colleges: CollegeRecommendation[];
  analysis: string;
  generatedAt: string;
}

export interface QuizQuestion {
  id: number;
  question: string;
  options: string[];
  scores: number[];
}
