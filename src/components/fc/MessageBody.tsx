/*
 * The text of a discussion message: Markdown (GitHub flavour) rendered without raw HTML, with the mentions of Tower
 * (its docs/discussions.md): `<@account_id>` for a person, `<#short_id>` for a fact-check. Only the mentions Tower
 * recorded (they exist) become chips or links; anything else stays plain text.
 */
import * as React from 'react';
import Markdown, { defaultUrlTransform, type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { safeUrl } from '@/lib/labels.js';

const PERSON = /<@(\d{1,18})>/g;
const CASE = /<#([0-9a-fA-F]{6,8})>/g;

/* Mentions become Markdown links with our own schemes, rendered by the `a` component below. */
export function withMentions(body: string, people: string[], cases: string[], names: Map<string, string>): string {
  return body
    .replace(PERSON, (all, id: string) => (people.includes(id) ? `[@${escape(names.get(id) ?? 'membre')}](mention:${id})` : all))
    .replace(CASE, (all, id: string) => (cases.includes(id.toLowerCase()) ? `[#${id.toLowerCase()}](/fact-checks/${id.toLowerCase()})` : all));
}

const escape = (text: string) => text.replace(/[\[\]\\*_`]/g, (c) => `\\${c}`);

const urlTransform = (url: string) => (url.startsWith('mention:') ? url : defaultUrlTransform(url));

const components: Components = {
  a: ({ href, children }) => {
    if (href?.startsWith('mention:')) {
      return <span className="rounded bg-primary/10 px-1 font-medium text-primary">{children}</span>;
    }
    if (href?.startsWith('/fact-checks/')) {
      return <a href={href} className="font-medium text-primary underline-offset-4 hover:underline">{children}</a>;
    }
    const url = safeUrl(href);
    if (!url) return <>{children}</>;
    return <a href={url} rel="noopener noreferrer nofollow ugc" target="_blank" className="text-primary underline underline-offset-4">{children}</a>;
  },
  p: ({ children }) => <p className="my-2 first:mt-0 last:mb-0 whitespace-pre-line">{children}</p>,
  ul: ({ children }) => <ul className="my-2 list-disc pl-5">{children}</ul>,
  ol: ({ children }) => <ol className="my-2 list-decimal pl-5">{children}</ol>,
  li: ({ children }) => <li className="my-0.5">{children}</li>,
  blockquote: ({ children }) => <blockquote className="my-2 border-l-2 pl-3 text-muted-foreground">{children}</blockquote>,
  code: ({ children }) => <code className="rounded bg-background/70 px-1 py-0.5 font-mono text-[13px]">{children}</code>,
  pre: ({ children }) => <pre className="my-2 overflow-x-auto rounded-md bg-background/70 p-3 font-mono text-[13px] [&_code]:bg-transparent [&_code]:p-0">{children}</pre>,
  // Headings stay modest inside a message: bold text, no page-level titles.
  h1: ({ children }) => <p className="my-2 font-semibold">{children}</p>,
  h2: ({ children }) => <p className="my-2 font-semibold">{children}</p>,
  h3: ({ children }) => <p className="my-2 font-semibold">{children}</p>,
  h4: ({ children }) => <p className="my-2 font-semibold">{children}</p>,
  h5: ({ children }) => <p className="my-2 font-semibold">{children}</p>,
  h6: ({ children }) => <p className="my-2 font-semibold">{children}</p>,
  hr: () => <hr className="my-3 border-border" />,
  img: ({ alt }) => <>{alt ? `[${alt}]` : null}</>,   // no remote images in messages
  table: ({ children }) => <div className="my-2 overflow-x-auto"><table className="text-sm [&_td]:border [&_td]:px-2 [&_td]:py-1 [&_th]:border [&_th]:px-2 [&_th]:py-1">{children}</table></div>,
};

export function MessageBody({ body, people, cases, names }: { body: string; people: string[]; cases: string[]; names: Map<string, string> }) {
  return (
    <div className="break-words">
      <Markdown remarkPlugins={[remarkGfm]} skipHtml urlTransform={urlTransform} components={components}>
        {withMentions(body, people, cases, names)}
      </Markdown>
    </div>
  );
}
