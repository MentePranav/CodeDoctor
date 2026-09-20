import { PersonalizedLearningPathView } from "@/components/learning/PersonalizedLearningPathView";
import { ProgressAnalyticsView } from "@/components/learning/ProgressAnalyticsView";
import { StudentKnowledgeView } from "@/components/learning/StudentKnowledgeView";

export default function ProgressPage() {
  return (
    <div className="p-6 sm:p-8 max-w-6xl mx-auto space-y-10">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">Learning Analytics & Progress Dashboard</h1>
        <p className="text-slate-400 text-sm mt-1">
          Deterministic problem-solving analytics, historical mastery trajectory, and prerequisite-aware learning paths.
        </p>
      </div>

      {/* 1. Personalized Next Focus */}
      <PersonalizedLearningPathView />

      {/* 2. Progress Tracking & Historical Analytics */}
      <div className="pt-6 border-t border-slate-800/80">
        <ProgressAnalyticsView />
      </div>

      {/* 3. Comprehensive Curriculum Knowledge Model */}
      <div className="pt-6 border-t border-slate-800/80">
        <StudentKnowledgeView />
      </div>
    </div>
  );
}
