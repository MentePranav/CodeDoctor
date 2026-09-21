import { IDEContainer } from "@/components/editor";
import { APP_CONFIG } from "@/config/constants";

export const metadata = {
  title: `Code IDE & Debugger — ${APP_CONFIG.name}`,
  description:
    "Write, compile, and run C programs with optional Socratic AI diagnostics and progressive hints.",
};

export default function DoctorWorkbenchPage() {
  return (
    <main className="flex-1 flex flex-col items-center justify-start p-3 sm:p-6 max-w-7xl mx-auto w-full">
      <IDEContainer />
    </main>
  );
}
