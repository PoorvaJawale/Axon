"use client";
import { useState } from "react";
import useSWR from "swr";
import { dashboardFetcher } from "@/lib/dashboard";
import { Status } from "@/components/dashboard/ui";

type DataRequest = {
  id: string;
  kind: "export" | "delete";
  state: string;
  automation_requested: boolean;
  processing_issue?: string | null;
  created_at: string;
};
type Notice = { text: string; error: boolean } | null;

const requestLabels = { export: "Account export", delete: "Account deletion" };
const issueMessages: Record<string, string> = {
  PAYMENT_PROVIDER_ACCESS_REQUIRED: "Deletion is paused because Axon cannot verify your billing status. Support needs to fix the billing verification configuration. No account data has been deleted.",
  PAYMENT_VERIFICATION_UNAVAILABLE: "Deletion is waiting for billing verification to become available. Processing will retry; contact support if this continues.",
  PAID_PERIOD_ACTIVE: "Deletion is waiting for your current paid period to end. Manage renewal in Billing. No account data has been deleted.",
  SUBSCRIPTION_CLOSURE_REQUIRED: "Deletion is waiting for subscription closure. Manage renewal in Billing before closing your account.",
  CHECKOUT_REVIEW_REQUIRED: "Deletion is paused because a checkout needs reconciliation. Contact support.",
  VERIFIED_EMAIL_REQUIRED: "Processing is paused until your primary account email is verified.",
  RECOVERY_REVIEW_REQUIRED: "Deletion is paused because the recovery safeguards need attention. Contact support.",
  PROCESSING_REQUIRES_ATTENTION: "Processing is paused after an error. Contact axonapiai2026@gmail.com so support can investigate.",
};
const stateLabels: Record<string, string> = {
  pending: "Pending",
  processing: "In progress",
  completed: "Completed",
  failed: "Could not complete",
  rejected: "Not approved",
  cancelled: "Cancelled",
};

export function PrivacySettings() {
  const { data, error, isLoading, mutate } = useSWR<{
    requests: DataRequest[];
  }>("/webhook/privacy", dashboardFetcher);
  const [kind, setKind] = useState<"export" | "delete">("export");
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const pending = data?.requests?.some(
    (request) =>
      request.kind === kind &&
      ["pending", "processing"].includes(request.state) &&
      (request.automation_requested || request.state === "processing"),
  );
  return (
    <section
      className="dash-settings-section"
      aria-labelledby="account-data-heading"
    >
      <header className="dash-settings-heading">
        <div>
          <h2 id="account-data-heading">Your account data</h2>
          <p>
            Request an automatic export to your verified account email or deletion of your account. Deletion requires closed subscriptions and completion of active validation work.
          </p>
        </div>
      </header>
      <div className="dash-privacy-layout">
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            if (!confirmed || busy || pending || isLoading || error) return;
            setBusy(true);
            setNotice(null);
            try {
              const response = await fetch("/webhook/privacy", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ kind, confirmed, automatic: true }),
              });
              const body = await response.json();
              if (!response.ok)
                throw Error(
                  body.message ||
                    body.error ||
                    "Could not save your request. Try again.",
                );
              setNotice({
                text: body.message,
                error: false,
              });
              setConfirmed(false);
              await mutate();
            } catch (error) {
              setNotice({
                text:
                  error instanceof Error
                    ? error.message
                    : "Could not save your request.",
                error: true,
              });
            } finally {
              setBusy(false);
            }
          }}
        >
          <fieldset
            className="dash-request-options"
            disabled={busy || isLoading || !!error}
          >
            <legend>What would you like to request?</legend>
            {(["export", "delete"] as const).map((value) => (
              <label key={value} className="dash-request-choice">
                <input
                  type="radio"
                  name="privacy-kind"
                  value={value}
                  checked={kind === value}
                  onChange={() => {
                    setKind(value);
                    setConfirmed(false);
                    setNotice(null);
                  }}
                />
                <span>
                  <strong>
                    {value === "export"
                      ? "Export my data"
                      : "Delete my account"}
                  </strong>
                  <span>
                    {value === "export"
                      ? "Request a copy of your account data."
                      : "Request removal of your account and its data."}
                  </span>
                </span>
              </label>
            ))}
          </fieldset>
          {pending ? (
            <p className="dash-settings-feedback" role="status">
              This request is saved. Existing support-review requests remain under review; automatic requests are processed by the privacy worker.
            </p>
          ) : (
            <>
              <label className="dash-request-confirm">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(event) => setConfirmed(event.target.checked)}
                  required
                  disabled={busy || isLoading || !!error}
                />
                <span>
                  {kind === "export"
                    ? "I confirm I want an export of my account data."
                    : "I confirm I want automatic, permanent deletion of my account and its application data."}
                </span>
              </label>
              <button
                className="dash-button"
                disabled={!confirmed || busy || isLoading || !!error}
              >
                {busy
                  ? "Saving request…"
                  : kind === "export"
                    ? "Request export"
                    : "Request deletion"}
              </button>
            </>
          )}
          <p className="dash-field-hint">
            This does not cancel subscription renewal. Manage renewal separately
            in Billing.
          </p>
          {notice && (
            <p
              className={`dash-settings-feedback ${notice.error ? "dash-field-error" : ""}`}
              role={notice.error ? "alert" : "status"}
            >
              {notice.text}
            </p>
          )}
        </form>
        <div className="dash-request-history">
          <h3>Past data requests</h3>
          {isLoading ? (
            <p role="status" className="dash-muted">
              Loading requests…
            </p>
          ) : error ? (
            <div role="alert">
              <p>
                Could not load requests. Try again before submitting a new one.
              </p>
              <button className="dash-button" onClick={() => void mutate()}>
                Try again
              </button>
            </div>
          ) : data?.requests?.length ? (
            <ul className="dash-settings-list">
              {data.requests.map((request) => (
                <li key={request.id}>
                  <div>
                    <strong>
                      {requestLabels[request.kind] || "Data request"}
                    </strong>
                    <span className="dash-request-date">
                      {request.created_at &&
                      !Number.isNaN(Date.parse(request.created_at))
                        ? new Date(request.created_at).toLocaleDateString(
                            undefined,
                            { day: "numeric", month: "short", year: "numeric" },
                          )
                        : "Date unavailable"}
                    </span>
                  </div>
                  <Status
                    tone={
                      request.processing_issue ? "amber" : request.state === "completed"
                        ? "green"
                        : request.state === "failed"
                          ? "red"
                          : "neutral"
                    }
                  >
                    {request.processing_issue ? "Waiting" : stateLabels[request.state] || "Status unavailable"}
                  </Status>
                  {request.processing_issue && (
                    <p className="dash-field-hint" role="status">
                      {issueMessages[request.processing_issue] || issueMessages.PROCESSING_REQUIRES_ATTENTION}
                    </p>
                  )}
                  {!request.processing_issue && request.state === "pending" && request.automation_requested && (
                    <p className="dash-field-hint">Queued for background processing. Emails are not immediate.</p>
                  )}
                  {request.state === "failed" && (
                    <p className="dash-field-hint">
                      Support could not complete this request. Contact support
                      before submitting another request.
                    </p>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="dash-muted">No data requests yet.</p>
          )}
        </div>
      </div>
    </section>
  );
}
