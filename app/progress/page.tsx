import { PersonalizedLearningPathView } from "@/components/learning/PersonalizedLearningPathView";
import { StudentKnowledgeView } from "@/components/learning/StudentKnowledgeView";

export default function ProgressPage() {
  return (
    <div className="p-6 sm:p-8 max-w-6xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">Student Progress & Learning Path</h1>
        <p className="text-slate-400 text-sm mt-1">
          Deterministic, prerequisite-aware recommendations and evidence-based concept mastery tracking.
        </p>
      </div>

      {/* 1. Personalized Next Focus */}
      <PersonalizedLearningPathView />

      {/* 2. Comprehensive Curriculum Knowledge Model */}
      <div className="pt-4 border-t border-slate-800/80">
        <StudentKnowledgeView />
      </div>
    </div>
  );
}
