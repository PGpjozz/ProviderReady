import Link from "next/link";
import { nice } from "../core/calendar";
import { TERMS_VERSION } from "../core/terms";
export const Contact = () => { const to = process.env.SUPPORT_EMAIL; return to ? <a href={`mailto:${to}`}>{to}</a> : <>the person at Pjozz Technologies who gave you access</>; };
export const Paper = ({ title, children }: { title: string; children: React.ReactNode }) => <><header className="top"><div><Link className="brand" href="/">ProviderReady</Link></div></header><main><article className="paper"><h1>{title}</h1><p className="soft">Version of {nice(TERMS_VERSION)}</p><p className="warn">Draft for the pilot. A lawyer has not checked this text yet.</p>{children}</article></main></>;
