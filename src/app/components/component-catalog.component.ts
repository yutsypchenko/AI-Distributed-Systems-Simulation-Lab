import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CatalogGroup, NodeKind } from '../models';

@Component({
  selector: 'app-component-catalog',
  standalone: true,
  templateUrl: './component-catalog.component.html',
  styleUrl: './component-catalog.component.css'
})
export class ComponentCatalogComponent {
  @Input() catalogGroups: CatalogGroup[] = [];
  @Input({ required: true }) t!: (key: string) => string;
  @Output() addNode = new EventEmitter<NodeKind>();
}