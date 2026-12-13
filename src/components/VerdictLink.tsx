import Link from "next/link";
import { VERDICT_TONE } from "@/components/ReportView";
import { toAgentView } from "@/lib/agentView";
import { DEFAULT_CHAIN, getChain } from "@/lib/chains";
import { getReport } from "@/lib/reportCache";

const STATE_LABEL = { dead: "Dead", dying: "Dying", too_new: "Too new", alive: "" } as const;

/**
 * One token's answer as a link to its report, streamed in once the report is built.
 * Used by the obituary (always dead tokens, cause only) and the wallet check (any token).
 */
export async function VerdictLink({ mint, withState = false, long = false }: { mint: string; withState?: boolean; long?: boolean }) {
  const report = await getReport(getChain(DEFAULT_CHAIN)!, mint, { long });
  if ("error" in report) return <span className="faint">Report unavailable</span>;
  const v = toAgentView(report);
  if (withState && v.state === "alive" && v.health) {
    const watch = v.health.watch;
    return (
      <Link href={`/token/${mint}`} className="ob-cause" data-tone={watch ? "warn" : "good"}>
        {watch ? `${watch} of ${v.health.known} checks on Watch` : `All ${v.health.known} known checks clear`}
      </Link>
    );
  }
  const tone = VERDICT_TONE[report.verdict.cls];
  const label = withState ? STATE_LABEL[v.state] : "";
  return (
    <Link href={`/token/${mint}`} className="ob-cause" data-tone={tone === "neutral" ? undefined : tone}>
      {label ? `${label}: ` : ""}
      {report.verdict.headline}
    </Link>
  );
}
