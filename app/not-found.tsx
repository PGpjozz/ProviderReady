import Link from "next/link";
export const metadata = { title: "Not found" };
export default function NotFound() { return <main><div className="narrow"><section className="card"><h1>This page is not here</h1><p>It was removed, or your role doesn’t include it. The owner of your provider can change your role.</p><div><Link className="btn main" href="/">Go to Home</Link></div></section></div></main>; }
