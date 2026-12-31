import { Contact, Paper } from "@/components/paper";
export const metadata = { title: "Terms" };
export const dynamic = "force-dynamic";
export default function Page() {
  return <Paper title="Terms of use">
    <p>These terms are between Pjozz Technologies (“we”) and the training provider that uses ProviderReady, including its staff (“you”).</p>
    <h2>1. The service</h2><p>ProviderReady helps you prepare QCTO enrolment files and keep training records. During the pilot it is free. We will tell you the price before we charge anything, and you can stop then.</p>
    <h2>2. What we do not promise</h2><p>We are not the QCTO and are not linked to it. The app checks your information against rules the QCTO has published, but the QCTO decides what it accepts and can change its rules. You stay responsible for checking each file, sending it and meeting your deadlines.</p>
    <h2>3. Your part</h2><ul><li>Enter true information, and only information you may lawfully collect.</li><li>Tell learners and mentors how their information is used, and get consent where the law needs it.</li><li>Give each person their own account and the right role, and remove people who leave.</li><li>Keep passwords and signing links safe, and tell us quickly if you think someone got in.</li></ul>
    <h2>4. Learner information</h2><p>You are the responsible party under POPIA and we are your operator. We:</p><ul><li>use the records only to provide the service, on your instructions, unless the law requires otherwise</li><li>keep them confidential and take reasonable technical and organisational steps to protect them</li><li>tell you as soon as we have reasonable grounds to believe someone got unauthorised access</li><li>use Vercel and Neon to host the records in Germany, and tell you before we add or change a company that stores them</li><li>help you answer requests from learners and the Information Regulator</li></ul><p>You agree that the records are stored in Germany.</p>
    <h2>5. Your records are yours</h2><p>An owner can download everything, or delete the provider, at any time. Keep your own copy of anything the QCTO or a funder may ask for later.</p>
    <h2>6. Fair use</h2><p>Do not try to reach another provider’s records, overload the service or use it to break the law. We may pause an account that does, and will tell you why.</p>
    <h2>7. Problems and liability</h2><p>We work to keep the service running but it may sometimes be unavailable. As far as the law allows, we are not liable for indirect loss, such as a rejected file or a missed deadline. Nothing here limits rights you have under South African law that cannot be limited.</p>
    <h2>8. Ending and changes</h2><p>You can stop at any time. We may end the service with at least 30 days’ notice so you can download your records. If these terms change, the app asks you to agree again.</p>
    <h2>9. Law and contact</h2><p>South African law applies. For questions, contact <Contact />.</p>
  </Paper>;
}
