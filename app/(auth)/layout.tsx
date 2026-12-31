import { LegalLinks } from "@/components/legal";
import { Icon } from "@/components/icons";
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <div className="door"><div className="pitch"><span className="brand"><img src="/icon.svg" width="28" height="28" alt="" />ProviderReady</span><h2>Correct QCTO files on time, and ready for any monitoring visit</h2>
    <ul>{["Checks every learner before the QCTO does", "Counts the 21 working days for you", "Registers signed on a phone", "One download for a monitoring visit"].map((t) => <li key={t}><Icon name="check" />{t}</li>)}</ul></div><main><div className="narrow">{children}<LegalLinks /></div></main></div>;
}
