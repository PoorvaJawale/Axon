"use client";

import { useState } from "react";
import { Copy, Check } from "lucide-react";

import { integrationExample } from "@/lib/integration-example";

const codeExample = integrationExample;

export function CodeSection() {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try { await navigator.clipboard.writeText(codeExample); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { setCopied(false); }
  };

  return (
    <section className="relative px-6 py-16">
      <div className="mx-auto max-w-6xl">
        <div className="grid min-w-0 grid-cols-1 items-center gap-10 lg:grid-cols-2">
          <div>
            <h2 className="mb-4 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              One POST. Any stack.
            </h2>
            <p className="mb-6 text-lg text-muted-foreground">
              Send proposed actions for validation before your agent executes them.
              Works with any language or framework.
            </p>
            <ul className="space-y-3 text-muted-foreground">
              <li className="flex items-center gap-3">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/20 text-xs text-primary">
                  1
                </span>
                Choose who owns execution
              </li>
              <li className="flex items-center gap-3">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/20 text-xs text-primary">
                  2
                </span>
                Send the agent output to /validate
              </li>
              <li className="flex items-center gap-3">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/20 text-xs text-primary">
                  3
                </span>
                Execute only on PASS
              </li>
            </ul>
          </div>

          <div className="relative min-w-0">
            <div className="overflow-hidden rounded-2xl border border-border bg-card">
              <div className="flex items-center justify-between border-b border-border px-4 py-3">
                <div className="flex items-center gap-2">
                  <div className="h-3 w-3 rounded-full bg-red-500/80" />
                  <div className="h-3 w-3 rounded-full bg-yellow-500/80" />
                  <div className="h-3 w-3 rounded-full bg-green-500/80" />
                </div>
                <span className="font-mono text-xs text-muted-foreground">
                  validate.ts
                </span>
                <button
                  onClick={handleCopy}
                  className="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy
                    </>
                  )}
                </button>
              </div>
              <pre tabIndex={0} aria-label="Scrollable TypeScript integration example" className="max-h-[280px] overflow-auto p-4 font-mono text-xs leading-relaxed">
                <code className="text-muted-foreground">
                  {codeExample.split("\n").map((line, i) => (
                    <span key={i} className="block">
                      <span className="mr-4 inline-block w-6 select-none text-right text-muted-foreground/50">
                        {i + 1}
                      </span>
                      {line}
                    </span>
                  ))}
                </code>
              </pre>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
