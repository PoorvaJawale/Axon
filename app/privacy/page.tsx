import { PageFrame } from "@/components/public/page-frame";
export const metadata = { title: "Privacy | Axon" };
export default function Policy() {
  return (
    <PageFrame
      active="Policy"
      title="Privacy"
      description="What Axon processes and how to contact us about your data."
    >
      <div className="ap-policy">
        <p>Updated 3 December 2026.</p>
        <section>
          <h2>Data processed</h2>
          <p>
            Axon processes account identity, API key hashes, subscription
            references, usage counters, validation decisions and support
            messages. Validation content is sent to OpenAI for semantic
            evaluation. Background jobs temporarily hold content until
            processing or expiry. Do not submit passwords, payment card details,
            access tokens or data you lack permission to share.
          </p>
        </section>
        <section>
          <h2>Providers and storage</h2>
          <p>
            Clerk provides authentication; Vercel hosts the website; Railway
            hosts backend services and PostgreSQL; OpenAI provides semantic
            evaluation; Razorpay processes payments. Sales inquiries are
            delivered through our configured Gmail mailbox. These providers have
            their own data-handling terms. Axon does not collect your card
            details through its own forms.
          </p>
        </section>
        <section>
          <h2>Encrypted operational backups</h2>
          <p>
            Encrypted operational backups may be stored in an owner-controlled
            Google Drive account. Decryption keys are held separately from the
            backup files. Backups can retain older records until their retention
            and rotation steps complete. Before a restored system is activated,
            recorded account-deletion obligations must be reconciled.
          </p>
        </section>
        <section>
          <h2>Model-provider retention</h2>
          <p>
            We disable optional storage of model responses. OpenAI may still
            retain content under its abuse-monitoring rules and applicable
            account settings. This does not provide zero data retention. See{" "}
            <a href="https://developers.openai.com/api/docs/guides/your-data">
              OpenAIâ€™s data controls
            </a>{" "}
            for the providerâ€™s current terms and exceptions.
          </p>
        </section>
        <section>
          <h2>Retention and access</h2>
          <p>
            Standard Free validation history is retained for 7 days and Pro
            history for 30 days. New validation logs record decision metadata
            rather than full output content. Temporary jobs, n8n execution
            settings and backups also affect retention; contact support for the
            configuration applicable to your deployment. Staff access should be
            limited to operating and supporting the service.
          </p>
        </section>
        <section>
          <h2>Your requests</h2>
          <p>
            Use Account data requests in Settings to request an export or
            deletion. Newly confirmed automatic requests are queued for processing. Existing support-review requests remain under review. Billing records or backups may require separate
            retention and handling; support will explain what is removed and any
            remaining retention. An application-data export does not
            automatically collect records held by identity, payment or support
            providers. Cancel subscription renewal separately before closing
            your account.
          </p>
        </section>
        <section>
          <h2>Contact</h2>
          <p>
            Email axonapiai2026@gmail.com for privacy, access or deletion
            requests.
          </p>
        </section>
        <p>
          <a href="/privacy">Privacy</a> Â· <a href="/terms">Terms</a> Â·{" "}
          <a href="/refunds">Cancellation and refunds</a>
        </p>
      </div>
    </PageFrame>
  );
}
