import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FCreateConnectionEvent, FFlowModule } from '@foblex/flow';
import { LabConnection, LabNode, NodeKind } from '../models';

@Component({
  selector: 'app-architecture-canvas',
  standalone: true,
  imports: [CommonModule, FFlowModule],
  templateUrl: './architecture-canvas.component.html',
  styleUrl: './architecture-canvas.component.css'
})
export class ArchitectureCanvasComponent {
  @Input() nodes: LabNode[] = [];
  @Input() connections: LabConnection[] = [];
  @Input() selectedNodeId = '';
  @Input() activeTool = 'hand';
  @Input() incomingLoad = 760;
  @Input() duration = 60;
  @Input({ required: true }) t!: (key: string) => string;

  @Output() nodeSelected = new EventEmitter<string>();
  @Output() componentAdded = new EventEmitter<NodeKind>();
  @Output() connectionCreated = new EventEmitter<FCreateConnectionEvent>();
  @Output() toolChanged = new EventEmitter<string>();
  @Output() incomingChanged = new EventEmitter<string>();
  @Output() durationChanged = new EventEmitter<string>();

  nodeName(kind: NodeKind): string {
    return this.t(kind + 'Name');
  }

  nodeDescription(kind: NodeKind): string {
    return this.t(kind + 'Description');
  }

  emitIncoming(event: Event): void {
    this.incomingChanged.emit((event.target as HTMLInputElement).value);
  }

  emitDuration(event: Event): void {
    this.durationChanged.emit((event.target as HTMLInputElement).value);
  }
}