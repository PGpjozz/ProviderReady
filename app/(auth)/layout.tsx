export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <><header className="top"><div><span className="brand">ProviderReady</span></div></header><main><div className="narrow">{children}</div></main></>;
}
