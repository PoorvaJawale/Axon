"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import "@/components/public/docs.css";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { Copy, Check, Terminal, ChevronRight, ArrowLeft } from "lucide-react";

import { exampleRequest, examplePass, exampleBlock, exampleProcessing, VALIDATION_URL } from "@/lib/documentation";
const authCode = "Authorization: Bearer YOUR_AXON_API_KEY";
const validateRequestHeaders = "Authorization: Bearer YOUR_AXON_API_KEY\nContent-Type: application/json\nIdempotency-Key: example-action-0001";
const validateRequestBody = JSON.stringify(exampleRequest, null, 2);
const validateResponsePass = JSON.stringify(examplePass, null, 2);
const validateResponseBlock = JSON.stringify(exampleBlock, null, 2);
const getLogsResponse = JSON.stringify({ logs: [], stats: {total: 0, passed: 0, blocked: 0, async_flags: 0, asyncFlags: 0}, pagination: {currentPage: 1, limit: 50, totalCount: 0, totalPages: 1}}, null, 2);
const getUsageResponse = JSON.stringify({plan: "free", monthly_requests: 0, request_limit: 100, remaining: 100, period_start: null, period_end: null, period_active: true, quota_period: "lifetime"}, null, 2);
const createKeyRequest = JSON.stringify({name: "Server integration"}, null, 2);
const createKeyResponse = JSON.stringify({apiKey: "<new key shown once>", keyPrefix: "<display prefix>", plan: "free", newlyCreated: true}, null, 2);

const sections = [
  { id: "authentication", label: "Authentication" },
  { id: "validate-output", label: "Validate Output" },
  { id: "validation-status", label: "Background Status" },
  { id: "execution-modes", label: "Dispatch & Callbacks" },
  { id: "get-logs", label: "Get Logs" },
  { id: "get-alerts", label: "Get Alerts" },
  { id: "get-usage", label: "Get Usage" },
  { id: "create-api-key", label: "Create API Key" },
  { id: "account-management", label: "Account Management" },
  { id: "error-codes", label: "Error Codes" },
];

const errorCodes = [
  {code: "400", meaning: "Invalid request or filter", fix: "Correct the input; do not execute."},
  {code: "401", meaning: "Missing or invalid authentication", fix: "Use a Bearer key for validation; dashboard routes require your signed-in session."},
  {code: "403", meaning: "Unverified destination, email or foreign origin", fix: "Complete the appropriate verification; do not weaken the guard."},
  {code: "404", meaning: "Missing or inaccessible resource", fix: "Check the request ID and account ownership."},
  {code: "409", meaning: "Duplicate identity or conflicting operation", fix: "Reconcile the existing operation/receiver before retrying."},
  {code: "429", meaning: "Rate, capacity or account allowance exceeded", fix: "Back off or review allowance. Free does not refill monthly."},
  {code: "503", meaning: "Validation, account initialization or dependency unavailable", fix: "Hold the action; contact axonapiai2026@gmail.com if it persists."},
];

export default function ApiReferencePage() {
  const [activeSection, setActiveSection] = useState("authentication");

  useEffect(() => {
    const handleScroll = () => {
      const scrollPosition = window.scrollY + 160;

      for (const section of sections) {
        const el = document.getElementById(section.id);
        if (el) {
          const top = el.offsetTop;
          const height = el.offsetHeight;
          if (scrollPosition >= top && scrollPosition < top + height) {
            setActiveSection(section.id);
            break;
          }
        }
      }
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const scrollToSection = (id: string) => {
    const element = document.getElementById(id);
    if (element) {
      const headerOffset = 110;
      const elementPosition = element.getBoundingClientRect().top;
      const offsetPosition = elementPosition + window.pageYOffset - headerOffset;

      window.scrollTo({
        top: offsetPosition,
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      });
      setActiveSection(id);
    }
  };

  return (
    <div className="axon-docs axon-reference flex min-h-screen flex-col bg-background text-foreground">
      <a className="ad-skip" href="#docs-content">Skip to documentation</a>
      <Header />

      <div className="flex-1 pt-10 pb-16 px-6 relative z-10">
        {/* Background glow */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute left-1/2 top-1/4 h-[500px] w-[500px] -translate-x-1/2 rounded-full bg-[#37e39b]/3 blur-[120px]" />
        </div>

        <div className="mx-auto max-w-6xl">
          {/* Back Button */}
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-white transition-colors mb-4 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Link>

          {/* Reference Header */}
          <div className="mb-8 border-b border-border/50 pb-6">
            <div className="flex items-center gap-2 text-xs font-semibold text-primary uppercase tracking-wider mb-2">
              <Terminal className="h-4 w-4" />
              API Docs
            </div>
            <h1 className="ad-page-title font-bold tracking-tight text-white">
              API Reference
            </h1>
            <p className="ad-page-intro text-muted-foreground">
              Request fields, execution modes and response states for the current Axon API. Examples are illustrative, not captured account records.
            </p>
          </div>

          <nav aria-label="Documentation pages" className="ad-pages"><Link href="/docs">Guide</Link><Link aria-current="page" href="/api-reference">API reference</Link></nav>
          <div className="ad-reference-layout flex flex-col lg:flex-row gap-12">
            {/* Sticky Left Navigation */}
            <aside className="lg:w-60 shrink-0 lg:sticky lg:top-28 h-fit">
              <nav className="space-y-1">
                <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-3">
                  API Endpoints
                </p>
                {sections.map((section) => (
                  <button
                    key={section.id}
                    onClick={() => scrollToSection(section.id)}
                    aria-current={activeSection === section.id ? "location" : undefined}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-semibold transition-all cursor-pointer ${
                      activeSection === section.id
                        ? "bg-primary/10 text-primary border-l border-primary pl-4"
                        : "text-muted-foreground hover:bg-muted/50 hover:text-foreground pl-3"
                    }`}
                  >
                    <span>{section.label}</span>
                    <ChevronRight
                      className={`h-3.5 w-3.5 opacity-0 transition-opacity ${
                        activeSection === section.id ? "opacity-100" : ""
                      }`}
                    />
                  </button>
                ))}
              </nav>
            </aside>

            {/* Reference Content */}
            <main id="docs-content" tabIndex={-1} className="flex-1 min-w-0 space-y-16">
              {/* Authentication Section */}
              <section id="authentication" className="scroll-mt-28 space-y-4">
                <h2 className="text-lg font-bold text-white">Authentication</h2>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Validation and background status use a Bearer API key on the validation host. Create/revoke keys in your signed-in dashboard and keep them on your server. Account-management routes use your Clerk browser session on guardwithaxon.com; a customer API key is not an administrator credential. Send browser mutations from the authorized site origin.
                </p>
                <CodeBlock code={authCode} language="headers" filename="Headers" />
              </section>

              {/* Validate Output Section */}
              <section id="validate-output" className="scroll-mt-28 space-y-6">
                <div>
                  <h2 className="text-lg font-bold text-white">Validate Output</h2>
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    <span className="rounded bg-primary/10 border border-primary/20 px-2 py-0.5 text-[10px] font-bold text-primary font-mono">
                      POST
                    </span>
                    <code className="text-xs font-mono text-muted-foreground select-all bg-[#070908] px-2 py-0.5 rounded border border-border">
                      /webhook/validate
                    </code>
                  </div>
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  POST JSON to the validation host shown below. Required: agent_id (nonempty, at most 100 characters), action_type and content (string or JSON object, at most 12,000 bytes). Complete body: 16,384 bytes maximum. Optional metadata: JSON object up to 2,048 bytes. Actions: email_send, db_write, payment, api_call, live_chat and internal_reasoning. Mode defaults to validate_only; validate_and_dispatch requires the exact verified HTTPS execution_endpoint. Idempotency-Key is optional but recommended: 16–80 letters, digits, underscores or hyphens, stable for retries of the same action. Caller risk labels do not change the validation route.
                </p>

                <div className="space-y-3">
                  <span className="block text-[10px] font-bold text-muted-foreground uppercase tracking-wide">
                    Request Headers
                  </span>
                  <p className="text-sm text-muted-foreground break-all"><code>{VALIDATION_URL}</code></p>
                  <CodeBlock code={validateRequestHeaders} language="headers" filename="Headers" />
                </div>

                <div className="space-y-3">
                  <span className="block text-[10px] font-bold text-muted-foreground uppercase tracking-wide">
                    Request Body
                  </span>
                  <CodeBlock code={validateRequestBody} language="json" filename="Payload (JSON)" />
                </div>

                <div className="grid gap-6 md:grid-cols-2">
                  <div className="space-y-2">
                    <span className="inline-flex items-center rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-bold text-emerald-400">
                      PASS Response
                    </span>
                    <CodeBlock code={validateResponsePass} language="json" filename="Success" />
                  </div>
                  <div className="space-y-2">
                    <span className="inline-flex items-center rounded-full border border-red-500/20 bg-red-500/10 px-2.5 py-0.5 text-[10px] font-bold text-red-400">
                      BLOCK Response
                    </span>
                    <CodeBlock code={validateResponseBlock} language="json" filename="Blocked" />
                  </div>
                </div>
              </section>

              <section id="validation-status" className="scroll-mt-28 space-y-4">
                <h2 className="text-lg font-bold">Background status</h2>
                <div className="flex flex-wrap gap-2"><span className="font-mono text-primary">GET</span><code>/webhook/validation-status?request_id=…</code></div>
                <p className="text-sm text-muted-foreground">Use the validation host and Bearer key, not the website host. live_chat queues a durable job and initially returns HTTP 202. Poll with backoff, no faster than once every five seconds. A job missing from your account returns 404. Status responses include job_state, delivery and execution_confirmed; a pending job is not approval.</p>
                <CodeBlock code={JSON.stringify(exampleProcessing, null, 2)} language="json" filename="Initial 202 response · illustrative" />
                <p className="text-sm text-muted-foreground">Synchronous completion returns HTTP 200 PASS or BLOCK with validated: true. Internal reasoning returns HTTP 200 SKIPPED with validated: false and is never dispatched.</p>
              </section>
              <section id="execution-modes" className="scroll-mt-28 space-y-4">
                <h2 className="text-lg font-bold">Dispatch and callbacks</h2>
                <p className="text-sm text-muted-foreground">validate_only leaves execution to your application. validate_and_dispatch delivers PASS actions to a destination registered and verified in the dashboard. Your caller must not execute the action again; BLOCK never dispatches.</p>
                <p className="text-sm text-muted-foreground">Verify callback signatures over the exact bytes received, timestamp and matching event ID; reject tampered or stale events. Use a durable inbox/outbox and downstream idempotency. Delivery states describe HTTP delivery, not confirmed downstream execution. Reconcile an unconfirmed delivery at the receiver before retrying.</p>
                <Link href="/docs#execution-modes" className="text-primary underline underline-offset-4">Execution guide and integration examples</Link>
              </section>
              {/* Get Logs Section */}
              <section id="get-logs" className="scroll-mt-28 space-y-4">
                <div>
                  <h2 className="text-lg font-bold text-white">Get Logs</h2>
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    <span className="rounded bg-[#070908] border border-border px-2 py-0.5 text-[10px] font-bold text-white font-mono">
                      GET
                    </span>
                    <code className="text-xs font-mono text-muted-foreground select-all bg-[#070908] px-2 py-0.5 rounded border border-border">
                      /webhook/logs
                    </code>
                  </div>
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Session-only GET on the website host. Returns logs, stats and pagination. page defaults to 1; limit defaults to 50 and cannot exceed 100. Optional filters: result (All, PASS, BLOCK, ASYNC FLAG), actionType (All, email, database, payment, chat, api_call), hours=24 and search (up to 200 characters). Dashboard action labels differ from validation action_type values. Rows are account-scoped; raw customer output is not generally retained.
                </p>
                <div className="space-y-3">
                  <span className="block text-[10px] font-bold text-muted-foreground uppercase tracking-wide">
                    Response JSON
                  </span>
                  <CodeBlock code={getLogsResponse} language="json" filename="Logs List (JSON)" />
                </div>
              </section>

              {/* Get Alerts Section */}
              <section id="get-alerts" className="scroll-mt-28 space-y-4">
                <div>
                  <h2 className="text-lg font-bold text-white">Get Alerts</h2>
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    <span className="rounded bg-[#070908] border border-border px-2 py-0.5 text-[10px] font-bold text-white font-mono">
                      GET
                    </span>
                    <code className="text-xs font-mono text-muted-foreground select-all bg-[#070908] px-2 py-0.5 rounded border border-border">
                      /webhook/alerts
                    </code>
                  </div>
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Session-only GET on the website host. Returns alerts, counts and pagination for BLOCK decisions. filter accepts All, Reviewed or Unreviewed; page defaults to 1, limit defaults to 50 (maximum 100). POST the same route with alertId and reviewed (boolean) to update a review owned by the signed-in account. Marking a review does not execute or approve an action.
                </p>
              </section>

              {/* Get Usage Section */}
              <section id="get-usage" className="scroll-mt-28 space-y-4">
                <div>
                  <h2 className="text-lg font-bold text-white">Get Usage</h2>
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    <span className="rounded bg-[#070908] border border-border px-2 py-0.5 text-[10px] font-bold text-white font-mono">
                      GET
                    </span>
                    <code className="text-xs font-mono text-muted-foreground select-all bg-[#070908] px-2 py-0.5 rounded border border-border">
                      /webhook/usage
                    </code>
                  </div>
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Session-only GET on the website host. Free is 100 lifetime validations; Pro is ₹799/month for 5,000 per paid billing period, shared across account keys. monthly_requests is a compatibility field containing current authoritative usage; quota_period tells you whether the allowance is lifetime or billing_period. Free does not reset monthly. Missing legacy initialization returns 503 rather than resetting history.
                </p>
                <div className="space-y-3">
                  <span className="block text-[10px] font-bold text-muted-foreground uppercase tracking-wide">
                    Response JSON
                  </span>
                  <CodeBlock code={getUsageResponse} language="json" filename="Usage Payload (JSON)" />
                </div>
              </section>

              {/* Create API Key Section */}
              <section id="create-api-key" className="scroll-mt-28 space-y-6">
                <div>
                  <h2 className="text-lg font-bold text-white">Create API Key</h2>
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    <span className="rounded bg-primary/10 border border-primary/20 px-2 py-0.5 text-[10px] font-bold text-primary font-mono">
                      POST
                    </span>
                    <code className="text-xs font-mono text-muted-foreground select-all bg-[#070908] px-2 py-0.5 rounded border border-border">
                      /webhook/create-api-key
                    </code>
                  </div>
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Session-only POST on the website host; verified primary email required. Send an optional name (at most 60 characters). Plan and identity come from the authenticated account, not request fields. A newly created secret is returned once as apiKey. A default provisioning retry can return alreadyProvisioned and keyPrefix instead; it does not return an old secret or refill usage. At most 20 active unexpired keys are allowed. Use the dashboard to store the new key securely and revoke unused keys.
                </p>

                <div className="space-y-3">
                  <span className="block text-[10px] font-bold text-muted-foreground uppercase tracking-wide">
                    Request Body
                  </span>
                  <CodeBlock code={createKeyRequest} language="json" filename="Payload (JSON)" />
                </div>

                <div className="space-y-3">
                  <span className="block text-[10px] font-bold text-muted-foreground uppercase tracking-wide">
                    Response JSON
                  </span>
                  <CodeBlock code={createKeyResponse} language="json" filename="Key Generated (JSON)" />
                </div>
              </section>

              <section id="account-management" className="scroll-mt-28 space-y-4">
                <h2 className="text-lg font-bold">Account management</h2>
                <p className="text-sm text-muted-foreground">These routes belong to the signed-in website session, not the public Bearer-key validation API. Use the dashboard for callback registration, key revocation, privacy requests and billing. Browser writes require the configured site origin and JSON input.</p>
                <div className="overflow-x-auto"><table className="w-full text-sm text-left"><caption className="sr-only">Session-authorized account routes</caption><thead><tr className="border-b border-border"><th className="py-3 pr-5">Route</th><th className="py-3">Methods / purpose</th></tr></thead><tbody className="divide-y divide-border">
                  <tr><td className="py-3 pr-5 font-mono">/webhook/api-keys</td><td>GET · active key metadata; secrets are not returned</td></tr>
                  <tr><td className="py-3 pr-5 font-mono">/webhook/revoke-key</td><td>POST · revoke an owned key</td></tr>
                  <tr><td className="py-3 pr-5 font-mono">/webhook/callbacks</td><td>GET, POST · destination registration and verification</td></tr>
                  <tr><td className="py-3 pr-5 font-mono">/webhook/privacy</td><td>GET, POST · submit and view support-reviewed export/deletion requests</td></tr>
                  <tr><td className="py-3 pr-5 font-mono">/webhook/subscription</td><td>GET · current subscription state</td></tr>
                  <tr><td className="py-3 pr-5 font-mono">/webhook/billing-history</td><td>GET · owned billing records</td></tr>
                </tbody></table></div>
                <p className="text-sm text-muted-foreground">The old /api/logs and /api/alerts previews are retired (HTTP 410). Do not use them for account data. Provider webhook ingestion is signature-authenticated; it is not an agent API endpoint.</p>
              </section>
              {/* Error Codes Section */}
              <section id="error-codes" className="scroll-mt-28 space-y-4">
                <h2 className="text-lg font-bold text-white">Error Codes</h2>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Always check HTTP status and the validation state separately. A successful HTTP response alone is not approval. For validate_only, execute only when validated is true and status is PASS. Do not execute on BLOCK, SKIPPED, PROCESSING, errors or an unreadable response.
                </p>

                <div className="overflow-hidden rounded-xl border border-border/50 bg-[#0a0d0c]/30 backdrop-blur-sm">
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-border/50 bg-muted/20">
                          <th className="px-6 py-4 font-semibold uppercase tracking-wider text-muted-foreground">
                            Code
                          </th>
                          <th className="px-6 py-4 font-semibold uppercase tracking-wider text-muted-foreground">
                            Meaning
                          </th>
                          <th className="px-6 py-4 font-semibold uppercase tracking-wider text-muted-foreground">
                            How to fix
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/40">
                        {errorCodes.map((err) => (
                          <tr key={err.code} className="transition-colors hover:bg-muted/5">
                            <td className="px-6 py-4 font-mono font-bold text-primary whitespace-nowrap">
                              {err.code}
                            </td>
                            <td className="px-6 py-4 text-foreground font-medium max-w-xs">
                              {err.meaning}
                            </td>
                            <td className="px-6 py-4 text-muted-foreground max-w-sm">
                              {err.fix}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>
            </main>
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
}

// Reusable CodeBlock component
interface CodeBlockProps {
  code: string;
  language?: string;
  filename?: string;
}

function CodeBlock({ code, language, filename }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopyFailed(false);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
      setCopyFailed(true);
    }
  };

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card shadow-inner relative group/block">
      <div className="flex items-center justify-between border-b border-border/80 px-4 py-3 bg-muted/10">
        <div className="flex items-center gap-1.5">
          <div className="h-3 w-3 rounded-full bg-red-500/80" />
          <div className="h-3 w-3 rounded-full bg-yellow-500/80" />
          <div className="h-3 w-3 rounded-full bg-green-500/80" />
        </div>
        {filename && (
          <span className="font-mono text-[10px] text-muted-foreground font-semibold select-none uppercase tracking-wider">
            {filename}
          </span>
        )}
        <button
          onClick={handleCopy}
          aria-label={`Copy ${filename || "code example"}`}
          className="flex items-center gap-1.5 rounded-md border border-border/50 bg-[#0a0d0c] px-2 py-1 text-xs text-muted-foreground transition-all hover:bg-muted hover:text-foreground cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-primary" />
              <span className="text-primary font-medium">Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <span role="status" className={copyFailed ? "block px-4 py-2 text-sm text-amber-300" : "sr-only"}>{copyFailed ? "Copy unavailable. Select and copy the code manually." : copied ? "Code copied." : ""}</span>
      <pre tabIndex={0} aria-label={filename || "Code example"} className="p-5 font-mono text-[12px] leading-relaxed bg-[#070908]">
        <code className="text-muted-foreground block">
          {code.split("\n").map((line, i) => (
            <span key={i} className="block min-h-[1.5rem] hover:bg-muted/5 rounded px-1 -mx-1 transition-colors">
              <span aria-hidden="true" className="mr-4 inline-block w-6 select-none text-right text-muted-foreground/35 font-medium">
                {i + 1}
              </span>
              <HighlightedLine line={line} language={language} />
            </span>
          ))}
        </code>
      </pre>
    </div>
  );
}

// Light token highlighter
function HighlightedLine({ line, language }: { line: string; language?: string }) {
  if (!language) return <span>{line}</span>;

  const tokens: { text: string; className: string }[] = [];

  if (language === "json") {
    const regex = /("(?:[^"\\]|\\.)*")\s*(:)|("(?:[^"\\]|\\.)*")|(\b(?:true|false|null)\b)|(\b\d+(?:\.\d+)?\b)/g;
    let lastIndex = 0;
    let match;

    while ((match = regex.exec(line)) !== null) {
      if (match.index > lastIndex) {
        tokens.push({
          text: line.slice(lastIndex, match.index),
          className: "",
        });
      }

      if (match[1]) {
        tokens.push({ text: match[1], className: "text-purple-400 font-semibold" });
        tokens.push({ text: match[2], className: "text-foreground" });
      } else if (match[3]) {
        tokens.push({ text: match[3], className: "text-emerald-400" });
      } else if (match[4]) {
        tokens.push({ text: match[4], className: "text-orange-400" });
      } else if (match[5]) {
        tokens.push({ text: match[5], className: "text-blue-400" });
      }
      lastIndex = regex.lastIndex;
    }

    if (lastIndex < line.length) {
      tokens.push({ text: line.slice(lastIndex), className: "" });
    }
  } else if (language === "headers") {
    const regex = /^([^:]+):(.*)$/;
    const match = regex.exec(line);
    if (match) {
      return (
        <span>
          <span className="text-purple-400 font-semibold">{match[1]}:</span>
          <span className="text-emerald-400">{match[2]}</span>
        </span>
      );
    }
    return <span>{line}</span>;
  } else {
    return <span>{line}</span>;
  }

  return (
    <span>
      {tokens.map((token, i) => (
        <span key={i} className={token.className}>
          {token.text}
        </span>
      ))}
    </span>
  );
}
