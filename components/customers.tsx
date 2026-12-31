import Link from "next/link";
export const Desk = ({ back, children }: { back?: boolean; children: React.ReactNode }) => <><header className="top"><div><Link className="brand" href="/customers">ProviderReady customers</Link><Link href={back ? "/customers" : "/"}>{back ? "All customers" : "Back to the app"}</Link></div></header><main>{children}</main></>;
