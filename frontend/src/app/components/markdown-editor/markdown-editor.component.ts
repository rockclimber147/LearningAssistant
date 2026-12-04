import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  effect,
  input,
  output,
} from '@angular/core';
import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { TiptapEditorDirective } from 'ngx-tiptap';
import { Markdown, MarkdownStorage } from 'tiptap-markdown';

declare module '@tiptap/core' {
  interface Storage {
    markdown: MarkdownStorage;
  }
}

@Component({
  selector: 'app-markdown-editor',
  imports: [TiptapEditorDirective],
  templateUrl: './markdown-editor.component.html',
  styleUrl: './markdown-editor.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MarkdownEditorComponent implements OnDestroy {
  readonly filePath = input.required<string>();
  readonly content = input.required<string>();
  readonly documentVersion = input.required<number>();
  readonly dirty = input(false);
  readonly saving = input(false);
  readonly markdownChange = output<string>();
  readonly saveRequested = output<void>();

  private loadedVersion = -1;
  private frontmatter = '';
  private isSettingContent = false;
  readonly editor = new Editor({
    extensions: [StarterKit, Markdown],
    content: '',
    onUpdate: ({ editor }) => {
      if (!this.isSettingContent) {
        this.markdownChange.emit(this.fullMarkdown(editor));
      }
    },
  });

  constructor() {
    effect(() => {
      const version = this.documentVersion();
      const content = this.content();
      if (version === this.loadedVersion) {
        return;
      }

      this.loadedVersion = version;
      const frontmatter = content.match(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/);
      this.frontmatter = frontmatter?.[0] ?? '';
      const body = this.frontmatter ? content.slice(this.frontmatter.length) : content;
      this.isSettingContent = true;
      try {
        this.editor.commands.setContent(body);
      } finally {
        this.isSettingContent = false;
      }
    });
  }

  ngOnDestroy(): void {
    this.editor.destroy();
  }

  protected toggleBold(): void {
    this.editor.chain().focus().toggleBold().run();
  }

  protected toggleItalic(): void {
    this.editor.chain().focus().toggleItalic().run();
  }

  protected toggleHeading(level: 1 | 2): void {
    this.editor.chain().focus().toggleHeading({ level }).run();
  }

  protected toggleBulletList(): void {
    this.editor.chain().focus().toggleBulletList().run();
  }

  protected toggleOrderedList(): void {
    this.editor.chain().focus().toggleOrderedList().run();
  }

  protected toggleCodeBlock(): void {
    this.editor.chain().focus().toggleCodeBlock().run();
  }

  private fullMarkdown(editor: Editor): string {
    const markdown = editor.storage.markdown.getMarkdown();
    return this.frontmatter ? `${this.frontmatter}${markdown}` : markdown;
  }
}
