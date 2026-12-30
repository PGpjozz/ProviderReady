import { AuthForm } from "@/components/auth";
export const metadata = { title: "New password" };
export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  return <><h1>Choose a new password</h1><section className="card"><AuthForm mode="reset" token={(await searchParams).token ?? ""} /></section></>;
}
