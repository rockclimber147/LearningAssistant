import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { SplitAreaComponent, SplitComponent } from 'angular-split';
import { ChatPlaceholderComponent } from '../components/chat-placeholder/chat-placeholder.component';
import {
  ConsoleMessage,
  ConsolePanelComponent,
} from '../components/console-panel/console-panel.component';
import {
  FileTreeCreationType,
  FileTreeActionRequest,
  FileTreeComponent,
  FILE_TREE_DRAG_DATA_TYPE,
} from '../components/file-tree/file-tree.component';
import { MarkdownEditorComponent } from '../components/markdown-editor/markdown-editor.component';
import { FileNode, WorkspaceService } from '../services/workspace.service';

type CreationType = FileTreeCreationType;

@Component({
  selector: 'app-workspace',
  imports: [
    SplitComponent,
    SplitAreaComponent,
    ChatPlaceholderComponent,
    ConsolePanelComponent,
    FileTreeComponent,
    MarkdownEditorComponent,
  ],
  templateUrl: './workspace.component.html',
  styleUrl: './workspace.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorkspaceComponent implements OnInit {
  private readonly workspaceService = inject(WorkspaceService);

  protected readonly files = signal<FileNode[]>([]);
  protected readonly selectedPath = signal<string | null>(null);
  protected readonly activeDirectory = signal('');
  protected readonly expandedFolders = signal(new Set<string>());
  protected readonly isRootDropTarget = signal(false);
  protected readonly documentVersion = signal(0);
  protected readonly loadedMarkdown = signal('');
  protected readonly markdown = signal('');
  protected readonly savedMarkdown = signal('');
  protected readonly isLoading = signal(false);
  protected readonly isSaving = signal(false);
  protected readonly creationType = signal<CreationType | null>(null);
  protected readonly creationDirectory = signal<string | null>(null);
  protected readonly newItemName = signal('');
  protected readonly renameTarget = signal<FileNode | null>(null);
  protected readonly renameName = signal('');
  protected readonly messages = signal<ConsoleMessage[]>([]);
  protected readonly isDirty = computed(() => this.markdown() !== this.savedMarkdown());
  private discardChangesConfirmedForCreate = false;
  private hasRestoredSelectedFile = false;

  ngOnInit(): void {
    this.refreshTree();
  }

  protected refreshTree(): void {
    this.workspaceService.getTree().subscribe({
      next: (tree) => {
        this.files.set(tree);
        this.restoreSelectedFile(tree);
        this.appendMessage('Workspace files loaded.');
      },
      error: (error: unknown) =>
        this.appendMessage(this.workspaceService.describeError(error), true),
    });
  }

  protected toggleFolder(folder: FileNode): void {
    this.activeDirectory.set(folder.canonical_path);
    this.expandedFolders.update((expanded) => {
      const updated = new Set(expanded);
      if (updated.has(folder.canonical_path)) {
        updated.delete(folder.canonical_path);
      } else {
        updated.add(folder.canonical_path);
      }
      return updated;
    });
  }

  protected openFile(file: FileNode, discardUnsavedChanges = false): void {
    if (!file.name.toLowerCase().endsWith('.md')) {
      this.appendMessage(
        `Cannot open ${file.canonical_path}: only Markdown files are supported.`,
        true,
      );
      return;
    }

    if (
      this.isDirty() &&
      !discardUnsavedChanges &&
      !window.confirm('Discard unsaved changes and open another file?')
    ) {
      return;
    }

    this.isLoading.set(true);
    this.workspaceService.readMarkdown(file.canonical_path).subscribe({
      next: (result) => {
        this.selectedPath.set(result.path);
        this.rememberSelectedFile(result.path);
        this.activeDirectory.set(this.parentDirectory(result.path));
        this.loadedMarkdown.set(result.content);
        this.markdown.set(result.content);
        this.savedMarkdown.set(result.content);
        this.documentVersion.update((version) => version + 1);
        this.isLoading.set(false);
        this.appendMessage(`Opened ${result.path}.`);
      },
      error: (error: unknown) => {
        this.isLoading.set(false);
        this.appendMessage(this.workspaceService.describeError(error), true);
      },
    });
  }

  protected saveMarkdown(): void {
    const path = this.selectedPath();
    if (!path || this.isSaving() || !this.isDirty()) {
      return;
    }

    this.isSaving.set(true);
    const content = this.markdown();
    this.workspaceService.saveMarkdown(path, content).subscribe({
      next: (result) => {
        this.savedMarkdown.set(content);
        this.isSaving.set(false);
        this.appendMessage(result.message);
      },
      error: (error: unknown) => {
        this.isSaving.set(false);
        this.appendMessage(this.workspaceService.describeError(error), true);
      },
    });
  }

  protected beginCreation(type: CreationType): void {
    const hasUnsavedChanges = type === 'file' && this.isDirty();
    if (hasUnsavedChanges && !window.confirm('Discard unsaved changes and create a new file?')) {
      return;
    }

    this.discardChangesConfirmedForCreate = hasUnsavedChanges;
    this.renameTarget.set(null);
    this.renameName.set('');
    const directoryPath = this.activeDirectory();
    this.creationDirectory.set(directoryPath);
    this.expandToDirectory(directoryPath);
    this.creationType.set(type);
    this.newItemName.set('');
  }

  protected cancelCreation(): void {
    this.creationType.set(null);
    this.creationDirectory.set(null);
    this.newItemName.set('');
    this.discardChangesConfirmedForCreate = false;
  }

  protected beginRename(node: FileNode): void {
    this.creationType.set(null);
    this.creationDirectory.set(null);
    this.newItemName.set('');
    this.renameTarget.set(node);
    this.renameName.set(node.name);
  }

  protected cancelRename(): void {
    this.renameTarget.set(null);
    this.renameName.set('');
  }

  protected createItem(): void {
    const type = this.creationType();
    const directoryPath = this.creationDirectory();
    const name = this.newItemName().trim();
    if (!type || directoryPath === null || !name) {
      return;
    }
    if (name.includes('/') || name.includes('\\')) {
      this.appendMessage('Names cannot contain path separators.', true);
      return;
    }

    let fileName = name;
    if (type === 'file' && !fileName.toLowerCase().endsWith('.md')) {
      fileName = `${fileName}.md`;
    }
    const path = [directoryPath, fileName].filter(Boolean).join('/');
    this.workspaceService.createItem(path, type === 'folder').subscribe({
      next: (result) => {
        this.appendMessage(result.message);
        const discardUnsavedChanges = this.discardChangesConfirmedForCreate;
        this.cancelCreation();
        if (type === 'folder') {
          this.expandToDirectory(result.path);
          this.activeDirectory.set(result.path);
          this.refreshTree();
          return;
        }

        this.expandToDirectory(this.parentDirectory(result.path));
        this.refreshTree();
        this.openFile(
          {
            name: result.path.split('/').pop() ?? result.path,
            canonical_path: result.path,
            is_folder: false,
            children: [],
          },
          discardUnsavedChanges,
        );
      },
      error: (error: unknown) => {
        this.discardChangesConfirmedForCreate = false;
        this.appendMessage(this.workspaceService.describeError(error), true);
      },
    });
  }

  protected handleTreeAction(request: FileTreeActionRequest): void {
    switch (request.action) {
      case 'create-file':
        this.activeDirectory.set(request.directoryPath);
        this.beginCreation('file');
        break;
      case 'create-folder':
        this.activeDirectory.set(request.directoryPath);
        this.beginCreation('folder');
        break;
      case 'rename':
        if (request.node) {
          this.beginRename(request.node);
        }
        break;
      case 'delete':
        if (request.node) {
          this.deleteItem(request.node);
        }
        break;
    }
  }

  protected renameItem(event: Event): void {
    event.preventDefault();
    const node = this.renameTarget();
    const newName = this.renameName().trim();
    if (!node || !newName) {
      return;
    }
    if (newName.includes('/') || newName.includes('\\')) {
      this.appendMessage('Names cannot contain path separators.', true);
      return;
    }
    if (
      !node.is_folder &&
      node.name.toLowerCase().endsWith('.md') &&
      !newName.toLowerCase().endsWith('.md')
    ) {
      this.appendMessage('Markdown files must keep the .md extension.', true);
      return;
    }

    const newPath = [this.parentDirectory(node.canonical_path), newName].filter(Boolean).join('/');
    this.workspaceService.renameItem(node.canonical_path, newPath).subscribe({
      next: (result) => {
        this.remapPaths(node.canonical_path, result.path);
        this.appendMessage(result.message);
        this.cancelRename();
        this.refreshTree();
      },
      error: (error: unknown) =>
        this.appendMessage(this.workspaceService.describeError(error), true),
    });
  }

  protected updateRenameName(event: Event): void {
    this.renameName.set((event.target as HTMLInputElement).value);
  }

  protected moveItem(request: { sourcePath: string; destinationFolderPath: string }): void {
    this.workspaceService.moveItem(request.sourcePath, request.destinationFolderPath).subscribe({
      next: (result) => {
        this.remapPaths(request.sourcePath, result.path);
        this.expandToDirectory(this.parentDirectory(result.path));
        this.appendMessage(result.message);
        this.refreshTree();
      },
      error: (error: unknown) =>
        this.appendMessage(this.workspaceService.describeError(error), true),
    });
  }

  protected allowRootDrop(event: DragEvent): void {
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'move';
    }
    this.isRootDropTarget.set(true);
  }

  protected clearRootDropTarget(): void {
    this.isRootDropTarget.set(false);
  }

  protected dropOnRoot(event: DragEvent): void {
    event.preventDefault();
    this.clearRootDropTarget();
    const sourcePath = event.dataTransfer?.getData(FILE_TREE_DRAG_DATA_TYPE);
    if (sourcePath) {
      this.moveItem({ sourcePath, destinationFolderPath: '' });
    }
  }

  private deleteItem(node: FileNode): void {
    if (!window.confirm(`Move "${node.name}" and its contents to trash?`)) {
      return;
    }

    this.workspaceService.deleteItem(node.canonical_path).subscribe({
      next: (result) => {
        const selectedPath = this.selectedPath();
        if (selectedPath && this.isSameOrDescendant(selectedPath, node.canonical_path)) {
          this.selectedPath.set(null);
          this.rememberSelectedFile(null);
          this.loadedMarkdown.set('');
          this.markdown.set('');
          this.savedMarkdown.set('');
        }
        this.expandedFolders.update(
          (expanded) =>
            new Set(
              [...expanded].filter((path) => !this.isSameOrDescendant(path, node.canonical_path)),
            ),
        );
        if (this.isSameOrDescendant(this.activeDirectory(), node.canonical_path)) {
          this.activeDirectory.set(this.parentDirectory(node.canonical_path));
        }
        this.appendMessage(result.message);
        this.refreshTree();
      },
      error: (error: unknown) =>
        this.appendMessage(this.workspaceService.describeError(error), true),
    });
  }

  private remapPaths(oldPath: string, newPath: string): void {
    const remap = (path: string): string => {
      if (path === oldPath) {
        return newPath;
      }
      return path.startsWith(`${oldPath}/`) ? `${newPath}${path.slice(oldPath.length)}` : path;
    };

    const selectedPath = this.selectedPath();
    if (selectedPath) {
      const updatedPath = remap(selectedPath);
      this.selectedPath.set(updatedPath);
      this.rememberSelectedFile(updatedPath);
    }
    this.activeDirectory.update(remap);
    this.expandedFolders.update((expanded) => new Set([...expanded].map(remap)));
  }

  private isSameOrDescendant(path: string, parentPath: string): boolean {
    return path === parentPath || path.startsWith(`${parentPath}/`);
  }

  private expandToDirectory(path: string): void {
    if (!path) {
      return;
    }

    this.expandedFolders.update((expanded) => {
      const updated = new Set(expanded);
      let currentPath = '';
      for (const segment of path.split('/')) {
        currentPath = currentPath ? `${currentPath}/${segment}` : segment;
        updated.add(currentPath);
      }
      return updated;
    });
  }

  private parentDirectory(path: string): string {
    const separator = path.lastIndexOf('/');
    return separator === -1 ? '' : path.slice(0, separator);
  }

  private restoreSelectedFile(tree: FileNode[]): void {
    if (this.hasRestoredSelectedFile) {
      return;
    }

    this.hasRestoredSelectedFile = true;
    const savedPath = this.readSavedSelectedFile();
    if (!savedPath) {
      return;
    }

    const savedFile = this.findFile(tree, savedPath);
    if (!savedFile) {
      this.rememberSelectedFile(null);
      return;
    }

    this.expandToDirectory(this.parentDirectory(savedPath));
    this.openFile(savedFile, true);
  }

  private findFile(nodes: FileNode[], path: string): FileNode | null {
    for (const node of nodes) {
      if (node.canonical_path === path) {
        return node.is_folder ? null : node;
      }

      const childMatch = this.findFile(node.children, path);
      if (childMatch) {
        return childMatch;
      }
    }
    return null;
  }

  private readSavedSelectedFile(): string | null {
    try {
      return localStorage.getItem('learning-assistant.selected-file');
    } catch (error) {
      console.warn('Could not restore the last opened Markdown file.', error);
      return null;
    }
  }

  private rememberSelectedFile(path: string | null): void {
    try {
      if (path) {
        localStorage.setItem('learning-assistant.selected-file', path);
      } else {
        localStorage.removeItem('learning-assistant.selected-file');
      }
    } catch (error) {
      console.warn('Could not persist the last opened Markdown file.', error);
    }
  }

  private appendMessage(text: string, isError = false): void {
    this.messages.update((messages) => [
      ...messages,
      { timestamp: new Date().toLocaleTimeString(), text, isError },
    ]);
  }
}
