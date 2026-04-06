import { jsPDF } from "jspdf";
import "jspdf-autotable";
import { toast } from "sonner";
import { useAuthState } from "react-firebase-hooks/auth";
import { auth, db } from "../lib/firebase";
import { doc, getDoc } from "firebase/firestore";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { User, Mail, Calendar, FileText, Download, Loader2, Award, BookOpen } from "lucide-react";
import { AssessmentData, UserProfile, CareerResultData } from "../types";
import { handleFirestoreError, OperationType } from "../lib/errorHandlers";

export default function Profile() {
  const [user] = useAuthState(auth);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [assessment, setAssessment] = useState<AssessmentData | null>(null);
  const [result, setResult] = useState<CareerResultData | null>(null);
  const [proofs, setProofs] = useState<{ marksheet11?: { name: string; dataUrl: string }; marksheet12?: { name: string; dataUrl: string } } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchData() {
      if (!user) {
        try {
          const localAssessment = localStorage.getItem("assessmentData");
          const localResult = localStorage.getItem("resultData");
          const localProofs = localStorage.getItem("assessmentProofs");
          if (localAssessment) setAssessment(JSON.parse(localAssessment) as AssessmentData);
          if (localResult) setResult(JSON.parse(localResult) as CareerResultData);
          if (localProofs) setProofs(JSON.parse(localProofs));
        } catch (error) {
          console.error("Local Profile Fetch Error:", error);
        } finally {
          setLoading(false);
        }
        return;
      }
      try {
        const [userSnap, assessmentSnap, resultSnap] = await Promise.all([
          getDoc(doc(db, "users", user.uid)).catch(e => handleFirestoreError(e, OperationType.GET, "users")),
          getDoc(doc(db, "assessments", user.uid)).catch(e => handleFirestoreError(e, OperationType.GET, "assessments")),
          getDoc(doc(db, "results", user.uid)).catch(e => handleFirestoreError(e, OperationType.GET, "results")),
        ]);

        if (userSnap && userSnap.exists()) setProfile(userSnap.data() as UserProfile);
        if (assessmentSnap && assessmentSnap.exists()) setAssessment(assessmentSnap.data() as AssessmentData);
        if (resultSnap && resultSnap.exists()) setResult(resultSnap.data() as CareerResultData);
        const localProofs = localStorage.getItem("assessmentProofs");
        if (localProofs) setProofs(JSON.parse(localProofs));
      } catch (error) {
        console.error("Profile Fetch Error:", error);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [user]);

  const handleDownloadResume = () => {
    if (!assessment || !result) {
      toast.error("Complete assessment and generate results first!");
      return;
    }

    const toastId = toast.loading("Generating your career resume...");
    try {
      const doc = new jsPDF();
      const primaryColor = [249, 115, 22]; // orange-500

      // Header
      doc.setFillColor(primaryColor[0], primaryColor[1], primaryColor[2]);
      doc.rect(0, 0, 210, 40, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(24);
      doc.text(assessment.fullName || user?.displayName || "Career Profile", 20, 25);
      doc.setFontSize(12);
      doc.text(user?.email || assessment.userId || "", 20, 32);

      // Career Recommendation
      doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
      doc.setFontSize(16);
      doc.text("Career Recommendation", 20, 55);
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(14);
      doc.text(result.bestCareer, 20, 65);
      doc.setFontSize(10);
      const analysisLines = doc.splitTextToSize(result.analysis.replace(/[#*]/g, ""), 170);
      doc.text(analysisLines, 20, 75);

      // Academic Performance
      let currentY = 75 + (analysisLines.length * 5) + 15;
      doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
      doc.setFontSize(16);
      doc.text("Academic Performance", 20, currentY);
      
      const marks11 = Object.entries(assessment.marks11).map(([s, m]) => [s, m]);
      const marks12 = Object.entries(assessment.marks12).map(([s, m]) => [s, m]);

      (doc as any).autoTable({
        startY: currentY + 5,
        head: [["Subject", "11th Grade", "12th Grade"]],
        body: marks11.map((m, i) => [m[0], m[1], marks12[i]?.[1] || 0]),
        theme: "striped",
        headStyles: { fillColor: primaryColor },
      });

      // Skills & Interests
      currentY = (doc as any).lastAutoTable.finalY + 15;
      doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
      doc.setFontSize(16);
      doc.text("Skills & Interests", 20, currentY);
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(11);
      doc.text(`Skills: ${assessment.skills.join(", ")}`, 20, currentY + 10);
      doc.text(`Interests: ${assessment.interests}`, 20, currentY + 18);

      // Footer
      doc.setFontSize(8);
      doc.setTextColor(150, 150, 150);
      doc.text("Generated by Pathfinder AI - Career Guidance System", 105, 285, { align: "center" });

      doc.save(`${(assessment.fullName || "User").replace(/\s+/g, "_")}_Career_Resume.pdf`);
      toast.success("Resume downloaded successfully!", { id: toastId });
    } catch (error) {
      console.error("Resume Generation Error:", error);
      toast.error("Failed to generate resume. Please try again.", { id: toastId });
    }
  };

  if (loading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-orange-500" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto py-12">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {/* Profile Info */}
        <div className="md:col-span-1 space-y-6">
          <div className="rounded-3xl border border-white/10 bg-white/5 p-8 text-center">
            <div className="mb-6 flex justify-center">
              {user?.photoURL ? (
                <img src={user.photoURL} alt={user.displayName || ""} className="h-32 w-32 rounded-full border-4 border-orange-500/20 p-1" referrerPolicy="no-referrer" />
              ) : (
                <div className="h-32 w-32 rounded-full bg-white/10 flex items-center justify-center">
                  <User className="h-16 w-16 text-gray-500" />
                </div>
              )}
            </div>
            <h2 className="text-2xl font-bold mb-1">{user?.displayName || assessment?.fullName || "Student"}</h2>
            <p className="text-gray-400 text-sm mb-6">{user?.email || assessment?.userId || "Local Profile"}</p>
            
            <div className="flex flex-col gap-2 text-left">
              <div className="flex items-center gap-3 text-sm text-gray-400">
                <Calendar className="h-4 w-4" />
                Joined {profile?.createdAt ? new Date(profile.createdAt).toLocaleDateString() : "Recently"}
              </div>
              <div className="flex items-center gap-3 text-sm text-gray-400">
                <Mail className="h-4 w-4" />
                {user ? "Verified Account" : "Local Account"}
              </div>
            </div>
          </div>

          <button
            onClick={handleDownloadResume}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-white py-4 font-bold text-black hover:bg-gray-100"
          >
            <Download className="h-5 w-5" />
            Download Resume
          </button>
        </div>

        {/* Details */}
        <div className="md:col-span-2 space-y-8">
          {assessment ? (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-8"
            >
              <div className="rounded-3xl border border-white/10 bg-white/5 p-8">
                <h3 className="text-xl font-bold mb-6 flex items-center gap-2">
                  <Award className="h-5 w-5 text-orange-500" />
                  Skills & Interests
                </h3>
                <div className="flex flex-wrap gap-2 mb-6">
                  {assessment.skills.map((skill) => (
                    <span key={skill} className="rounded-full bg-orange-500/10 border border-orange-500/20 px-4 py-1 text-sm text-orange-500">
                      {skill}
                    </span>
                  ))}
                </div>
                <div className="space-y-4">
                  <div>
                    <h4 className="text-sm font-bold text-gray-500 uppercase tracking-widest mb-1">Interests</h4>
                    <p className="text-gray-300">{assessment.interests}</p>
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-gray-500 uppercase tracking-widest mb-1">Favourite Subjects</h4>
                    <p className="text-gray-300">{assessment.favouriteSubjects}</p>
                  </div>
                </div>
              </div>

              <div className="rounded-3xl border border-white/10 bg-white/5 p-8">
                <h3 className="text-xl font-bold mb-6 flex items-center gap-2">
                  <BookOpen className="h-5 w-5 text-blue-500" />
                  Academic Overview
                </h3>
                <div className="grid grid-cols-2 gap-8">
                  <div>
                    <h4 className="text-sm font-bold text-gray-500 uppercase tracking-widest mb-4">11th Grade</h4>
                    <div className="space-y-2">
                      {Object.entries(assessment.marks11).map(([sub, score]) => (
                        <div key={sub} className="flex justify-between text-sm">
                          <span className="text-gray-400">{sub}</span>
                          <span className="font-bold">{score}</span>
                        </div>
                      ))}
                      <div className="flex justify-between text-sm pt-2 border-t border-white/5 mt-2">
                        <span className="text-blue-500 font-bold">Total</span>
                        <span className="font-bold text-blue-500">
                          {Object.values(assessment.marks11).reduce((a, b) => a + b, 0)}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-gray-500 uppercase tracking-widest mb-4">12th Grade</h4>
                    <div className="space-y-2">
                      {Object.entries(assessment.marks12).map(([sub, score]) => (
                        <div key={sub} className="flex justify-between text-sm">
                          <span className="text-gray-400">{sub}</span>
                          <span className="font-bold">{score}</span>
                        </div>
                      ))}
                      <div className="flex justify-between text-sm pt-2 border-t border-white/5 mt-2">
                        <span className="text-purple-500 font-bold">Total</span>
                        <span className="font-bold text-purple-500">
                          {Object.values(assessment.marks12).reduce((a, b) => a + b, 0)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-3xl border border-white/10 bg-white/5 p-8">
                <h3 className="text-xl font-bold mb-6 flex items-center gap-2">
                  <FileText className="h-5 w-5 text-green-500" />
                  Marksheet Proofs
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-xl border border-white/10 bg-black/20 p-4">
                    <p className="text-sm text-gray-400 mb-2">11th Standard</p>
                    <p className="font-semibold mb-3">{assessment.marksheet11Url || proofs?.marksheet11?.name || "Not Uploaded"}</p>
                    {proofs?.marksheet11?.dataUrl && (
                      <a href={proofs.marksheet11.dataUrl} target="_blank" rel="noreferrer" className="text-sm text-orange-400 underline">
                        View proof
                      </a>
                    )}
                  </div>
                  <div className="rounded-xl border border-white/10 bg-black/20 p-4">
                    <p className="text-sm text-gray-400 mb-2">12th Standard</p>
                    <p className="font-semibold mb-3">{assessment.marksheet12Url || proofs?.marksheet12?.name || "Not Uploaded"}</p>
                    {proofs?.marksheet12?.dataUrl && (
                      <a href={proofs.marksheet12.dataUrl} target="_blank" rel="noreferrer" className="text-sm text-orange-400 underline">
                        View proof
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          ) : (
            <div className="rounded-3xl border border-white/10 bg-white/5 p-12 text-center">
              <FileText className="h-12 w-12 text-gray-600 mx-auto mb-4" />
              <h3 className="text-xl font-bold mb-2">No Assessment Data</h3>
              <p className="text-gray-400 mb-6">Complete your academic assessment to build your profile.</p>
              <a href="/assessment" className="inline-block rounded-full bg-orange-500 px-8 py-3 font-bold text-white">
                Start Assessment
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
