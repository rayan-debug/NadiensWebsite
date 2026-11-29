'use client';
import { useEditor, EditorContent, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Paragraph from '@tiptap/extension-paragraph';

/** Paragraphs can carry a style: "lead" (large opening) or "callout" (shaded note). */
const StyledParagraph = Paragraph.extend({
  addAttributes() {
    return {
      class: {
        default: null,
        parseHTML: (el) => (['lead', 'callout'].includes(el.getAttribute('class') ?? '') ? el.getAttribute('class') : null),
        renderHTML: (attrs) => (attrs.class ? { class: attrs.class } : {}),
      },
    };
  },
});
import Image from '@tiptap/extension-image';
import Youtube from '@tiptap/extension-youtube';
import { Placeholder } from '@tiptap/extension-placeholder';
import { Table, TableRow, TableCell, TableHeader } from '@tiptap/extension-table';
import { useEffect, useRef, useState } from 'react';
import { MediaLibraryModal, uploadFile } from './MediaPicker';
import type { MediaSummary } from '@/lib/media-summary';
import { Modal, useToast } from './ui';

/**
 * Rich-text editor. Writes clean HTML into a hidden input called `name`.
 * The server sanitises it again before saving.
 */
export function RichEditor({ name, initial, placeholder, compact, onUpdate }: { name: string; initial: string; placeholder?: string; compact?: boolean; onUpdate?: (html: string) => void }) {
  const hidden = useRef<HTMLInputElement>(null);
  const [library, setLibrary] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [videoOpen, setVideoOpen] = useState(false);
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StyledParagraph,
      StarterKit.configure({ paragraph: false, heading: { levels: [2, 3, 4] }, link: { openOnClick: false, autolink: true, HTMLAttributes: { rel: 'noopener noreferrer' } } }),
      Image.configure({ inline: false }),
      Youtube.configure({ nocookie: true, modestBranding: true }),
      Placeholder.configure({ placeholder: placeholder ?? 'Start writing…' }),
      Table.configure({ resizable: false }), TableRow, TableHeader, TableCell,
    ],
    content: initial || '',
    onUpdate: ({ editor }) => {
      const html = editor.isEmpty ? '' : editor.getHTML();
      if (hidden.current) {
        hidden.current.value = html;
        hidden.current.dispatchEvent(new Event('input', { bubbles: true }));
      }
      onUpdate?.(html);
    },
  });

  useEffect(() => { if (hidden.current && editor) hidden.current.value = editor.isEmpty ? '' : editor.getHTML(); }, [editor]);

  const insertImage = (src: string, alt: string) => editor?.chain().focus().setImage({ src, alt }).run();
  const uploadImage = async (f: File) => {
    try {
      const m = await uploadFile(f);
      insertImage(editorImageSrc(m), m.alt || m.title);
      toast('Image added.');
    } catch (e) { toast((e as Error).message, 'error'); }
  };

  return (
    <div className={`rte${compact ? ' compact' : ''}`}>
      <input type="hidden" name={name} ref={hidden} defaultValue={initial} />
      {editor && <Toolbar editor={editor} compact={compact} onImage={() => setLibrary(true)} onUpload={() => fileRef.current?.click()} onLink={() => setLinkOpen(true)} onVideo={() => setVideoOpen(true)} />}
      <div className="rte-content prose" style={{ maxWidth: 'none' }}><EditorContent editor={editor} /></div>
      <input ref={fileRef} type="file" accept=".jpg,.jpeg,.png,.webp" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadImage(f); e.target.value = ''; }} />
      {library && <MediaLibraryModal kind="image" onClose={() => setLibrary(false)} onPick={(m) => { setLibrary(false); insertImage(editorImageSrc(m), m.alt || m.title); }} />}
      {linkOpen && editor && <LinkDialog editor={editor} onClose={() => setLinkOpen(false)} />}
      {videoOpen && editor && <VideoDialog editor={editor} onClose={() => setVideoOpen(false)} />}
    </div>
  );
}

/** Article images use the 1600px WebP rendition (or the full size if smaller). */
function editorImageSrc(m: MediaSummary) {
  if (!m.thumb || !m.width) return m.url;
  return `/media/${m.id}/w${Math.min(1600, m.width)}.webp`;
}

function Toolbar({ editor, compact, onImage, onUpload, onLink, onVideo }: { editor: Editor; compact?: boolean; onImage: () => void; onUpload: () => void; onLink: () => void; onVideo: () => void }) {
  const [, force] = useState(0);
  useEffect(() => {
    const f = () => force((n) => n + 1);
    editor.on('selectionUpdate', f); editor.on('transaction', f);
    return () => { editor.off('selectionUpdate', f); editor.off('transaction', f); };
  }, [editor]);
  const B = ({ on, active, label, title }: { on: () => void; active?: boolean; label: React.ReactNode; title: string }) => (
    <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={on} aria-pressed={!!active} title={title} aria-label={title}>{label}</button>
  );
  const c = () => editor.chain().focus();
  const inTable = editor.isActive('table');
  return (
    <div className="rte-toolbar" role="toolbar" aria-label="Formatting">
      <B title="Paragraph" label="¶" active={editor.isActive('paragraph')} on={() => c().setParagraph().run()} />
      <B title="Lead paragraph (large opening line)" label="Lead" active={editor.isActive('paragraph', { class: 'lead' })} on={() => c().setParagraph().updateAttributes('paragraph', { class: editor.isActive('paragraph', { class: 'lead' }) ? null : 'lead' }).run()} />
      <B title="Callout (shaded note)" label="Note" active={editor.isActive('paragraph', { class: 'callout' })} on={() => c().setParagraph().updateAttributes('paragraph', { class: editor.isActive('paragraph', { class: 'callout' }) ? null : 'callout' }).run()} />
      <B title="Heading" label="H2" active={editor.isActive('heading', { level: 2 })} on={() => c().toggleHeading({ level: 2 }).run()} />
      <B title="Subheading" label="H3" active={editor.isActive('heading', { level: 3 })} on={() => c().toggleHeading({ level: 3 }).run()} />
      <span className="sep" />
      <B title="Bold" label={<b>B</b>} active={editor.isActive('bold')} on={() => c().toggleBold().run()} />
      <B title="Italic" label={<i>I</i>} active={editor.isActive('italic')} on={() => c().toggleItalic().run()} />
      <B title="Underline" label={<u>U</u>} active={editor.isActive('underline')} on={() => c().toggleUnderline().run()} />
      <B title="Link" label="Link" active={editor.isActive('link')} on={onLink} />
      <span className="sep" />
      <B title="Bulleted list" label="• List" active={editor.isActive('bulletList')} on={() => c().toggleBulletList().run()} />
      <B title="Numbered list" label="1. List" active={editor.isActive('orderedList')} on={() => c().toggleOrderedList().run()} />
      <B title="Quote" label="“ Quote" active={editor.isActive('blockquote')} on={() => c().toggleBlockquote().run()} />
      {!compact && <>
        <B title="Divider" label="—" on={() => c().setHorizontalRule().run()} />
        <span className="sep" />
        <B title="Upload image" label="Image ↑" on={onUpload} />
        <B title="Image from library" label="Library" on={onImage} />
        <B title="Embed YouTube video" label="Video" on={onVideo} />
        <B title="Insert table" label="Table" on={() => c().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()} />
        {inTable && <>
          <B title="Add row" label="+Row" on={() => c().addRowAfter().run()} />
          <B title="Add column" label="+Col" on={() => c().addColumnAfter().run()} />
          <B title="Delete row" label="−Row" on={() => c().deleteRow().run()} />
          <B title="Delete column" label="−Col" on={() => c().deleteColumn().run()} />
          <B title="Delete table" label="✕ Table" on={() => c().deleteTable().run()} />
        </>}
      </>}
      <span className="sep" />
      <B title="Undo" label="↶" on={() => c().undo().run()} />
      <B title="Redo" label="↷" on={() => c().redo().run()} />
    </div>
  );
}

function LinkDialog({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const [url, setUrl] = useState<string>(editor.getAttributes('link').href ?? '');
  const apply = () => {
    const u = url.trim();
    if (!u) editor.chain().focus().extendMarkRange('link').unsetLink().run();
    else editor.chain().focus().extendMarkRange('link').setLink({ href: /^(https?:|mailto:|\/)/.test(u) ? u : `https://${u}` }).run();
    onClose();
  };
  return (
    <Modal title="Link" size="sm" onClose={onClose} footer={<><button type="button" className="adm-btn ghost" onClick={() => { setUrl(''); editor.chain().focus().unsetLink().run(); onClose(); }}>Remove link</button><button type="button" className="adm-btn" onClick={apply}>Apply</button></>}>
      <div className="f"><label htmlFor="lnk">Web address</label><input id="lnk" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://… or /lectures/…" onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), apply())} /></div>
    </Modal>
  );
}

function VideoDialog({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const [url, setUrl] = useState('');
  const apply = () => { if (url.trim()) editor.commands.setYoutubeVideo({ src: url.trim() }); onClose(); };
  return (
    <Modal title="Embed a YouTube video" size="sm" onClose={onClose} footer={<button type="button" className="adm-btn" onClick={apply}>Embed</button>}>
      <div className="f"><label htmlFor="vid">YouTube link</label><input id="vid" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://www.youtube.com/watch?v=…" /><span className="help">Embedded with YouTube’s privacy-enhanced player.</span></div>
    </Modal>
  );
}
