import { useEditor, EditorContent, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import { useCallback, useMemo } from "react";
import {
  Bold,
  Code,
  Heading2,
  Heading3,
  Italic,
  Link2,
  List,
  ListOrdered,
  Quote,
  Redo2,
  Strikethrough,
  Undo2,
} from "lucide-react";
import { cx } from "./ui";

const CSS = `
.rte .ProseMirror{min-height:var(--rte-min,180px);outline:none;padding:2px 0;color:#F5F7F8;font-size:15px;line-height:1.65}
.rte .ProseMirror > * + *{margin-top:.6em}
.rte .ProseMirror h2{font-family:"Barlow Condensed",sans-serif;font-style:italic;font-weight:800;text-transform:uppercase;font-size:1.6rem;line-height:1.05;margin-top:1.1em;letter-spacing:-.01em}
.rte .ProseMirror h3{font-family:"Barlow Condensed",sans-serif;font-style:italic;font-weight:700;text-transform:uppercase;font-size:1.18rem;line-height:1.15;margin-top:1em;color:#F5F7F8}
.rte .ProseMirror ul{list-style:disc;padding-left:1.25rem}
.rte .ProseMirror ol{list-style:decimal;padding-left:1.25rem}
.rte .ProseMirror li{margin:.22em 0}
.rte .ProseMirror blockquote{border-left:3px solid #19E0D5;padding-left:.9rem;color:#94A0AD;font-style:italic}
.rte .ProseMirror code{background:#0B0E12;border:1px solid #262C34;border-radius:3px;padding:.1em .35em;font-size:.86em;color:#19E0D5}
.rte .ProseMirror pre{background:#0B0E12;border:1px solid #262C34;border-radius:4px;padding:.75rem;overflow:auto}
.rte .ProseMirror a{color:#19E0D5;text-decoration:underline;text-underline-offset:3px}
.rte .ProseMirror hr{border-color:#262C34}
.rte .ProseMirror p.is-editor-empty:first-child::before{content:attr(data-placeholder);color:#5C6673;float:left;height:0;pointer-events:none}
`;

function TB({
  on,
  active,
  label,
  children,
}: {
  on: () => void;
  active?: boolean;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={!!active}
      onMouseDown={(e) => e.preventDefault()}
      onClick={on}
      className={cx(
        "flex h-9 w-9 items-center justify-center rounded-[3px] border transition-colors duration-150",
        active
          ? "border-signal/60 bg-signal/15 text-signal"
          : "border-transparent text-screen hover:border-engrave hover:bg-plate hover:text-chalk",
      )}
    >
      {children}
    </button>
  );
}

export function RichEditor({
  value,
  onChange,
  placeholder = "Écris ici…",
  minHeight = 180,
  editable = true,
}: {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  minHeight?: number;
  editable?: boolean;
}) {
  const extensions = useMemo(
    () => [
      StarterKit,
      Link.configure({ openOnClick: false, autolink: true, HTMLAttributes: { rel: "noopener noreferrer" } }),
    ],
    [],
  );

  const editor = useEditor({
    extensions,
    content: value || "",
    editable,
    editorProps: {
      attributes: {
        "data-placeholder": placeholder,
        "aria-label": "Éditeur de texte riche",
      },
    },
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
  });

  const addLink = useCallback(() => {
    if (!editor) return;
    const prev = editor.getAttributes("link").href as string | undefined;
    const url = window.prompt("Adresse du lien", prev || "https://");
    if (url === null) return;
    if (url === "") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
  }, [editor]);

  return (
    <div className="rte rounded-[4px] border border-engrave bg-[#0b0e12] focus-within:border-signal/60">
      <style>{CSS}</style>
      {editor && (
        <div className="flex flex-wrap items-center gap-0.5 border-b border-engrave bg-[#0e1218] px-1.5 py-1.5">
          <TB label="Titre" active={editor.isActive("heading", { level: 2 })} on={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}>
            <Heading2 size={15} />
          </TB>
          <TB label="Sous-titre" active={editor.isActive("heading", { level: 3 })} on={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}>
            <Heading3 size={15} />
          </TB>
          <span className="mx-1 h-5 w-px bg-engrave" />
          <TB label="Gras" active={editor.isActive("bold")} on={() => editor.chain().focus().toggleBold().run()}>
            <Bold size={15} />
          </TB>
          <TB label="Italique" active={editor.isActive("italic")} on={() => editor.chain().focus().toggleItalic().run()}>
            <Italic size={15} />
          </TB>
          <TB label="Barré" active={editor.isActive("strike")} on={() => editor.chain().focus().toggleStrike().run()}>
            <Strikethrough size={15} />
          </TB>
          <TB label="Lien" active={editor.isActive("link")} on={addLink}>
            <Link2 size={15} />
          </TB>
          <span className="mx-1 h-5 w-px bg-engrave" />
          <TB label="Liste à puces" active={editor.isActive("bulletList")} on={() => editor.chain().focus().toggleBulletList().run()}>
            <List size={15} />
          </TB>
          <TB label="Liste numérotée" active={editor.isActive("orderedList")} on={() => editor.chain().focus().toggleOrderedList().run()}>
            <ListOrdered size={15} />
          </TB>
          <TB label="Citation" active={editor.isActive("blockquote")} on={() => editor.chain().focus().toggleBlockquote().run()}>
            <Quote size={15} />
          </TB>
          <TB label="Code" active={editor.isActive("codeBlock")} on={() => editor.chain().focus().toggleCodeBlock().run()}>
            <Code size={15} />
          </TB>
          <span className="mx-1 h-5 w-px bg-engrave" />
          <TB label="Annuler" on={() => editor.chain().focus().undo().run()}>
            <Undo2 size={15} />
          </TB>
          <TB label="Rétablir" on={() => editor.chain().focus().redo().run()}>
            <Redo2 size={15} />
          </TB>
        </div>
      )}
      <div style={{ ["--rte-min" as any]: `${minHeight}px` }}>
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}

export type { Editor };
