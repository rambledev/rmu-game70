import { redirect } from "next/navigation";
import { getSessionUser, homePathFor, isQuickLoginEnabled } from "@/lib/auth";

export default async function RootPage() {
  const user = await getSessionUser();
  // the public (no login) gets the live results, streams and medal table
  if (!user) redirect("/live");
  redirect(user.mustChangePassword && !isQuickLoginEnabled() ? "/change-password" : homePathFor(user));
}
