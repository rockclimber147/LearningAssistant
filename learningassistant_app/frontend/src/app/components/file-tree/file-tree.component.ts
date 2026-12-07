import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  ViewChild,
  input,
  output,
  signal,
} from '@angular/core';
import { FileNode } from '../../services/workspace.service';

export type FileTreeAction = 'create-file' | 'create-folder' | 'rename' | 'delete';
export type FileTreeCreationType = 'file' | 'folder';

export interface FileTreeActionRequest {
  action: FileTreeAction;
  node: FileNode | null;
  directoryPath: string;
}

interface TreeContextMenu {
  x: number;
  y: number;
  node: FileNode | null;
  directoryPath: string;
}

export const FILE_TREE_DRAG_DATA_TYPE = 'application/x-learningassistant-file';

@Component({
  selector: 'app-file-tree',
  imports: [NgTemplateOutlet],
  templateUrl: './file-tree.component.html',
  styleUrl: './file-tree.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FileTreeComponent {
  readonly nodes = input.required<FileNode[]>();
  readonly selectedPath = input<string | null>(null);
  readonly activeDirectory = input('');
  readonly expandedFolders = input.required<Set<string>>();
  readonly creationType = input<FileTreeCreationType | null>(null);
  readonly creationDirectory = input<string | null>(null);
  readonly newItemName = input('');
  readonly folderSelected = output<FileNode>();
  readonly fileSelected = output<FileNode>();
  readonly actionRequested = output<FileTreeActionRequest>();
  readonly newItemNameChange = output<string>();
  readonly createRequested = output<void>();
  readonly creationCancelled = output<void>();
  readonly moveRequested = output<{
    sourcePath: string;
    destinationFolderPath: string;
  }>();

  protected readonly contextMenu = signal<TreeContextMenu | null>(null);
  protected readonly draggedOverPath = signal<string | null>(null);
  private readonly draggedPath = signal<string | null>(null);

  @ViewChild('creationInput')
  private set creationInput(inputElement: ElementRef<HTMLInputElement> | undefined) {
    inputElement?.nativeElement.focus();
  }

  protected isExpanded(path: string): boolean {
    return this.expandedFolders().has(path);
  }

  protected showsCreationAt(path: string): boolean {
    return this.creationType() !== null && this.creationDirectory() === path;
  }

  protected updateCreationName(event: Event): void {
    this.newItemNameChange.emit((event.target as HTMLInputElement).value);
  }

  protected submitCreation(event: Event): void {
    event.preventDefault();
    this.createRequested.emit();
  }

  protected cancelCreation(): void {
    this.creationCancelled.emit();
  }

  protected toggleFolder(folder: FileNode): void {
    this.folderSelected.emit(folder);
  }

  protected openFile(file: FileNode): void {
    this.fileSelected.emit(file);
  }

  protected showBlankMenu(event: MouseEvent): void {
    if (event.target instanceof HTMLElement && event.target.closest('.tree-row')) {
      return;
    }

    this.showMenu(event, null, '');
  }

  @HostListener('contextmenu', ['$event'])
  protected showHostBlankMenu(event: MouseEvent): void {
    if (
      event.target instanceof HTMLElement &&
      (event.target.closest('.tree-row') ||
        event.target.closest('.context-menu') ||
        event.target.closest('.tree-surface'))
    ) {
      return;
    }

    this.showMenu(event, null, '');
  }

  protected showNodeMenu(event: MouseEvent, node: FileNode): void {
    const directoryPath = node.is_folder
      ? node.canonical_path
      : this.parentDirectory(node.canonical_path);
    this.showMenu(event, node, directoryPath);
  }

  protected runContextAction(action: FileTreeAction): void {
    const menu = this.contextMenu();
    if (!menu) {
      return;
    }

    this.actionRequested.emit({
      action,
      node: menu.node,
      directoryPath: menu.directoryPath,
    });
    this.closeContextMenu();
  }

  protected startDrag(event: DragEvent, node: FileNode): void {
    if (!event.dataTransfer) {
      return;
    }

    this.draggedPath.set(node.canonical_path);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData(FILE_TREE_DRAG_DATA_TYPE, node.canonical_path);
    event.dataTransfer.setData('text/plain', node.canonical_path);
  }

  protected allowDrop(event: DragEvent, path: string): void {
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'move';
    }
    this.draggedOverPath.set(path);
  }

  protected allowRootDrop(event: DragEvent): void {
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'move';
    }
    this.draggedOverPath.set('');
  }

  protected clearDropTarget(path: string): void {
    if (this.draggedOverPath() === path) {
      this.draggedOverPath.set(null);
    }
  }

  protected clearRootDropTarget(event: DragEvent): void {
    const target = event.currentTarget;
    if (
      target instanceof Node &&
      event.relatedTarget instanceof Node &&
      target.contains(event.relatedTarget)
    ) {
      return;
    }
    this.clearDropTarget('');
  }

  protected dropOnRoot(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    const sourcePath = event.dataTransfer?.getData(FILE_TREE_DRAG_DATA_TYPE) || this.draggedPath();
    this.clearDropTarget('');
    this.draggedPath.set(null);
    if (sourcePath) {
      this.moveRequested.emit({ sourcePath, destinationFolderPath: '' });
    }
  }

  protected dropOnFolder(event: DragEvent, folder: FileNode): void {
    event.preventDefault();
    event.stopPropagation();
    const sourcePath = event.dataTransfer?.getData(FILE_TREE_DRAG_DATA_TYPE) || this.draggedPath();
    this.draggedOverPath.set(null);
    this.draggedPath.set(null);
    if (sourcePath) {
      this.moveRequested.emit({
        sourcePath,
        destinationFolderPath: folder.canonical_path,
      });
    }
  }

  protected endDrag(): void {
    this.draggedPath.set(null);
    this.draggedOverPath.set(null);
  }

  protected closeContextMenu(): void {
    this.contextMenu.set(null);
  }

  @HostListener('document:click')
  protected closeMenuOnDocumentClick(): void {
    this.closeContextMenu();
  }

  @HostListener('document:keydown.escape')
  protected closeMenuOnEscape(): void {
    this.closeContextMenu();
  }

  private showMenu(event: MouseEvent, node: FileNode | null, directoryPath: string): void {
    event.preventDefault();
    event.stopPropagation();
    this.contextMenu.set({
      x: Math.max(4, Math.min(event.clientX, window.innerWidth - 196)),
      y: Math.max(4, Math.min(event.clientY, window.innerHeight - 184)),
      node,
      directoryPath,
    });
  }

  private parentDirectory(path: string): string {
    const separator = path.lastIndexOf('/');
    return separator === -1 ? '' : path.slice(0, separator);
  }
}
