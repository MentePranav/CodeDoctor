import { IDEContainer } from "@/components/editor";
import { APP_CONFIG } from "@/config/constants";

export const metadata = {
  title: `${APP_CONFIG.name} — Online C Compiler`,
  description:
    "Fast, distraction-free online compiler for C with optional pedagogical AI diagnosis and progressive hints.",
};

export default function HomePage() {
  return (
    <main className="flex-1 flex flex-col items-center justify-start p-3 sm:p-6 max-w-7xl mx-auto w-full">
      <IDEContainer initialMode="compiler" />
    </main>
  );
}
