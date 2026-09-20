import { StudentKnowledgeView } from "@/components/learning/StudentKnowledgeView";

export default function ProgressPage() {
  return (
    <div className="p-6 sm:p-8 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">Student Knowledge Model</h1>
        <p className="text-slate-400 text-sm mt-1">
          Deterministic, evidence-based mastery tracking across curriculum programming concepts.
        </p>
      </div>

      <StudentKnowledgeView />
    </div>
  );
}
