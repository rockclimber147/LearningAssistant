import { TestBed } from '@angular/core/testing';
import { MarkdownEditorComponent } from './markdown-editor.component';

describe('MarkdownEditorComponent', () => {
  it('round-trips Markdown and preserves frontmatter', async () => {
    await TestBed.configureTestingModule({
      imports: [MarkdownEditorComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(MarkdownEditorComponent);
    const frontmatter = '---\ntags: []\n---\n';
    fixture.componentRef.setInput('filePath', 'notes/test.md');
    fixture.componentRef.setInput('content', `${frontmatter}# Original\n\n- [x] Complete task`);
    fixture.componentRef.setInput('documentVersion', 1);
    fixture.detectChanges();

    const component = fixture.componentInstance;
    expect(component.editor.getMarkdown()).toContain('# Original');
    expect(component.editor.getMarkdown()).toContain('- [x] Complete task');

    let updatedMarkdown = '';
    component.markdownChange.subscribe((value) => (updatedMarkdown = value));
    component.editor.commands.setContent('# Updated', { contentType: 'markdown' });

    expect(updatedMarkdown.startsWith(frontmatter)).toBe(true);
    expect(updatedMarkdown).toContain('# Updated');
    fixture.destroy();
  });
});
