import { memo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize from 'rehype-sanitize';
import { rehypeStudyBlocks, resolveStudyLink, sanitizeSchema } from './markdown';

const components = {
  a: ({ href, children, node, ...rest }: { href?: string; id?: string; children?: React.ReactNode; node?: unknown }) => {
    void node;
    // Keep published GOLD anchors attached to standalone bold titles. The
    // reader separately validates the exact title shape and unique target.
    if (!href && rest.id && /^T\d{2}-E\d{2}-R\d{3}$/.test(rest.id) && !children) return <a id={rest.id} />;
    const target = resolveStudyLink(href);
    if (target.type === 'external') {
      return (
        <a {...rest} href={href} target="_blank" rel="noopener noreferrer">
          {children}
        </a>
      );
    }
    if (target.type === 'none') return <span>{children}</span>;
    return (
      <a {...rest} href={href} data-study-link="true">
        {children}
      </a>
    );
  },
  table: ({ children, node, ...rest }: { children?: React.ReactNode; node?: unknown }) => {
    void node;
    return (
      <div className="study-table-wrap">
        <table {...rest}>{children}</table>
      </div>
    );
  },
};

const focusedComponents={...components,a:({href,children,node,...rest}:{href?:string;id?:string;children?:React.ReactNode;node?:unknown})=>{
  if((!href&&rest.id)||resolveStudyLink(href).type==='external')return components.a({href,children,node,...rest});
  return <span>{children}</span>;
}};
/**
 * Renders one immutable document version. It is memoised on `body` so React never re-renders
 * it while the reader adds or removes highlight marks directly in the DOM.
 */
const MarkdownBody = memo(function MarkdownBody({ body,focused=false }: { body: string;focused?:boolean }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      rehypePlugins={[rehypeRaw, [rehypeSanitize, sanitizeSchema], rehypeStudyBlocks]}
      components={focused?focusedComponents:components}
    >
      {body}
    </ReactMarkdown>
  );
});

export default MarkdownBody;
