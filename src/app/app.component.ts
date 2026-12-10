import { Component, OnDestroy, ViewEncapsulation, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FCreateConnectionEvent } from '@foblex/flow';
import { ComponentCatalogComponent } from './components/component-catalog.component';
import { ArchitectureCanvasComponent } from './components/architecture-canvas.component';
import { ComponentInspectorComponent } from './components/component-inspector.component';
import { SimulationResultsComponent } from './components/simulation-results.component';
import { translate } from './i18n';
import { CatalogGroup, LabConnection, LabNode, Language, NodeKind, SimulationResult } from './models';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    ComponentCatalogComponent,
    ArchitectureCanvasComponent,
    ComponentInspectorComponent,
    SimulationResultsComponent
  ],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css', './app.theme.css'],
  encapsulation: ViewEncapsulation.None
})
export class AppComponent implements OnDestroy {
  readonly language = signal<Language>('en');
  readonly nodes = signal<LabNode[]>([
    { id: 'rabbit-1', kind: 'rabbit', position: { x: 55, y: 170 } },
    { id: 'worker-1', kind: 'worker', position: { x: 360, y: 170 } },
    { id: 'postgres-1', kind: 'postgres', position: { x: 665, y: 170 } }
  ]);
  readonly connections = signal<LabConnection[]>([
    { id: 'edge-rw', source: 'out-rabbit-1', target: 'in-worker-1' },
    { id: 'edge-wp', source: 'out-worker-1', target: 'in-postgres-1' }
  ]);
  readonly selectedNodeId = signal('rabbit-1');
  readonly activeTool = signal('hand');
  readonly incomingLoad = signal(760);
  readonly duration = signal(60);
  readonly queueMax = signal(12000);
  readonly workerRate = signal(700);
  readonly postgresRate = signal(520);
  readonly isRunning = signal(false);
  readonly result = signal<SimulationResult | null>(null);
  readonly chartHint = signal('');

  readonly translate = (key: string): string => this.text(key);
  private runTimer?: ReturnType<typeof setTimeout>;

  ngOnDestroy(): void {
    if (this.runTimer) clearTimeout(this.runTimer);
  }

  text(key: string): string {
    return translate(this.language(), key);
  }

  get selectedNode(): LabNode | null {
    return this.nodes().find(node => node.id === this.selectedNodeId()) ?? null;
  }

  get catalogGroups(): CatalogGroup[] {
    const kinds: NodeKind[] = ['api', 'rabbit', 'worker', 'postgres'];
    const catalog = kinds.map(kind => ({
      kind,
      name: this.nodeName(kind),
      description: this.nodeDescription(kind)
    }));
    return [
      { label: this.text('network'), items: catalog.filter(item => item.kind === 'api' || item.kind === 'rabbit') },
      { label: this.text('compute'), items: catalog.filter(item => item.kind === 'worker') },
      { label: this.text('data'), items: catalog.filter(item => item.kind === 'postgres') }
    ];
  }

  nodeName(kind: NodeKind): string {
    return this.text(kind + 'Name');
  }

  nodeDescription(kind: NodeKind): string {
    return this.text(kind + 'Description');
  }

  toggleLanguage(): void {
    this.language.update(value => value === 'en' ? 'ua' : 'en');
    document.documentElement.lang = this.language() === 'en' ? 'en' : 'uk';
  }

  resetWorkspace(): void {
    this.nodes.set([
      { id: 'rabbit-1', kind: 'rabbit', position: { x: 55, y: 170 } },
      { id: 'worker-1', kind: 'worker', position: { x: 360, y: 170 } },
      { id: 'postgres-1', kind: 'postgres', position: { x: 665, y: 170 } }
    ]);
    this.connections.set([
      { id: 'edge-rw', source: 'out-rabbit-1', target: 'in-worker-1' },
      { id: 'edge-wp', source: 'out-worker-1', target: 'in-postgres-1' }
    ]);
    this.selectedNodeId.set('rabbit-1');
    this.activeTool.set('hand');
    this.queueMax.set(12000);
    this.workerRate.set(700);
    this.postgresRate.set(520);
    this.incomingLoad.set(760);
    this.duration.set(60);
    this.result.set(null);
    this.chartHint.set('');
  }

  selectNode(id: string): void {
    this.selectedNodeId.set(id);
  }

  setTool(tool: string): void {
    this.activeTool.set(tool);
  }

  addNode(kind: NodeKind): void {
    const current = this.nodes();
    const id = kind + '-' + (current.filter(node => node.kind === kind).length + 1);
    const previous = current[current.length - 1];
    const x = current.length < 3 ? 55 + current.length * 305 : 55 + ((current.length - 2) * 275);
    const y = current.length < 3 ? 170 : 115 + (current.length % 2) * 190;
    const node: LabNode = { id, kind, position: { x, y } };
    this.nodes.update(items => [...items, node]);
    this.selectedNodeId.set(id);
    if (previous) {
      this.connections.update(items => [...items, {
        id: 'edge-' + previous.id + '-' + id,
        source: 'out-' + previous.id,
        target: 'in-' + id
      }]);
    }
  }

  onConnectionCreated(event: FCreateConnectionEvent): void {
    const inputId = event.fInputId;
    const outputId = event.fOutputId;
    if (!inputId || inputId === outputId) return;
    this.connections.update(items => {
      const exists = items.some(item => item.source === outputId && item.target === inputId);
      return exists ? items : [...items, {
        id: 'edge-' + Date.now(),
        source: outputId,
        target: inputId
      }];
    });
  }

  setIncoming(value: string): void {
    this.incomingLoad.set(Math.max(0, Number(value) || 0));
    this.result.set(null);
  }

  setDuration(value: string): void {
    this.duration.set(Math.max(10, Math.min(300, Number(value) || 10)));
    this.result.set(null);
  }

  setParameter(change: { kind: NodeKind; value: string }): void {
    const number = Math.max(1, Number(change.value) || 1);
    if (change.kind === 'rabbit') this.queueMax.set(number);
    if (change.kind === 'worker') this.workerRate.set(number);
    if (change.kind === 'postgres') this.postgresRate.set(number);
    this.result.set(null);
  }

  async runSimulation(): Promise<void> {
    if (this.isRunning()) return;
    this.isRunning.set(true);
    this.result.set(null);
    this.chartHint.set('');
    if (this.runTimer) clearTimeout(this.runTimer);

    await new Promise<void>(resolve => {
      this.runTimer = setTimeout(() => {
        const incoming = this.incomingLoad();
        const worker = this.nodes().some(node => node.kind === 'worker') ? this.workerRate() : Number.MAX_SAFE_INTEGER;
        const database = this.nodes().some(node => node.kind === 'postgres') ? this.postgresRate() : Number.MAX_SAFE_INTEGER;
        const capacity = Math.min(worker, database);
        const throughput = Math.min(incoming, capacity);
        const accumulated = Math.max(0, Math.round((incoming - throughput) * this.duration()));
        const queueDepth = Math.min(this.queueMax(), accumulated);
        const dropped = Math.max(0, accumulated - this.queueMax());
        const labels = Array.from({ length: 11 }, (_, i) => Math.round(i * this.duration() / 10) + 's');
        const queue = labels.map((_, i) => Math.min(this.queueMax(), Math.round(accumulated * i / 10)));
        const processed = labels.map(() => throughput);
        const workerLoad = worker === Number.MAX_SAFE_INTEGER ? 0 : Math.round(Math.min(100, incoming / Math.max(1, worker) * 100));
        const postgresLoad = database === Number.MAX_SAFE_INTEGER ? 0 : Math.round(Math.min(100, throughput / Math.max(1, database) * 100));
        const result: SimulationResult = {
          incoming, throughput, queueDepth, dropped, workerLoad, postgresLoad, labels, queue, processed,
          worker: labels.map(() => workerLoad),
          postgres: labels.map(() => postgresLoad)
        };
        this.result.set(result);
        this.isRunning.set(false);
        this.chartHint.set(incoming > capacity ? 'bottleneck' : 'clear');
        resolve();
      }, 1000);
    });
  }
}