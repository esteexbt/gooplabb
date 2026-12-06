import { AddressForm } from "@/components/AddressForm";
import { Header } from "@/components/Chrome";
import { ReportSkeleton } from "@/components/ReportSkeleton";

/** Shown the instant a report is requested, before the server has answered at all. */
export default function Loading() {
  return (
    <>
      <Header>
        <div style={{ flex: "0 1 400px", marginLeft: "auto" }}>
          <AddressForm compact />
        </div>
      </Header>
      <main>
        <ReportSkeleton />
      </main>
    </>
  );
}
