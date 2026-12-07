import { Header } from "@/components/Chrome";
import { ReportSkeleton } from "@/components/ReportSkeleton";

/** Shown the instant a report is requested, before the server has answered at all. */
export default function Loading() {
  return (
    <>
      <Header search="always" />
      <main>
        <ReportSkeleton />
      </main>
    </>
  );
}
