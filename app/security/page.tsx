import { getSecurityCenterState } from "@/lib/security/status-registry";
import { SecurityCenterView } from "@/components/security/SecurityCenterView";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Security Center — CodeDoctor",
  description:
    "Transparent security verification posture, multi-tenant data isolation, container sandbox boundaries, and environment limitations.",
};

export default function SecurityCenterPage() {
  const initialState = getSecurityCenterState();

  return (
    <div className="p-6 sm:p-8 max-w-6xl mx-auto">
      <SecurityCenterView initialState={initialState} />
    </div>
  );
}
