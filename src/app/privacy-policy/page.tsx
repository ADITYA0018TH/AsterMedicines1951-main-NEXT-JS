import type { Metadata } from "next";
import { pageMetadata } from "@/lib/pageMetadata";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { registeredOffice } from "@/data/companyLocations";

export const metadata: Metadata = pageMetadata(
    "Privacy Policy",
    "How Aster Medicines Private Limited collects, uses and protects personal data from its website, contact forms and WhatsApp orders.",
    "/privacy-policy"
);

const UPDATED = "10 December 2026";
const CONTACT_EMAIL = "astermedicinespvtltd@gmail.com";
const CONTACT_PHONE = "+91 7909071165";

function Section({ id, title, children }: { id?: string; title: string; children: React.ReactNode }) {
    return (
        <section id={id} className="scroll-mt-32 space-y-3">
            <h2 className="text-xl font-semibold text-foreground">{title}</h2>
            <div className="space-y-3 text-muted-foreground leading-relaxed">{children}</div>
        </section>
    );
}

export default function PrivacyPolicyPage() {
    return (
        <div className="min-h-screen bg-background">
            <Navbar />
            <main className="container mx-auto max-w-3xl px-4 pb-20 pt-32">
                <h1 className="mb-2 text-4xl font-bold">Privacy Policy</h1>
                <p className="mb-10 text-sm text-muted-foreground">Last updated: {UPDATED}</p>

                <div className="space-y-10">
                    <Section title="Who we are">
                        <p>
                            This policy covers astermedicines.com and the business WhatsApp number of Aster Medicines
                            Private Limited (&quot;Aster Medicines&quot;, &quot;we&quot;), registered office: {registeredOffice}.
                            We manufacture and supply pharmaceutical products to distributors, hospitals and medical stores.
                        </p>
                    </Section>

                    <Section title="What we collect">
                        <ul className="list-disc space-y-2 pl-5">
                            <li>
                                <strong>Contact and enquiry forms:</strong> name, email, phone number and the message you send.
                            </li>
                            <li>
                                <strong>Batch &amp; quality check reports:</strong> the details you enter and any photos you upload.
                            </li>
                            <li>
                                <strong>WhatsApp orders:</strong> when you message our business WhatsApp number, we receive your
                                WhatsApp phone number, profile name, the messages, photos and documents you send, and their time.
                                We use these to read and process your order.
                            </li>
                            <li>
                                <strong>Business customers (parties):</strong> business name, contact person, mobile number, city
                                and agreed product rates, kept to price and process orders.
                            </li>
                            <li>
                                <strong>Website visits:</strong> IP address, approximate location (city/region), browser, pages
                                visited and referring site, plus Google Analytics usage statistics.
                            </li>
                            <li>
                                <strong>Admin accounts:</strong> login email and an encrypted password for our staff.
                            </li>
                        </ul>
                    </Section>

                    <Section title="How we use it">
                        <ul className="list-disc space-y-2 pl-5">
                            <li>To answer enquiries and handle product quality reports.</li>
                            <li>To receive, check, approve and dispatch orders, and to reply to you about them on WhatsApp.</li>
                            <li>To keep business records required by law (for example GST and drug-licence records).</li>
                            <li>To understand website traffic and keep the website secure.</li>
                        </ul>
                        <p>We do not sell your personal data and do not use it for advertising.</p>
                    </Section>

                    <Section title="Who we share it with">
                        <p>Only with service providers that run our systems for us, under their own privacy terms:</p>
                        <ul className="list-disc space-y-2 pl-5">
                            <li>Meta Platforms (WhatsApp Business Platform) – to receive and send WhatsApp messages.</li>
                            <li>Vercel (website hosting) and MongoDB Atlas (database).</li>
                            <li>Cloudinary – to store order photos and uploaded images.</li>
                            <li>Google (Analytics, and Gemini AI to read order text and photos into order items).</li>
                            <li>Our email provider, to send replies and internal order summaries.</li>
                        </ul>
                        <p>We may also share data when required by law or by a government authority.</p>
                    </Section>

                    <Section title="How long we keep it">
                        <p>
                            Orders and party records are kept as long as needed for our business and legal record-keeping.
                            Enquiries and website visit logs are kept only as long as they are useful and are deleted
                            periodically. You can ask us to delete your data at any time (see below).
                        </p>
                    </Section>

                    <Section title="Security">
                        <p>
                            Data is sent over HTTPS, admin areas need a login, order photos are stored privately, and access
                            tokens are stored encrypted. No system is completely secure, but we work to protect your data.
                        </p>
                    </Section>

                    <Section id="data-deletion" title="Your choices and data deletion">
                        <p>
                            You can ask us to see, correct or delete the personal data we hold about you, including your
                            WhatsApp messages and order details. To do this, email{" "}
                            <a className="text-primary underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> or
                            send a WhatsApp message to {CONTACT_PHONE} saying &quot;Delete my data&quot;, with the phone number
                            or email it relates to. We will confirm within 30 days. Records we must keep by law (such as
                            invoices) are kept only for that purpose.
                        </p>
                        <p>To stop receiving WhatsApp messages from us, reply &quot;STOP&quot; or block the number.</p>
                    </Section>

                    <Section title="Changes and contact">
                        <p>
                            We may update this policy; the date above shows the latest version. Questions:{" "}
                            <a className="text-primary underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>,{" "}
                            {CONTACT_PHONE}, or write to us at {registeredOffice}.
                        </p>
                    </Section>
                </div>
            </main>
            <Footer />
        </div>
    );
}
