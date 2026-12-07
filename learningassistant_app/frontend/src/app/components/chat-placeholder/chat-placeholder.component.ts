import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-chat-placeholder',
  templateUrl: './chat-placeholder.component.html',
  styleUrl: './chat-placeholder.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChatPlaceholderComponent {}
