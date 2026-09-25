import { IDEContainer } from "@/components/editor";
import { APP_CONFIG } from "@/config/constants";

export const metadata = {
  title: `CodeDoctor AI Tutor & Compiler — ${APP_CONFIG.name}`,
  description:
    "AI-assisted debugging and programming learning with Socratic diagnosis, progressive hints, and code health reports.",
};

export default function DoctorWorkbenchPage() {
  return (
    <main className="flex-1 flex flex-col items-center justify-start p-3 sm:p-6 max-w-7xl mx-auto w-full">
      <IDEContainer initialMode="doctor" />
    </main>
  );
}
