import Link from "next/link";
import { Header } from "@/components/Chrome";
import { GoopMark } from "@/components/GoopMark";

export default function NotFound() {
  return (
    <>
      <Header />
      <main className="state">
        <GoopMark size={72} className="state-mark" />
        <h1>Nothing on file here</h1>
        <p>This page doesn&apos;t exist. Paste a token address on the home page to run a report.</p>
        <Link className="button" href="/">Go to search</Link>
      </main>
    </>
  );
}
