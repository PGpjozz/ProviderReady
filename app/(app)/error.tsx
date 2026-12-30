"use client";
export default function Failed({ reset }: { reset: () => void }) { return <section className="card"><h1>This page didn’t load</h1><p>Your saved work is safe. Check your connection and try again.</p><div><button className="btn main" onClick={reset}>Try again</button></div></section>; }
