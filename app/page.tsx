import { redirect } from "next/navigation";
import { currentUser } from "@/lib/server/session.ts";
import { LoginScreen } from "./_components/login-screen.tsx";

export const dynamic = "force-dynamic";

export default async function Home() {
  const user = await currentUser();
  if (user) redirect(user.role === "teacher" ? "/t" : "/s");
  return <LoginScreen />;
}
