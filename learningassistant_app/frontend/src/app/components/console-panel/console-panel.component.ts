import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export interface ConsoleMessage {
  timestamp: string;
  text: string;
  isError: boolean;
}

@Component({
  selector: 'app-console-panel',
  templateUrl: './console-panel.component.html',
  styleUrl: './console-panel.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConsolePanelComponent {
  readonly messages = input.required<ConsoleMessage[]>();
}
