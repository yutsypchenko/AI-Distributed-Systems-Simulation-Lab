import { Component, EventEmitter, Input, Output } from '@angular/core';
import { LabNode, NodeKind } from '../models';

@Component({
  selector: 'app-component-inspector',
  standalone: true,
  templateUrl: './component-inspector.component.html',
  styleUrl: './component-inspector.component.css'
})
export class ComponentInspectorComponent {
  @Input() node: LabNode | null = null;
  @Input() queueMax = 12000;
  @Input() workerRate = 700;
  @Input() postgresRate = 520;
  @Input({ required: true }) t!: (key: string) => string;

  @Output() parameterChange = new EventEmitter<{ kind: NodeKind; value: string }>();

  nodeName(kind: NodeKind): string {
    return this.t(kind + 'Name');
  }

  nodeDescription(kind: NodeKind): string {
    return this.t(kind + 'Description');
  }

  updateParameter(kind: NodeKind, event: Event): void {
    this.parameterChange.emit({ kind, value: (event.target as HTMLInputElement).value });
  }
}