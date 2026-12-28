"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

import { integrationExample } from "@/lib/integration-example";

const pythonExample = [
  "# Run on your server. Keep the API key out of browser code.",
  "import json",
  "import os",
  "from urllib.error import HTTPError",
  "from urllib.request import Request, urlopen",
  "",
  "action_id = \"orders-email-0001\"  # Keep stable across retries",
  "agent_output = {",
  "    \"to\": \"customer@example.com\",",
  "    \"message\": \"Your order is ready.\",",
  "}",
  "payload = {",
  "    \"agent_id\": \"orders-agent\",",
  "    \"action_type\": \"email_send\",",
  "    \"content\": agent_output,",
  "    \"mode\": \"validate_only\",",
  "}",
  "request = Request(",
  "    \"https://axon-n8n-production-1512.up.railway.app/webhook/validate\",",
  "    data=json.dumps(payload).encode(),",
  "    headers={",
  "        \"Authorization\": f\"Bearer {os.environ['AXON_API_KEY']}\",",
  "        \"Content-Type\": \"application/json\",",
  "        \"Idempotency-Key\": action_id,",
  "    },",
  "    method=\"POST\",",
  ")",
  "try:",
  "    with urlopen(request, timeout=25) as response:",
  "        result = json.loads(response.read())",
  "except HTTPError as error:",
  "    raise RuntimeError(f\"Axon returned HTTP {error.code}\") from error",
  "",
  "if result.get(\"validated\") is True and result.get(\"status\") == \"PASS\":",
  "    execute_once(action_id, agent_output)",
  "else:",
  "    hold_for_review(action_id, result)",
].join("\n");

const examples = {
  ts: { label: "validate.ts", code: integrationExample },
  py: { label: "validate.py", code: pythonExample },
} as const;

type ExampleLanguage = keyof typeof examples;

export function CodeSection() {
  const [activeLanguage, setActiveLanguage] = useState<ExampleLanguage>("ts");
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const activeExample = examples[activeLanguage];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeExample.code);
      setCopyState("copied");
    } catch {
      setCopyState("failed");
    }
    window.setTimeout(() => setCopyState("idle"), 2200);
  };

  return (
    <section className="relative px-6 py-16">
      <div className="mx-auto max-w-6xl">
        <div className="grid min-w-0 grid-cols-1 items-center gap-10 lg:grid-cols-2">
          <div className="min-w-0">
            <h2 className="mb-4 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              One POST. Any stack.
            </h2>
            <p className="mb-6 text-lg text-muted-foreground">
              Send proposed actions for validation before your agent executes them.
              Works with any language or framework.
            </p>
            <ul className="space-y-3 text-muted-foreground">
              <li className="flex items-center gap-3">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/20 text-xs text-primary" aria-hidden="true">
                  1
                </span>
                Choose who owns execution
              </li>
              <li className="flex items-center gap-3">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/20 text-xs text-primary" aria-hidden="true">
                  2
                </span>
                Send the agent output to /validate
              </li>
              <li className="flex items-center gap-3">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/20 text-xs text-primary" aria-hidden="true">
                  3
                </span>
                Execute only on PASS
              </li>
            </ul>
          </div>

          <div className="min-w-0">
            <div className="overflow-hidden rounded-2xl border border-border bg-card">
              <div className="flex min-w-0 items-center justify-between gap-3 border-b border-border px-3 sm:px-4">
                <div className="flex min-w-0 items-center gap-1" role="group" aria-label="Choose code language">
                  {(Object.keys(examples) as ExampleLanguage[]).map((language) => {
                    const example = examples[language];
                    const selected = activeLanguage === language;
                    return (
                      <button
                        key={language}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => {
                          setActiveLanguage(language);
                          setCopyState("idle");
                        }}
                        className={
                          "relative my-1 rounded-md px-3 py-3 font-mono text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary " +
                          (selected
                            ? "bg-primary/10 text-primary"
                            : "text-muted-foreground hover:bg-muted hover:text-foreground")
                        }
                      >
                        {example.label}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={handleCopy}
                  aria-label={"Copy " + activeExample.label + " example"}
                  className="flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-2 font-mono text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  {copyState === "copied" ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Copy
                    </>
                  )}
                </button>
              </div>

              <pre
                tabIndex={0}
                aria-label={activeExample.label + " integration example"}
                className="m-0 max-w-full overflow-x-hidden whitespace-pre-wrap p-4 font-mono text-xs leading-relaxed sm:p-5"
              >
                <code className="block text-muted-foreground">
                  {activeExample.code.split("\n").map((line, index) => (
                    <span key={index} className="grid min-w-0 grid-cols-[1.5rem_minmax(0,1fr)] gap-3">
                      <span className="select-none text-right text-muted-foreground/50" aria-hidden="true">
                        {index + 1}
                      </span>
                      <span className="min-w-0 whitespace-pre-wrap break-words">{line || " "}</span>
                    </span>
                  ))}
                </code>
              </pre>

              <div
                className="flex flex-wrap gap-x-4 gap-y-2 border-t border-border px-4 py-3 font-mono text-[10px] text-muted-foreground sm:px-5"
                aria-label="Example response statuses"
              >
                <span className="text-primary">200 PASS</span>
                <span>403 BLOCK</span>
                <span>202 ASYNC FLAG</span>
              </div>
              <span className="sr-only" role="status" aria-live="polite">
                {copyState === "copied"
                  ? activeExample.label + " copied."
                  : copyState === "failed"
                    ? "Copy unavailable. Select and copy the code manually."
                    : ""}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
