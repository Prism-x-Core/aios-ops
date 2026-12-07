import { OpsShell } from "@/components/ops/OpsShell";

export default function OpsGroupLayout({ children }: { children: React.ReactNode }) {
  return <OpsShell>{children}</OpsShell>;
}
