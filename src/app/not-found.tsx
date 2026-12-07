import Link from "next/link";
import { OpsPageHeader, OpsPanel } from "@/components/ops/PageHeader";

export default function NotFound() {
  return (
    <div className="space-y-4">
      <OpsPageHeader
        eyebrow="HTTP 404"
        title="Ops Route Not Found"
        description="The requested Surface 3 Ops view or resource identifier does not exist."
      />
      <OpsPanel title="Return to Command Center" accent="warn">
        <div className="flex items-center justify-between gap-4">
          <p className="text-xs text-ink-muted">
            Check the route path or jump back to the Platform Overview.
          </p>
          <Link href="/" className="ops-btn-primary">
            Go to Overview
          </Link>
        </div>
      </OpsPanel>
    </div>
  );
}
