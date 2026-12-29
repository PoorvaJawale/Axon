"use client";

import { useState, useEffect } from "react";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { Copy, Check, Terminal, Code, Settings, ShieldCheck, ChevronRight } from "lucide-react";

import Link from "next/link";
import "@/components/public/docs.css";
import {
  exampleRequest, examplePass, exampleBlock, exampleProcessing,
  documentationPython, documentationJavaScript, documentationN8n,
} from "@/lib/documentation";
const authCode = "Authorization: Bearer YOUR_AXON_API_KEY\nContent-Type: application/json\nIdempotency-Key: example-action-0001";
const requestFormatJSON = JSON.stringify(exampleRequest, null, 2);
const responsePassJSON = JSON.stringify(examplePass, null, 2);
const responseBlockJSON = JSON.stringify(exampleBlock, null, 2);
const pythonCode = documentationPython;
const jsCode = documentationJavaScript;
const n8nCode = documentationN8n;

const sections = [
  { id: "authentication", label: "Authentication" },
  { id: "request-format", label: "Request Format" },
  { id: "response-examples", label: "Response Examples" },
  { id: "action-types", label: "Action Types" },
  { id: "code-examples", label: "Code Examples" },
  { id: "execution-modes", label: "Execution & background jobs" },
  { id: "limits", label: "Limits & retries" },
];

const actionTypes = [
  { type: "email_send", description: "Evaluate a proposed outbound message.", useCase: "Review a support agent's drafted reply before sending." },
  { type: "db_write", description: "Evaluate a proposed database write.", useCase: "Review an agent's proposed data modification." },
  { type: "payment", description: "Evaluate a proposed payment action.", useCase: "Check a proposed charge or refund action before your own payment controls." },
  { type: "api_call", description: "Evaluate a proposed external API action.", useCase: "Review a request before an agent calls another system." },
  { type: "live_chat", description: "Queue a background validation and return a request ID.", useCase: "Poll the result before releasing a message or dispatching an action." },
  { type: "internal_reasoning", description: "Skip validation; never authorize execution.", useCase: "Identify internal reasoning that is neither validated nor dispatched." },
];

export function DocumentationGuide({ embedded = false }: { embedded?: boolean }) {
  const Content = embedded ? "div" : "main";
  const [activeSection, setActiveSection] = useState("authentication");
  const [activeTab, setActiveTab] = useState<"python" | "javascript" | "n8n">("python");

  useEffect(() => {
    const handleScroll = () => {
      for (const section of sections) {
        const el = document.getElementById(section.id);
        if (el) {
          const rect = el.getBoundingClientRect();
          if (rect.top <= 140 && rect.bottom > 140) { setActiveSection(section.id); break; }
        }
      }
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" });
    setActiveSection(id);
  };

  return (
    <div className={embedded ? "axon-docs dashboard-docs" : "axon-docs flex min-h-screen flex-col bg-background text-foreground"}>
      <a className="ad-skip" href="#docs-content">Skip to documentation</a>
      {!embedded && <Header />}

      {!embedded && (
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute left-1/4 top-1/4 h-[500px] w-[500px] rounded-full bg-primary/5 blur-[100px]" />
        <div className="absolute right-1/4 top-3/4 h-[600px] w-[600px] rounded-full bg-primary/5 blur-[120px]" />
      </div>

      )}

      <div className={embedded ? "relative pb-8" : "flex-1 pt-10 pb-16 relative z-10"}>
        <div className={embedded ? "min-w-0" : "mx-auto max-w-6xl px-6"}>

          {/* Docs Header */}
          <div className={embedded ? "dash-page-header mb-6" : "mb-8 border-b border-border/50 pb-6"}><div>
            {!embedded && <div className="flex items-center gap-2 text-xs font-semibold text-primary uppercase tracking-wider mb-2">
              <Terminal className="h-4 w-4" />
              Documentation
            </div>}
            <h1 className={embedded ? "text-3xl font-bold text-foreground" : "text-4xl font-bold tracking-tight text-foreground sm:text-5xl"}>
              {embedded ? "Documentation" : "Quick Start"}
            </h1>
            <p className="mt-3 text-lg text-muted-foreground max-w-3xl">
              {embedded ? "Authenticate and integrate Axon with your agent." : "Axon is a validation middleware for AI outputs. Follow this guide to authenticate your requests, structure payloads correctly, and integrate validation logic into your AI agent stack."}
            </p>
          </div></div>

          <nav aria-label="Documentation pages" className="ad-pages"><Link aria-current="page" href={embedded ? "/dashboard/docs" : "/docs"}>{embedded ? "Docs" : "Guide"}</Link>{!embedded && <Link href="/api-reference">API reference</Link>}</nav>
          <div className="ad-guide-layout flex flex-col lg:flex-row gap-12">

            {/* Sidebar Navigation */}
            <aside className="lg:w-60 shrink-0 lg:sticky lg:top-[120px] h-fit">
              <nav aria-label="Guide sections" className="space-y-1">
                <p className="px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                  Overview
                </p>
                {sections.map((section) => (
                  <button
                    key={section.id}
                    onClick={() => scrollToSection(section.id)}
                    aria-current={activeSection === section.id ? "location" : undefined}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-medium transition-all ${
                      activeSection === section.id
                        ? "bg-primary/10 text-primary border-l border-primary pl-4"
                        : "text-muted-foreground hover:bg-muted/50 hover:text-foreground pl-3"
                    }`}
                  >
                    <span>{section.label}</span>
                    <ChevronRight
                      className={`h-4 w-4 opacity-0 transition-opacity ${
                        activeSection === section.id ? "opacity-100" : ""
                      }`}
                    />
                  </button>
                ))}
              </nav>
            </aside>

            {/* Documentation Content */}
            <Content id="docs-content" tabIndex={-1} className="flex-1 min-w-0 space-y-16">

              {/* Authentication Section */}
              <section id="authentication" className="scroll-mt-28">
                <div className="flex items-center gap-3 mb-4">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Settings className="h-4 w-4" />
                  </div>
                  <h2 className="text-2xl font-bold text-foreground">Authentication</h2>
                </div>
                <p className="mb-6 text-muted-foreground leading-relaxed">
                  Authenticate your API requests by including your secret API key in the request headers. All requests must be sent over HTTPS. Keep your API key secure and never share it publicly.
                </p>
                <CodeBlock code={authCode} language="headers" filename="Headers" />
              </section>

              {/* Request Format Section */}
              <section id="request-format" className="scroll-mt-28">
                <div className="flex items-center gap-3 mb-4">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Code className="h-4 w-4" />
                  </div>
                  <h2 className="text-2xl font-bold text-foreground">Request Format</h2>
                </div>
                <p className="mb-6 text-muted-foreground leading-relaxed">
                  Axon API endpoints expect request payloads in standard JSON format. Send agent_id, a supported action_type and content. Mode defaults to validate_only. Use content, not the retired output field; execution_endpoint is needed only for verified dispatch.
                </p>
                <CodeBlock code={requestFormatJSON} language="json" filename="Request Payload (JSON)" />
              </section>

              {/* Response Examples Section */}
              <section id="response-examples" className="scroll-mt-28">
                <div className="flex items-center gap-3 mb-4">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <ShieldCheck className="h-4 w-4" />
                  </div>
                  <h2 className="text-2xl font-bold text-foreground">Response Examples</h2>
                </div>
                <p className="mb-6 text-muted-foreground leading-relaxed">
                  These illustrative responses describe validation, not a guarantee of safety. In validate_only, execute only after an HTTP success with validated: true and status: PASS. A BLOCK is a completed validation (validated: true) that does not authorize execution. SKIPPED, PROCESSING and error responses also require a hold.
                </p>

                <div className="grid gap-6 md:grid-cols-2">
                  <div className="space-y-2">
                    <span className="inline-flex items-center rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-400">
                      PASS Example
                    </span>
                    <CodeBlock code={responsePassJSON} language="json" filename="Success Response" />
                  </div>
                  <div className="space-y-2">
                    <span className="inline-flex items-center rounded-full border border-red-500/20 bg-red-500/10 px-2.5 py-0.5 text-xs font-semibold text-red-400">
                      BLOCK Example
                    </span>
                    <CodeBlock code={responseBlockJSON} language="json" filename="Blocked Response" />
                  </div>
                </div>
              </section>

              {/* Action Types Table Section */}
              <section id="action-types" className="scroll-mt-28">
                <h2 className="text-2xl font-bold text-foreground mb-4">Action Types Table</h2>
                <p className="mb-6 text-muted-foreground leading-relaxed">
                  Axon supports specific action contexts to tailor validation. Choose the appropriate action type based on the destination endpoint or the task description of the agent output.
                </p>

                <div className="overflow-hidden rounded-xl border border-border/50 bg-card/50 backdrop-blur-sm">
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse">
                      <thead>
                        <tr className="border-b border-border/50 text-left bg-muted/20">
                          <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            Action Type
                          </th>
                          <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            Description
                          </th>
                          <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            Example Use Case
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/50">
                        {actionTypes.map((act) => (
                          <tr key={act.type} className="transition-colors hover:bg-muted/10">
                            <td className="px-6 py-4 whitespace-nowrap">
                              <code className="rounded-lg bg-primary/10 border border-primary/20 px-2.5 py-1 text-xs font-mono font-semibold text-primary">
                                {act.type}
                              </code>
                            </td>
                            <td className="px-6 py-4 text-sm text-foreground/90 max-w-xs md:max-w-sm">
                              {act.description}
                            </td>
                            <td className="px-6 py-4 text-sm text-muted-foreground max-w-xs">
                              {act.useCase}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>

              {/* Code Examples Section */}
              <section id="code-examples" className="scroll-mt-28">
                <h2 className="text-2xl font-bold text-foreground mb-4">Code Examples</h2>
                <p className="mb-6 text-muted-foreground leading-relaxed">
                  Integrate Axon directly in your custom scripts or workflow orchestration engines. Select a language or tool to copy quick-start integration snippets.
                </p>

                {/* Tabs selection */}
                <div className="mb-4 flex border-b border-border/50">
                  {(["python", "javascript", "n8n"] as const).map((tab) => (
                    <button
                      key={tab}
                      aria-pressed={activeTab === tab}
                      onClick={() => setActiveTab(tab)}
                      className={`px-6 py-3 text-sm font-semibold capitalize transition-all border-b-2 ${
                        activeTab === tab
                          ? "border-primary text-primary bg-primary/5"
                          : "border-transparent text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {tab === "javascript" ? "JavaScript" : tab === "python" ? "Python" : "n8n"}
                    </button>
                  ))}
                </div>

                {/* Tab Content */}
                <div className="transition-all duration-300">
                  {activeTab === "python" && (
                    <CodeBlock code={pythonCode} language="python" filename="main.py" />
                  )}
                  {activeTab === "javascript" && (
                    <CodeBlock code={jsCode} language="javascript" filename="index.js" />
                  )}
                  {activeTab === "n8n" && (
                    <CodeBlock code={n8nCode} language="javascript" filename="n8n-node-config.json" />
                  )}
                </div>
              </section>

              <section id="execution-modes" className="scroll-mt-28 space-y-5">
                <h2 className="text-2xl font-bold">Execution and background jobs</h2>
                <p className="text-muted-foreground">Choose one execution owner. In <code>validate_only</code>, your application owns execution. In <code>validate_and_dispatch</code>, Axon delivers approved actions to the exact verified HTTPS execution_endpoint; your caller must not execute them again. BLOCK actions are never dispatched.</p>
                <p className="text-muted-foreground">Register and verify an endpoint you control in the signed-in dashboard. A normal website URL or webhook inbox is not a callback receiver: your endpoint must echo Axon’s challenge and accept signed POSTs. Use the <Link className="text-primary underline underline-offset-4" href="https://github.com/PoorvaJawale/Axon/blob/main/examples/callback-receiver/README.md" target="_blank" rel="noreferrer">Node receiver quickstart</Link> to implement the contract.</p>
                <p className="text-muted-foreground">Verify callback signatures over the exact received bytes, reject stale or mismatched events, and durably deduplicate by event ID before a side effect. Axon sends only PASS actions in validate_and_dispatch. HTTP acceptance means your receiver accepted the event; it does not prove the downstream action executed.</p>
                <p className="text-muted-foreground">live_chat returns HTTP 202. Poll GET /webhook/validation-status?request_id=… on the validation host using your Bearer key, with backoff and no faster than once every five seconds. An inaccessible job returns 404. A pending response is not approval.</p>
                {embedded && <p className="text-muted-foreground">For callbacks, check HMAC-SHA256 over the timestamp, a dot and the exact raw request bytes. Compare x-axon-signature in constant time, reject timestamps outside five minutes and persist x-axon-event-id with the action in one transaction. Only a signed action.approved event authorizes dispatch.</p>}
                <CodeBlock code={JSON.stringify(exampleProcessing, null, 2)} language="json" filename="Queued response · illustrative" />
                <p className="text-muted-foreground">An unconfirmed delivery needs receiver reconciliation before retrying. A stable Idempotency-Key helps prevent duplicate reservations; it is not a guarantee of exactly-once downstream execution.</p>
              </section>
              <section id="limits" className="scroll-mt-28 space-y-5">
                <h2 className="text-2xl font-bold">Limits and retries</h2>
                <p className="text-muted-foreground">Free includes 100 lifetime validations. Pro is ₹799/month with 5,000 validations per paid billing period, shared across account keys. A completed BLOCK counts; malformed input and skipped internal reasoning do not. A new key does not refill your account.</p>
                <p className="text-muted-foreground">agent_id is limited to 100 characters, content to 12,000 bytes, metadata to 2,048 bytes and the complete body to 16,384 bytes. Idempotency-Key accepts 16–80 letters, digits, underscores or hyphens.</p>
                <p className="text-muted-foreground">Correct 400 input errors before retrying. For 409, check the original request or receiver. For 429, distinguish request-rate limits from exhausted allowance; Free has no monthly reset. For 503 or an unknown outcome, hold the action and reconcile before retrying.</p>
                {embedded && <p className="text-muted-foreground">API keys expire after 90 days; rotate them in API Keys. Revoking a key does not remove account access. Internal model failures release their reservation; delivery failures retain the charge for a completed validation.</p>}
                {!embedded && <Link className="text-primary underline underline-offset-4" href="/api-reference">Read the full API reference</Link>}
              </section>
            </Content>
          </div>

        </div>
      </div>

      {!embedded && <Footer />}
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
          <span className="font-mono text-xs text-muted-foreground font-medium select-none">
            {filename}
          </span>
        )}
        <button
          onClick={handleCopy}
          aria-label={`Copy ${filename || "code example"}`}
          className="flex items-center gap-1.5 rounded-md border border-border/50 bg-secondary/50 px-2 py-1 text-xs text-muted-foreground transition-all hover:bg-muted hover:text-foreground"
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
      <pre tabIndex={0} aria-label={filename || "Code example"} className="p-5 font-mono text-sm leading-relaxed bg-[#080b0a]">
        <code className="text-muted-foreground block">
          {code.split("\n").map((line, i) => (
            <span key={i} className="ad-code-line hover:bg-muted/5 rounded px-1 -mx-1 transition-colors">
              <span aria-hidden="true" className="ad-code-gutter select-none text-muted-foreground/30 font-medium">
                {i + 1}
              </span>
              <span className="ad-code-text"><HighlightedLine line={line} language={language} /></span>
            </span>
          ))}
        </code>
      </pre>
    </div>
  );
}

// Light tokenizer for key languages
function HighlightedLine({ line, language }: { line: string; language?: string }) {
  if (!language) return <span>{line}</span>;

  const tokens: { text: string; className: string }[] = [];

  if (language === "json") {
    // Matches keys, strings, booleans, and numbers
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
        // Key
        tokens.push({ text: match[1], className: "text-purple-400 font-semibold" });
        tokens.push({ text: match[2], className: "text-foreground" });
      } else if (match[3]) {
        // String value
        tokens.push({ text: match[3], className: "text-emerald-400" });
      } else if (match[4]) {
        // Boolean or Null
        tokens.push({ text: match[4], className: "text-orange-400" });
      } else if (match[5]) {
        // Number
        tokens.push({ text: match[5], className: "text-blue-400" });
      }
      lastIndex = regex.lastIndex;
    }

    if (lastIndex < line.length) {
      tokens.push({ text: line.slice(lastIndex), className: "" });
    }
  } else if (language === "javascript" || language === "js" || language === "typescript" || language === "ts") {
    // Matches strings, keywords, built-ins, comments
    const regex = /("(?:[^"\\]|\\.)*")|('(?:[^'\\]|\\.)*')|(\`(?:[^\`\\]|\\.)*\`)|(\b(?:const|let|var|await|async|import|from|if|else|return|function|class|new|print|console)\b)|(\b(?:fetch|JSON|stringify|log|error)\b)|(\/\/.*)/g;
    let lastIndex = 0;
    let match;

    while ((match = regex.exec(line)) !== null) {
      if (match.index > lastIndex) {
        tokens.push({
          text: line.slice(lastIndex, match.index),
          className: "",
        });
      }

      if (match[1] || match[2] || match[3]) {
        // String
        tokens.push({ text: match[0], className: "text-emerald-400" });
      } else if (match[4]) {
        // Keyword
        tokens.push({ text: match[4], className: "text-purple-400" });
      } else if (match[5]) {
        // Built-in
        tokens.push({ text: match[5], className: "text-yellow-400" });
      } else if (match[6]) {
        // Comment
        tokens.push({ text: match[6], className: "text-muted-foreground/50 italic" });
      }
      lastIndex = regex.lastIndex;
    }

    if (lastIndex < line.length) {
      tokens.push({ text: line.slice(lastIndex), className: "" });
    }
  } else if (language === "python" || language === "py") {
    // Matches strings, keywords, requests functions, comments
    const regex = /("(?:[^"\\]|\\.)*")|('(?:[^'\\]|\\.)*')|(\b(?:import|from|as|if|else|elif|return|def|class|print)\b)|(\b(?:requests|post|json)\b)|(#.*)/g;
    let lastIndex = 0;
    let match;

    while ((match = regex.exec(line)) !== null) {
      if (match.index > lastIndex) {
        tokens.push({
          text: line.slice(lastIndex, match.index),
          className: "",
        });
      }

      if (match[1] || match[2]) {
        // String
        tokens.push({ text: match[0], className: "text-emerald-400" });
      } else if (match[3]) {
        // Keyword
        tokens.push({ text: match[3], className: "text-purple-400" });
      } else if (match[4]) {
        // Built-in library/func
        tokens.push({ text: match[4], className: "text-yellow-400" });
      } else if (match[5]) {
        // Comment
        tokens.push({ text: match[5], className: "text-muted-foreground/50 italic" });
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
