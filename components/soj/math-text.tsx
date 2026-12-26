import katex from "katex";
import MarkdownIt from "markdown-it";
import "katex/dist/katex.min.css";

// Parse Markdown and TeX together so code fences and backticks remain literal.
// Raw HTML is escaped. Do not fetch author-controlled images during preview.
const markdown = new MarkdownIt({ html: false, breaks: true }).disable("image");
markdown.inline.ruler.before("escape", "math", (state, silent) => {
  const start = state.pos;
  if (state.src[start] !== "$") return false;
  const delimiter = state.src.startsWith("$$", start) ? "$$" : "$";
  const from = start + delimiter.length;
  let end = state.src.indexOf(delimiter, from);
  while (end >= 0 && state.src[end - 1] === "\\") end = state.src.indexOf(delimiter, end + 1);
  if (end <= from || end + delimiter.length > state.posMax) return false;
  const formula = state.src.slice(from, end);
  if (delimiter === "$" && formula.includes("\n")) return false;
  if (!silent) {
    const token = state.push("math", "span", 0);
    token.markup = delimiter;
    token.content = formula;
  }
  state.pos = end + delimiter.length;
  return true;
});

markdown.renderer.rules.math = (tokens, index, _options, env) => {
  const token = tokens[index];
  return renderMath(token.content, token.markup === "$$", (env as { errors: string[] }).errors);
};

function renderMath(segment: string, displayMode: boolean, errors: string[]) {
  const options = { displayMode, trust: false, strict: false, output: "html" as const };
  try {
    return katex.renderToString(segment, { ...options, throwOnError: true });
  } catch (error) {
    if (!(error instanceof katex.ParseError)) throw error;
    errors.push(error.message);
    // KaTeX escapes the invalid source and tooltip; error messages below use React text.
    return katex.renderToString(segment, { ...options, throwOnError: false });
  }
}

export function MathText({ text, className, errorLabel }: { text: string; className?: string; errorLabel?: string }) {
  const errors: string[] = [];
  const html = markdown.render(text, { errors });
  return (
    <div className={className}>
      <div
        className="grid min-w-0 gap-3 break-words leading-7 [&_a]:text-soj-accent [&_a]:underline [&_blockquote]:border-l-2 [&_blockquote]:pl-3 [&_code]:font-mono [&_code]:text-sm [&_h1]:text-xl [&_h2]:text-lg [&_h3]:text-base [&_ol]:list-decimal [&_ol]:pl-5 [&_pre]:overflow-x-auto [&_pre]:rounded-soj-sm [&_pre]:bg-soj-bg/60 [&_pre]:p-3 [&_table]:block [&_table]:overflow-auto [&_td]:border [&_td]:p-2 [&_th]:border [&_th]:p-2 [&_ul]:list-disc [&_ul]:pl-5 [&_.katex-display]:overflow-x-auto [&_:is(h1,h2,h3,h4,h5,h6,strong)]:font-semibold"
        dangerouslySetInnerHTML={{ __html: html }}
      />
      {errorLabel && errors.length > 0 ? (
        <ul className="mt-2 grid gap-1 text-xs text-soj-danger" aria-live="polite">
          {errors.map((error, index) => <li key={index}>{errorLabel}: {error}</li>)}
        </ul>
      ) : null}
    </div>
  );
}
