import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { AuthService } from './auth.service';
import { RuntimeConfigService } from './runtime-config.service';

export interface FileNode {
  name: string;
  canonical_path: string;
  is_folder: boolean;
  children: FileNode[];
}

export interface FileContent {
  path: string;
  content: string;
}

export interface FileOperationResult {
  path: string;
  message: string;
}

@Injectable({ providedIn: 'root' })
export class WorkspaceService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly apiUrl = `${inject(RuntimeConfigService).apiBaseUrl}/files`;

  getTree(): Observable<FileNode[]> {
    return this.http.get<FileNode[]>(this.apiUrl);
  }

  readMarkdown(path: string): Observable<FileContent> {
    return this.http.get<FileContent>(`${this.apiUrl}/content`, { params: { path } });
  }

  saveMarkdown(path: string, content: string): Observable<FileOperationResult> {
    return this.http.put<FileOperationResult>(`${this.apiUrl}/content`, { path, content });
  }

  createItem(path: string, isFolder: boolean): Observable<FileOperationResult> {
    return this.http.post<FileOperationResult>(this.apiUrl, { path, is_folder: isFolder });
  }

  renameItem(oldPath: string, newPath: string): Observable<FileOperationResult> {
    return this.http.put<FileOperationResult>(`${this.apiUrl}/rename`, {
      old_path: oldPath,
      new_path: newPath,
    });
  }

  moveItem(sourcePath: string, destinationFolderPath: string): Observable<FileOperationResult> {
    return this.http.post<FileOperationResult>(`${this.apiUrl}/move`, {
      source_path: sourcePath,
      destination_folder_path: destinationFolderPath,
    });
  }

  deleteItem(path: string): Observable<FileOperationResult> {
    return this.http.delete<FileOperationResult>(this.apiUrl, { params: { path } });
  }

  describeError(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 401) {
        this.auth.markUnauthenticated();
      }

      if (typeof error.error === 'object' && error.error !== null && 'detail' in error.error) {
        const detail: unknown = error.error.detail;
        if (typeof detail === 'string') {
          return detail;
        }
      }

      return `Request failed (${error.status}): ${error.statusText || error.message}`;
    }

    return error instanceof Error ? error.message : 'An unexpected error occurred.';
  }
}
