import "@/components/public/public-pages.css";
import { integrationExample } from "@/lib/integration-example";
export function IntegrationGuide() {
  return (
    <div className="ap-policy">
      <section>
        <h2>Validate only</h2>
        <p>
          Use mode <code>validate_only</code> when your application executes the
          action. Execute only after an HTTP success with{" "}
          <code>validated: true</code> and <code>status: PASS</code>. Treat
          other states as a hold, including skipped internal reasoning.
        </p>
        <pre>{integrationExample}</pre>
      </section>
      <section>
        <h2>Background validation</h2>
        <p>
          The <code>live_chat</code> action queues validation and returns HTTP
          202 with a request ID. It does not mean the message was delivered or
          approved. Poll <code>/webhook/validation-status?request_id=â€¦</code> on
          the same API host using your Bearer key. Wait for a terminal result
          before allowing an action.
        </p>
      </section>
      <section>
        <h2>Limits and billing</h2>
        <p>
          Free includes 100 lifetime validations. Pro is â‚¹799 per month for
          5,000 validations per paid billing period, shared across keys. A valid
          semantic PASS or BLOCK consumes one validation. Invalid input and
          skipped internal reasoning do not. Internal model failures release
          their reservation.
        </p>
        <p>
          Send a stable idempotency key when retrying an action. A duplicate
          returns 409 and does not grant another reservation. API keys expire
          after 90 days; rotate them in the dashboard. Revoking keys does not
          affect access to your account.
        </p>
      </section>
    </div>
  );
}
