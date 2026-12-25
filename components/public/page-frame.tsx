import type { ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import "./public-pages.css";

export function PageFrame({
  title,
  description,
  children,
  article = false,
}: {
  active: string;
  title: string;
  description?: string;
  children: ReactNode;
  article?: boolean;
}) {
  return (
    <div className="axon-public">
      <a className="ap-skip" href="#public-content">
        Skip to content
      </a>
      <Header />
      <main
        id="public-content"
        className={article ? "ap-main ap-article-main" : "ap-main"}
        tabIndex={-1}
      >
        <header className="ap-heading">
          <h1>{title}</h1>
          {description && <p>{description}</p>}
        </header>
        {children}
      </main>
      <Footer />
    </div>
  );
}
export function ContactLink({
  children = "Talk to the team",
}: {
  children?: ReactNode;
}) {
  return (
    <a className="ap-action" href="mailto:axonapiai2026@gmail.com">
      {children}
      <ArrowUpRight size={16} aria-hidden="true" />
    </a>
  );
}
