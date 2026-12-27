import { EditorState, type Extension } from "@codemirror/state";
import { EditorView } from "@codemirror/view";

type Props = { value: string; onChange: (value: string) => void; extensions: Extension[] };

// jsdom cannot lay out CodeMirror. Read the real content attributes so these
// form tests would also catch a label set only on the outer wrapper.
export default function CodeEditor({ value, onChange, extensions }: Props) {
  const attributes = EditorState.create({ extensions }).facet(EditorView.contentAttributes);
  const label = attributes.flatMap((entry) => typeof entry === "function" ? [] : [entry["aria-label"]]).find(Boolean);
  return <textarea aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} />;
}
