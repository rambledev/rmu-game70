import { redirect } from "next/navigation";
import { getSessionUser, homePathFor, isQuickLoginEnabled } from "@/lib/auth";

export default async function RootPage() {
  const user = await getSessionUser();
  // The public site is "/"; /backend itself is the staff entry point.
  if (!user) redirect("/backend/login");
  redirect(user.mustChangePassword && !isQuickLoginEnabled() ? "/backend/change-password" : homePathFor(user));
}
