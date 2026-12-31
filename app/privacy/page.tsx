import { Contact, Paper } from "@/components/paper";
import { emailOn } from "@/server/email";
export const metadata = { title: "Privacy notice" };
export const dynamic = "force-dynamic";
export default function Page() {
  return <Paper title="Privacy notice">
    <p>ProviderReady is run by Pjozz Technologies in South Africa. This notice explains what happens to personal information in the app, under the Protection of Personal Information Act (POPIA).</p>
    <h2>Who is responsible</h2>
    <p>For learner, mentor and training records, your training provider is the responsible party. It decides what to collect and why. Pjozz Technologies is its operator and stores the records only on its instructions. For your own sign-in account, Pjozz Technologies is the responsible party.</p>
    <h2>What is stored</h2>
    <ul><li><b>Staff:</b> name, email address, a scrambled password, sign-in times, internet address and device type, and a history of changes made in the app.</li>
      <li><b>Learners:</b> the details the QCTO asks for, such as names, ID number, birth date, contact details, addresses, language, population group, gender and disability status. Also attendance, signatures, results, logbooks and uploaded documents.</li>
      <li><b>Workplace mentors:</b> name, signature and comments.</li></ul>
    <p>Population group and disability status are special personal information. A provider may enter them only when the law allows it, and needs a parent or guardian’s consent, or another lawful ground, for learners under 18.</p>
    <h2>What it is used for</h2>
    <p>To prepare QCTO enrolment files, keep training and attendance records, prepare for monitoring visits, send reminders and keep the app secure. We do not sell it or use it for advertising.</p>
    <h2>Where it is stored</h2>
    <p>The app runs on Vercel and its database is with Neon, both in Frankfurt, Germany. That means the information leaves South Africa. Germany applies the European Union’s data protection law.{emailOn() && " Emails are sent through Resend, a company in the United States, which receives the recipient’s address and the text of the message."}</p>
    <h2>Who can see it</h2>
    <p>Staff of the provider, according to the role the owner gave them. A mentor sees only the entries behind the link sent to them. Pjozz Technologies looks at records only to fix a problem or when the law requires it. It does see each provider’s owners, and how many learners, groups and staff the provider has. The provider sends files to the QCTO itself.</p>
    <h2>How long it is kept</h2>
    <p>Until the provider deletes it. An owner can download everything, or delete the provider and all its records, in Settings. After that we keep only the provider’s name and its payment records for our own accounts. Database backups can hold deleted records for up to 7 more days.</p>
    <h2>How it is protected</h2>
    <p>Connections are encrypted. The database keeps each provider’s records apart. Staff can turn on two-step sign-in. If there is a security breach, we tell the affected provider as soon as we have reasonable grounds to believe it happened, so that it can inform the Information Regulator and the people affected.</p>
    <h2>Your rights</h2>
    <p>You can ask to see, correct or delete your information, or object to its use. Learners and mentors should ask their training provider first. For your own account, contact <Contact />. You can also complain to the <a href="https://inforegulator.org.za">Information Regulator</a>.</p>
    <h2>Cookies</h2><p>The app uses only the cookies it needs to keep you signed in and remember which provider you opened. Registers taken without a connection wait on your phone until they are sent.</p>
  </Paper>;
}
