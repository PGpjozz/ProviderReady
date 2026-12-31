import Link from "next/link";
export const LegalLinks = () => <p className="small soft"><Link href="/privacy">Privacy notice</Link> and <Link href="/terms">terms</Link></p>;
export const Agree = () => <label className="check"><input type="checkbox" name="agree" required /><span>I agree to the <Link href="/terms" target="_blank">terms</Link> and have read the <Link href="/privacy" target="_blank">privacy notice</Link>.</span></label>;
