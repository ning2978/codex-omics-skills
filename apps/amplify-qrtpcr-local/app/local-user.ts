import { headers } from "next/headers";

export async function getLocalUser() {
  const secret = process.env.QRT_PCR_SERVER_SECRET;
  const incoming = await headers();
  if (!secret || incoming.get("x-qrtpcr-local-server") !== secret) return null;
  return { userId: "local-owner", displayName: "本机用户" };
}
