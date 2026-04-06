import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, BrainCircuit, GraduationCap, LineChart, Sparkles } from "lucide-react";

export default function Home() {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center sm:py-24">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="max-w-3xl"
      >
        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-orange-500/20 bg-orange-500/10 px-4 py-1.5 text-sm font-medium text-orange-500">
          <Sparkles className="h-4 w-4" />
          AI-Powered Career Guidance
        </div>
        <h1 className="mb-6 text-5xl font-extrabold tracking-tight sm:text-7xl">
          Design Your Future with <span className="bg-gradient-to-r from-orange-400 to-orange-600 bg-clip-text text-transparent">Precision.</span>
        </h1>
        <p className="mb-10 text-lg text-gray-400 sm:text-xl">
          Pathfinder AI analyzes your academic performance, skills, and aptitude to recommend the perfect career pathway tailored just for you.
        </p>
        <div className="flex flex-col items-center justify-center gap-4 sm:flex-row">
          <Link
            to="/login"
            className="group flex items-center gap-2 rounded-full bg-white px-8 py-4 text-lg font-bold text-black transition-all hover:bg-gray-100 hover:shadow-[0_0_30px_rgba(255,255,255,0.2)]"
          >
            Start Your Journey
            <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
          </Link>
          <Link
            to="/dashboard"
            className="rounded-full border border-white/10 bg-white/5 px-8 py-4 text-lg font-bold text-white transition-colors hover:bg-white/10"
          >
            View Demo
          </Link>
        </div>
      </motion.div>

      <div className="mt-24 grid w-full max-w-6xl grid-cols-1 gap-8 sm:grid-cols-3">
        <FeatureCard
          icon={<BrainCircuit className="h-8 w-8 text-orange-500" />}
          title="AI Analysis"
          description="Advanced algorithms process your marks and quiz results to find your true potential."
        />
        <FeatureCard
          icon={<LineChart className="h-8 w-8 text-blue-500" />}
          title="Data-Driven"
          description="Personalized recommendations based on real academic data and industry trends."
        />
        <FeatureCard
          icon={<GraduationCap className="h-8 w-8 text-purple-500" />}
          title="College Matching"
          description="Get suggestions for top Indian colleges that align with your recommended career path."
        />
      </div>
    </div>
  );
}

function FeatureCard({ icon, title, description }: { icon: React.ReactNode; title: string; description: string }) {
  return (
    <motion.div
      whileHover={{ y: -5 }}
      className="group relative overflow-hidden rounded-3xl border border-white/10 bg-white/5 p-8 text-left transition-colors hover:border-orange-500/30"
    >
      <div className="mb-6 inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-black/50 ring-1 ring-white/10 group-hover:ring-orange-500/50">
        {icon}
      </div>
      <h3 className="mb-3 text-xl font-bold text-white">{title}</h3>
      <p className="text-gray-400">{description}</p>
    </motion.div>
  );
}
