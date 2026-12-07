export const dynamic = "force-dynamic";

/** Public liveness check. Says nothing about keys, plan or usage. */
export function GET() {
  return Response.json({ ok: true });
}
