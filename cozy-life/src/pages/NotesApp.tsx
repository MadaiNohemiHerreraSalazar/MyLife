// Notes window for the Quick notes page.
// Keep this file in the same folder as Personal.tsx
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { format } from "date-fns";
import {
  Bold,
  ChevronLeft,
  Italic,
  List,
  ListChecks,
  ListOrdered,
  Smile,
  SquarePen,
  Strikethrough,
  Trash2,
  Underline,
} from "lucide-react";
import { useCollection } from "../lib/useCollection";

interface LongNote {
  html: string;
  folder: string;
  updatedAt: number;
}

const FONTS = [
  { label: "Default", value: "Nunito, sans-serif" },
  { label: "Cormorant", value: "Cormorant Garamond" },
  { label: "Playfair", value: "Playfair Display" },
  { label: "Lora", value: "Lora" },
  { label: "Handwritten", value: "Dancing Script" },
  { label: "Typewriter", value: "Courier New" },
];

const EMOJIS = "🌸 🎀 💗 ✨ ⭐ 🌷 🍓 🍒 🦋 🌙 ☀️ 🌈 📚 ✏️ 🎨 🧁 ☕ 🍰 🎧 🎤 🚲 🏊 🥾 🌱 🏠 💌 ✅ ❗ 😊 🥹 😍 🎉".split(" ");

const ALLOWED = new Set(["B", "STRONG", "I", "EM", "U", "S", "STRIKE", "H1", "H2", "P", "DIV", "BR", "UL", "OL", "LI", "FONT", "SPAN"]);
const KEEP_ATTRS = new Set(["data-done", "face"]);

// Quita cualquier código raro del texto guardado antes de mostrarlo
function sanitize(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.body.querySelectorAll("script,style,iframe,object,embed,svg,math").forEach((el) => el.remove());
  for (const el of Array.from(doc.body.querySelectorAll("*")).reverse()) {
    if (!ALLOWED.has(el.tagName)) {
      el.replaceWith(...Array.from(el.childNodes));
      continue;
    }
    for (const attr of Array.from(el.attributes)) {
      const isChecklist = attr.name === "class" && attr.value === "checklist";
      if (!isChecklist && !KEEP_ATTRS.has(attr.name)) el.removeAttribute(attr.name);
    }
  }
  return doc.body.innerHTML;
}

function textLines(html: string): string[] {
  const withBreaks = html.replace(/<(br|div|p|li|h1|h2|ul|ol)[^>]*>/gi, "\n$&");
  const text = new DOMParser().parseFromString(withBreaks, "text/html").body.textContent ?? "";
  return text.split("\n").map((l) => l.trim()).filter(Boolean);
}

const CSS = `
.note-body { outline: none; min-height: 18rem; word-break: break-word; }
.note-body h1 { font-size: 1.6rem; font-weight: 700; }
.note-body h2 { font-size: 1.2rem; font-weight: 700; }
.note-body ul { list-style: disc; padding-left: 1.4rem; }
.note-body ol { list-style: decimal; padding-left: 1.4rem; }
.note-body ul.checklist { list-style: none; padding-left: 0; }
.note-body ul.checklist li { position: relative; padding-left: 1.8rem; }
.note-body ul.checklist li::before {
  content: ""; position: absolute; left: 0; top: .45em; width: 1.05em; height: 1.05em;
  border: 2px solid #c97490; border-radius: 999px; cursor: pointer;
}
.note-body ul.checklist li[data-done] { opacity: .55; text-decoration: line-through; }
.note-body ul.checklist li[data-done]::before {
  content: "✓"; background: #c97490; color: white; font-size: .85em; line-height: 1.05em;
  text-align: center; width: 1.25em; height: 1.25em;
}
`;

function Tool({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onMouseDown={(e) => e.preventDefault()} // no pierde el texto seleccionado
      onClick={onClick}
      className="grid h-8 min-w-8 place-items-center rounded-lg px-1.5 font-display text-xs text-cocoa-800 hover:bg-[#f7dbe4]"
    >
      {children}
    </button>
  );
}

function Editor({ html, onSave }: { html: string; onSave: (html: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const range = useRef<Range | null>(null);
  const timer = useRef<number>();
  const pending = useRef<string | null>(null);
  const save = useRef(onSave);
  save.current = onSave;
  const [emojiOpen, setEmojiOpen] = useState(false);

  function flush() {
    window.clearTimeout(timer.current);
    if (pending.current !== null) save.current(pending.current);
    pending.current = null;
  }

  useEffect(() => {
    if (ref.current) ref.current.innerHTML = sanitize(html);
    const remember = () => {
      const sel = window.getSelection();
      if (sel?.rangeCount && ref.current?.contains(sel.anchorNode)) range.current = sel.getRangeAt(0).cloneRange();
    };
    document.addEventListener("selectionchange", remember);
    return () => {
      document.removeEventListener("selectionchange", remember);
      flush(); // guarda al cambiar de nota o salir
    };
    // el texto solo se carga una vez, para que el cursor no salte
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function changed() {
    if (!ref.current) return;
    pending.current = ref.current.innerHTML;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(flush, 700);
  }

  function run(command: string, value?: string) {
    ref.current?.focus();
    const sel = window.getSelection();
    if (range.current && sel) {
      sel.removeAllRanges();
      sel.addRange(range.current);
    }
    document.execCommand(command, false, value);
    changed();
  }

  const currentList = () => {
    const node = window.getSelection()?.anchorNode;
    const el = node instanceof Element ? node : node?.parentElement;
    const list = el?.closest("ul");
    return list && ref.current?.contains(list) ? list : null;
  };

  function checklist() {
    ref.current?.focus();
    const list = currentList();
    if (list && !list.classList.contains("checklist")) list.classList.add("checklist");
    else {
      run("insertUnorderedList");
      currentList()?.classList.add("checklist");
    }
    changed();
  }

  function toggleCheck(e: MouseEvent) {
    const li = (e.target as HTMLElement).closest("li");
    if (!li?.parentElement?.classList.contains("checklist")) return;
    if (e.clientX - li.getBoundingClientRect().left > 24) return;
    li.toggleAttribute("data-done");
    changed();
  }

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center gap-1 border-b border-cocoa/15 px-2 py-1.5">
        <Tool label="Title" onClick={() => run("formatBlock", "h1")}>Title</Tool>
        <Tool label="Heading" onClick={() => run("formatBlock", "h2")}>Head</Tool>
        <Tool label="Body text" onClick={() => run("formatBlock", "div")}>Body</Tool>
        <select
          aria-label="Font"
          value=""
          onChange={(e) => run("fontName", e.target.value)}
          className="h-8 rounded-lg border border-cocoa/20 bg-[#f7efe6] px-1 font-display text-xs text-cocoa-800"
        >
          <option value="" disabled>Font</option>
          {FONTS.map((f) => (
            <option key={f.label} value={f.value}>{f.label}</option>
          ))}
        </select>
        <Tool label="Bold" onClick={() => run("bold")}><Bold size={15} /></Tool>
        <Tool label="Italic" onClick={() => run("italic")}><Italic size={15} /></Tool>
        <Tool label="Underline" onClick={() => run("underline")}><Underline size={15} /></Tool>
        <Tool label="Strikethrough" onClick={() => run("strikeThrough")}><Strikethrough size={15} /></Tool>
        <Tool label="Checklist" onClick={checklist}><ListChecks size={16} /></Tool>
        <Tool label="Bulleted list" onClick={() => run("insertUnorderedList")}><List size={16} /></Tool>
        <Tool label="Numbered list" onClick={() => run("insertOrderedList")}><ListOrdered size={16} /></Tool>
        <Tool label="Emoji" onClick={() => setEmojiOpen(!emojiOpen)}><Smile size={16} /></Tool>
      </div>

      {emojiOpen && (
        <div className="flex flex-wrap gap-1 border-b border-cocoa/15 bg-[#f7efe6] p-2">
          {EMOJIS.map((emoji) => (
            <Tool key={emoji} label={emoji} onClick={() => run("insertText", emoji)}>
              <span className="text-lg">{emoji}</span>
            </Tool>
          ))}
        </div>
      )}

      <div
        ref={ref}
        role="textbox"
        aria-multiline="true"
        aria-label="Note"
        contentEditable
        suppressContentEditableWarning
        onInput={changed}
        onClick={toggleCheck}
        onKeyUp={(e) => {
          // una línea nueva en el checklist empieza sin marcar
          if (e.key !== "Enter") return;
          const node = window.getSelection()?.anchorNode;
          const li = (node instanceof Element ? node : node?.parentElement)?.closest("li");
          if (li && !li.textContent) li.removeAttribute("data-done");
        }}
        onPaste={(e) => {
          e.preventDefault();
          document.execCommand("insertText", false, e.clipboardData.getData("text/plain"));
        }}
        className="note-body flex-1 overflow-y-auto p-6 text-sm leading-7 text-cocoa-800"
      />
    </div>
  );
}

export default function NotesApp() {
  const col = useCollection<LongNote>("longNotes");
  const [folder, setFolder] = useState("All");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  const folders = [...new Set(col.items.map((n) => n.folder).filter(Boolean))].sort();
  const shown = col.items
    .filter((n) => folder === "All" || n.folder === folder)
    .filter((n) => textLines(n.html).join(" ").toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => b.updatedAt - a.updatedAt);
  const open = col.items.find((n) => n.id === openId);

  async function newNote() {
    const id = `note-${Date.now()}`;
    await col.set(id, { html: "", folder: folder === "All" ? "" : folder, updatedAt: Date.now() });
    setQuery("");
    setOpenId(id);
  }

  function moveTo(value: string) {
    if (!open) return;
    const name = value === "__new" ? window.prompt("Folder name")?.trim() : value;
    if (name === undefined) return;
    if (folder !== "All") setFolder(name || "All");
    void col.update(open.id, { folder: name });
  }

  async function removeNote() {
    if (!open || !window.confirm("Delete this note?")) return;
    setOpenId(null);
    await col.remove(open.id);
  }

  return (
    <div className="overflow-hidden rounded-3xl border-2 border-cocoa/35 bg-[#f7efe6] shadow-cozy">
      <style>{CSS}</style>
      <div className="flex items-center justify-between gap-2 border-b border-cocoa/15 px-5 py-3 font-display text-sm text-cocoa-800">
        <span>
          Personal <span className="px-1.5 text-cocoa-300">/</span> Notes
        </span>
        <button type="button" onClick={newNote} className="cozy-btn !px-4 !py-1.5 text-xs">
          <SquarePen size={14} /> New
        </button>
      </div>

      <div aria-hidden="true" className="h-24 border-b border-cocoa/15 bg-gradient-to-br from-[#f2dbe4] via-[#f7efe6] to-[#fdf3f6]" />

      <div className="bg-[#f7efe6] px-5 pt-6 md:px-9">
        <h2 className="font-display text-4xl text-cocoa-800">Notes</h2>
        <div className="mt-3 flex gap-8 border-b border-cocoa/15 pb-5 text-sm">
          <div>
            <div className="text-cocoa-300">Folder</div>
            <div className="font-display text-cocoa-800">{folder}</div>
          </div>
          <div>
            <div className="text-cocoa-300">Notes</div>
            <div className="font-display text-cocoa-800">{shown.length}</div>
          </div>
        </div>
      </div>

      <div className="flex min-h-[24rem] flex-col gap-5 p-5 md:flex-row md:px-9">
        <aside className={`${open ? "hidden md:flex" : "flex"} w-full flex-col gap-3 md:w-60 md:shrink-0`}>
          <input className="w-full border-b border-cocoa/20 bg-transparent px-1 pb-1.5 text-sm outline-none focus:border-[#c97490]" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search..." />
          <div className="flex flex-wrap gap-1">
            {["All", ...folders].map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFolder(f)}
                className={`rounded-full px-2.5 py-0.5 font-display text-[11px] text-cocoa-800 ${
                  folder === f ? "bg-[#f2c6d4]" : "hover:bg-[#fdf3f6]"
                }`}
              >
                {f}
              </button>
            ))}
          </div>
          <ul className="max-h-[30rem] space-y-1 overflow-y-auto">
            {shown.map((n) => {
              const [title, preview] = textLines(n.html);
              return (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => setOpenId(n.id)}
                    className={`w-full rounded-xl px-3 py-2 text-left ${openId === n.id ? "bg-[#fdf3f6] shadow-cozy" : "hover:bg-[#fdf3f6]"}`}
                  >
                    <span className="block truncate font-display text-sm text-cocoa-800">{title || "New note"}</span>
                    <span className="block truncate text-[11px] text-cocoa">
                      {format(n.updatedAt, "dd/MM/yyyy")} {preview}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {shown.length === 0 && <p className="px-1 text-xs text-cocoa-300">No notes yet.</p>}
        </aside>

        {open ? (
          <div className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-cocoa/15 bg-[#fffaf7]">
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 pt-2 text-[11px] text-cocoa-300">
              <button type="button" onClick={() => setOpenId(null)} className="inline-flex items-center text-cocoa md:hidden">
                <ChevronLeft size={14} /> Notes
              </button>
              <span>{format(open.updatedAt, "MMMM d, yyyy · h:mm a")}</span>
              <span className="flex items-center gap-1.5">
                <select
                  aria-label="Folder"
                  value={open.folder}
                  onChange={(e) => moveTo(e.target.value)}
                  className="rounded-lg border border-cocoa/20 bg-[#f7efe6] px-1 py-0.5 text-cocoa-800"
                >
                  <option value="">No folder</option>
                  {folders.map((f) => (
                    <option key={f} value={f}>{f}</option>
                  ))}
                  <option value="__new">+ New folder…</option>
                </select>
                <button type="button" onClick={removeNote} aria-label="Delete note" className="p-1 hover:text-berry">
                  <Trash2 size={15} />
                </button>
              </span>
            </div>
            <Editor
              key={open.id}
              html={open.html}
              onSave={(html) => {
                // si la nota fue borrada, no hay nada que guardar
                void col.update(open.id, { html, updatedAt: Date.now() }).catch(() => {});
              }}
            />
          </div>
        ) : (
          <div className="hidden flex-1 items-center justify-center p-6 text-sm text-cocoa-300 md:flex">
            Pick a note or create a new one 🌸
          </div>
        )}
      </div>
    </div>
  );
}