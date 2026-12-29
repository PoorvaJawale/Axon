"use client";
import { useState } from "react";
import useSWR from "swr";
import { dashboardFetcher } from "@/lib/dashboard";
import { CopyButton, Status } from "@/components/dashboard/ui";

type Destination = { url: string; verified_at: string | null };
type DataRequest = {
  id: string;
  kind: "export" | "delete";
  state: string;
  created_at: string;
};
type Notice = { text: string; error: boolean } | null;

const AXON_DEMO_ORIGIN = "https://guardwithaxon.com";
function isAxonDemoReceiver(url: string) {
  return /^https:\/\/guardwithaxon\.com\/webhook\/demo-receiver\/[a-f0-9]{32}$/.test(
    url,
  );
}

export function CallbackSettings() {
  const { data, error, isLoading, mutate } = useSWR<{
    destinations: Destination[];
  }>("/webhook/callbacks", dashboardFetcher);
  const [url, setUrl] = useState("");
  const [challenge, setChallenge] = useState("");
  const [secret, setSecret] = useState("");
  const [notice, setNotice] = useState<Notice>(null);
  const [busy, setBusy] = useState(false);
  async function act(action: "register" | "verify" | "delete" | "test", target = url) {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const response = await fetch("/webhook/callbacks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, url: target, challenge }),
      });
      const body = await response.json();
      if (!response.ok)
        throw Error(
          body.message ||
            body.error ||
            "Could not update destination. Try again.",
        );
      if (body.challenge) {
        setChallenge(body.challenge);
        setSecret("");
      }
      if (body.signingSecret) {
        setSecret(body.signingSecret);
        setChallenge("");
      }
      if (action === "test") {
        setNotice({
          text:
            body.message ||
            "Signed test callback received and verified. No action was executed.",
          error: false,
        });
      } else if (action === "delete") {
        if (target === url) {
          setChallenge("");
          setSecret("");
        }
        setNotice({
          text: "Destination removed. Axon can no longer dispatch to it.",
          error: false,
        });
      } else if (body.signingSecret) {
        setNotice({
          text: "Destination verified. Save the signing secret below; it is shown once.",
          error: false,
        });
      }
      void mutate();
    } catch (error) {
      setNotice({
        text:
          error instanceof Error
            ? error.message
            : "Could not update destination.",
        error: true,
      });
    } finally {
      setBusy(false);
    }
  }
  return (
    <section
      className="dash-settings-section"
      aria-labelledby="destinations-heading"
    >
      <header className="dash-settings-heading">
        <div>
          <h2 id="destinations-heading">Dispatch destinations</h2>
          <p>
            Only needed when your agent asks Axon to dispatch an approved
            action. Validate-only requests do not need a destination.
          </p>
        </div>
        <span className="dash-muted dash-small">Optional setup</span>
      </header>
      {isLoading ? (
        <p className="dash-settings-state" role="status">
          Loading destinations…
        </p>
      ) : error ? (
        <div className="dash-settings-feedback" role="alert">
          <p>Could not load destinations.</p>
          <button className="dash-button" onClick={() => void mutate()}>
            Try again
          </button>
        </div>
      ) : data?.destinations?.length ? (
        <ul className="dash-settings-list" aria-label="Registered destinations">
          {data.destinations.map((destination) => (
            <li key={destination.url}>
              <div className="dash-destination-address">
                <code>{destination.url}</code>
                <Status tone={destination.verified_at ? "green" : "amber"}>
                  {destination.verified_at ? "Verified" : "Not verified"}
                </Status>
              </div>
              <div className="dash-actions">
                {destination.verified_at &&
                  isAxonDemoReceiver(destination.url) && (
                    <button
                      className="dash-button"
                      disabled={busy}
                      onClick={() => void act("test", destination.url)}
                    >
                      {busy ? "Sending…" : "Send signed test"}
                    </button>
                  )}
                <button
                  className="dash-button dash-button-quiet"
                  disabled={busy}
                  aria-label={`Remove ${destination.url}`}
                  onClick={() => void act("delete", destination.url)}
                >
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="dash-settings-state">
          No destinations registered. You can still validate requests.
        </p>
      )}
      <form
        className="dash-destination-form"
        onSubmit={(event) => {
          event.preventDefault();
          void act("register");
        }}
      >
        <label htmlFor="callback-url">Public HTTPS endpoint</label>
        <p id="callback-url-hint" className="dash-field-hint">
          Use your own public HTTPS receiver. To test without another server,
          use Axon’s no-op demo receiver: it echoes the challenge and only
          acknowledges a signed synthetic callback.
        </p>
        <button
          type="button"
          className="dash-button dash-button-quiet"
          disabled={busy}
          onClick={() => {
            setUrl(
              AXON_DEMO_ORIGIN +
                "/webhook/demo-receiver/" +
                crypto.randomUUID().replaceAll("-", ""),
            );
            setChallenge("");
            setSecret("");
            setNotice(null);
          }}
        >
          Use Axon demo receiver
        </button>
        <div className="dash-input-action">
          <input
            className="dash-input"
            id="callback-url"
            type="url"
            required
            maxLength={2048}
            aria-describedby="callback-url-hint"
            value={url}
            disabled={busy}
            onChange={(event) => {
              setUrl(event.target.value);
              setChallenge("");
              setSecret("");
              setNotice(null);
            }}
            placeholder="https://your-app.com/axon"
          />
          <button
            className="dash-button"
            disabled={
              busy || isLoading || !!error || !url.trim() || !!challenge
            }
          >
            {busy ? "Working…" : "Register endpoint"}
          </button>
        </div>
      </form>
      {challenge && (
        <div className="dash-verification-step">
          <h3>Verify ownership</h3>
          <p>
            Configure your endpoint to return this JSON when Axon sends a
            verification POST. Complete the check within 15 minutes.
          </p>
          <pre className="dash-code">
            {JSON.stringify({ challenge }, null, 2)}
          </pre>
          <div className="dash-actions">
            <button
              className="dash-button dash-button-primary"
              disabled={busy}
              onClick={() => void act("verify")}
            >
              {busy ? "Verifying…" : "Verify endpoint"}
            </button>
            <button
              className="dash-button dash-button-quiet"
              disabled={busy}
              onClick={() => {
                setChallenge("");
                setNotice(null);
              }}
            >
              Restart verification
            </button>
          </div>
        </div>
      )}
      {notice && (
        <p
          className={`dash-settings-feedback ${notice.error ? "dash-field-error" : ""}`}
          role={notice.error ? "alert" : "status"}
        >
          {notice.text}
        </p>
      )}
      {secret && (
        <div className="dash-verification-step">
          <h3>Save your signing secret</h3>
          <p>
            Keep it on your server to verify dispatch signatures. It will not be
            shown again.
          </p>
          <pre className="dash-code dash-secret">{secret}</pre>
          <div className="dash-actions">
            <CopyButton text={secret} label="Copy signing secret" />
            <button className="dash-button" onClick={() => setSecret("")}>
              I saved it
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

const requestLabels = { export: "Account export", delete: "Account deletion" };
const stateLabels: Record<string, string> = {
  pending: "Awaiting support review",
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
      ["pending", "processing"].includes(request.state),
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
            Submit a request here, then email support at axonapiai2026@gmail.com so we can review it. This form does not notify support automatically.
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
                body: JSON.stringify({ kind, confirmed }),
              });
              const body = await response.json();
              if (!response.ok)
                throw Error(
                  body.message ||
                    body.error ||
                    "Could not save your request. Try again.",
                );
              setNotice({
                text: "Request saved. Email axonapiai2026@gmail.com to ask support to review it. No data has been exported or deleted.",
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
              This request is saved and pending. Email axonapiai2026@gmail.com to ask support to review it.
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
                    : "I confirm I want to request deletion of my account."}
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
                      request.state === "completed"
                        ? "green"
                        : request.state === "failed"
                          ? "red"
                          : "neutral"
                    }
                  >
                    {stateLabels[request.state] || "Status unavailable"}
                  </Status>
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
