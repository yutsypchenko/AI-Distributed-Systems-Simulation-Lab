import { AfterViewInit, Component, ElementRef, OnDestroy, ViewChild, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FCreateConnectionEvent, FFlowModule } from '@foblex/flow';
import * as echarts from 'echarts';

type NodeKind = 'api' | 'rabbit' | 'worker' | 'postgres';
type LabNode = {
  id: string;
  kind: NodeKind;
  position: { x: number; y: number };
};
type LabConnection = { id: string; source: string; target: string };
type SimulationResult = {
  incoming: number;
  throughput: number;
  queueDepth: number;
  dropped: number;
  workerLoad: number;
  postgresLoad: number;
  labels: string[];
  queue: number[];
  processed: number[];
  worker: number[];
  postgres: number[];
};

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FFlowModule],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css', './app.theme.css']
})
export class AppComponent implements AfterViewInit, OnDestroy {
  @ViewChild('throughputChart') private throughputChart!: ElementRef<HTMLDivElement>;
  @ViewChild('queueChart') private queueChart!: ElementRef<HTMLDivElement>;
  @ViewChild('workerChart') private workerChart!: ElementRef<HTMLDivElement>;
  @ViewChild('postgresChart') private postgresChart!: ElementRef<HTMLDivElement>;

  readonly language = signal<'en' | 'ua'>('en');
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

  private charts: echarts.ECharts[] = [];
  private resizeObserver?: ResizeObserver;
  private runTimer?: ReturnType<typeof setTimeout>;

  ngAfterViewInit(): void {
    this.resizeObserver = new ResizeObserver(() => this.charts.forEach(chart => chart.resize()));
    [this.throughputChart.nativeElement, this.queueChart.nativeElement, this.workerChart.nativeElement, this.postgresChart.nativeElement]
      .forEach(element => this.resizeObserver?.observe(element));
  }

  ngOnDestroy(): void {
    if (this.runTimer) clearTimeout(this.runTimer);
    this.resizeObserver?.disconnect();
    this.charts.forEach(chart => chart.dispose());
  }

  text(key: string): string {
    const words: Record<string, [string, string]> = {
      workspace: ['Architecture workspace', 'Архітектурний простір'],
      catalog: ['Components', 'Компоненти'],
      network: ['TRAFFIC & EDGE', 'ТРАФІК ТА МЕРЕЖА'],
      messaging: ['MESSAGING', 'ПОВІДОМЛЕННЯ'],
      compute: ['COMPUTE', 'ОБЧИСЛЕННЯ'],
      data: ['DATA', 'ДАНІ'],
      reset: ['Reset', 'Скинути'],
      selectTool: ['Select', 'Вибрати'],
      panTool: ['Pan', 'Переміщення'],
      fitTool: ['Fit view', 'Умістити'],
      canvasTools: ['Canvas tools', 'Інструменти полотна'],
      addApi: ['Add API node', 'Додати вузол API'],
      catalogNote: ['Components are visual placeholders.', 'Компоненти є візуальними макетами.'],
      catalogNote2: ['Nothing runs in real infrastructure.', 'Реальна інфраструктура не запускається.'],
      messageFlow: ['Message flow', 'Потік повідомлень'],
      dragPorts: ['Drag ports to connect', 'Перетягніть порти для з’єднання'],
      constantLoad: ['Constant load', 'Постійне навантаження'],
      processedPipeline: ['Processed by pipeline', 'Оброблено конвеєром'],
      rabbitBacklog: ['RabbitMQ backlog', 'Черга RabbitMQ'],
      queueExceeded: ['Queue limit exceeded', 'Перевищено ліміт черги'],
      messagesPerSecond: ['Messages per second', 'Повідомлень за секунду'],
      messagesOverTime: ['Messages over time', 'Повідомлення з часом'],
      utilizationPercent: ['Utilization · %', 'Завантаження · %'],
      apiPlaceholder: ['API is available in the catalog as an architecture placeholder. It does not affect the demo load model.', 'API доступний у каталозі як макет архітектури. Він не впливає на демо-модель навантаження.'],
      componentStatus: ['COMPONENT STATUS', 'СТАН КОМПОНЕНТА'],
      readyStatus: ['Ready', 'Готовий'],
      configured: ['Configured', 'Налаштований'],
      runtime: ['Runtime', 'Середовище виконання'],
      visualOnly: ['Visual only', 'Лише візуалізація'],
      connections: ['CONNECTIONS', 'З’ЄДНАННЯ'],
      messageStream: ['Message stream', 'Потік повідомлень'],
      outToIn: ['out → in', 'вихід → вхід'],
      connectionHelp: ['Connect nodes by dragging the ports on the canvas.', 'З’єднайте вузли, перетягуючи порти на полотні.'],
      localSandbox: ['Local sandbox', 'Локальне середовище'],
      nothingLeaves: ['Nothing leaves this browser', 'Дані не залишають цей браузер'],
      dragHint: ['Click to add · drag to arrange', 'Натисніть, щоб додати · перетягніть для впорядкування'],
      ready: ['READY TO SIMULATE', 'ГОТОВО ДО СИМУЛЯЦІЇ'],
      incoming: ['Incoming load', 'Вхідне навантаження'],
      duration: ['Duration', 'Тривалість'],
      seconds: ['sec', 'с'],
      run: ['Run simulation', 'Запустити симуляцію'],
      running: ['Running demo scenario…', 'Виконується демо-сценарій…'],
      results: ['Simulation results', 'Результати симуляції'],
      demo: ['DEMO DATA · NOT A REAL ENGINE RUN', 'ДЕМО-ДАНІ · НЕ РЕАЛЬНИЙ ЗАПУСК ENGINE'],
      runPrompt: ['Run the simulation to generate local demo metrics.', 'Запустіть симуляцію, щоб побачити локальні демо-метрики.'],
      selected: ['Selected component', 'Вибраний компонент'],
      noSelection: ['Select a node to configure it.', 'Виберіть вузол, щоб налаштувати його.'],
      queueLimit: ['Maximum queue size', 'Максимальний розмір черги'],
      workerRate: ['Processing rate', 'Швидкість обробки'],
      writeRate: ['Maximum write rate', 'Максимальна швидкість запису'],
      messagesPerSec: ['messages / sec', 'повідомлень / с'],
      messages: ['messages', 'повідомлень'],
      architecture: ['Architecture', 'Архітектура'],
      bottleneck: ['PostgreSQL is the bottleneck', 'PostgreSQL — вузьке місце'],
      bottleneckHint: ['Incoming traffic is higher than database write capacity, so the queue grows.', 'Вхідний потік перевищує пропускну здатність бази, тому черга зростає.'],
      allClear: ['Capacity keeps up with incoming traffic.', 'Потужності вистачає для вхідного потоку.'],
      nodeCount: ['nodes', 'вузлів'],
      live: ['LOCAL DEMO', 'ЛОКАЛЬНЕ ДЕМО'],
      apiDescription: ['Request entry point', 'Точка входу запитів'],
      rabbitDescription: ['Message broker', 'Брокер повідомлень'],
      workerDescription: ['Message processor', 'Обробник повідомлень'],
      postgresDescription: ['Data store', 'Сховище даних'],
      incomingShort: ['Incoming', 'Вхідні'],
      throughput: ['Throughput', 'Пропускна здатність'],
      queueDepth: ['Queue depth', 'Глибина черги'],
      dropped: ['Dropped messages', 'Втрачені повідомлення'],
      workerUtil: ['Worker utilization', 'Завантаження Worker'],
      postgresUtil: ['PostgreSQL utilization', 'Завантаження PostgreSQL'],
      trafficChart: ['Incoming vs processed', 'Вхідні та оброблені'],
      queueChart: ['Queue depth', 'Глибина черги'],
      workerChart: ['Worker load', 'Завантаження Worker'],
      postgresChart: ['PostgreSQL load', 'Завантаження PostgreSQL'],
      emptyChart: ['Awaiting first run', 'Очікує першого запуску'],
      defaultName: ['New component', 'Новий компонент'],
      apiName: ['API', 'API'],
      rabbitName: ['RabbitMQ', 'RabbitMQ'],
      workerName: ['Worker', 'Worker'],
      postgresName: ['PostgreSQL', 'PostgreSQL'],
      noDatabase: ['Add PostgreSQL to configure the write rate.', 'Додайте PostgreSQL, щоб налаштувати швидкість запису.'],
      noWorker: ['Add a Worker to configure its processing rate.', 'Додайте Worker, щоб налаштувати швидкість обробки.'],
      noRabbit: ['Add RabbitMQ to configure its queue size.', 'Додайте RabbitMQ, щоб налаштувати розмір черги.']
    };
    const pair = words[key];
    return pair ? pair[this.language() === 'en' ? 0 : 1] : key;
  }

  get selectedNode(): LabNode | undefined {
    return this.nodes().find(node => node.id === this.selectedNodeId());
  }

  get componentCatalog(): { kind: NodeKind; name: string; description: string }[] {
    return (['api', 'rabbit', 'worker', 'postgres'] as NodeKind[]).map(kind => ({
      kind,
      name: this.nodeName(kind),
      description: this.nodeDescription(kind)
    }));
  }

  get catalogGroups(): { label: string; items: { kind: NodeKind; name: string; description: string }[] }[] {
    const catalog = this.componentCatalog;
    return [
      { label: this.text('network'), items: catalog.filter(item => item.kind === 'api' || item.kind === 'rabbit') },
      { label: this.text('compute'), items: catalog.filter(item => item.kind === 'worker') },
      { label: this.text('data'), items: catalog.filter(item => item.kind === 'postgres') }
    ];
  }

  setTool(tool: string): void {
    this.activeTool.set(tool);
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
    this.queueMax.set(12000);
    this.workerRate.set(700);
    this.postgresRate.set(520);
    this.incomingLoad.set(760);
    this.duration.set(60);
    this.result.set(null);
    this.chartHint.set('');
  }

  toggleLanguage(): void {
    this.language.update(value => value === 'en' ? 'ua' : 'en');
    document.documentElement.lang = this.language() === 'en' ? 'en' : 'uk';
    if (this.result()) this.renderCharts(this.result()!);
  }

  nodeName(kind: NodeKind): string {
    return this.text(kind + 'Name');
  }

  nodeDescription(kind: NodeKind): string {
    return this.text(kind + 'Description');
  }

  selectNode(id: string): void {
    this.selectedNodeId.set(id);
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

  setParameter(kind: NodeKind, value: string): void {
    const number = Math.max(1, Number(value) || 1);
    if (kind === 'rabbit') this.queueMax.set(number);
    if (kind === 'worker') this.workerRate.set(number);
    if (kind === 'postgres') this.postgresRate.set(number);
    this.result.set(null);
  }

  parameterValue(kind: NodeKind): number {
    if (kind === 'rabbit') return this.queueMax();
    if (kind === 'worker') return this.workerRate();
    if (kind === 'postgres') return this.postgresRate();
    return 0;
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
        this.renderCharts(result);
        resolve();
      }, 1000);
    });
  }

  private renderCharts(result: SimulationResult): void {
    if (this.charts.length === 0) {
      this.charts = [
        echarts.init(this.throughputChart.nativeElement),
        echarts.init(this.queueChart.nativeElement),
        echarts.init(this.workerChart.nativeElement),
        echarts.init(this.postgresChart.nativeElement)
      ];
    }
    const common = {
      animationDuration: 550,
      grid: { left: 36, right: 12, top: 16, bottom: 28 },
      tooltip: { trigger: 'axis' as const, backgroundColor: '#172c27', borderWidth: 0, textStyle: { color: '#f5f8f6' } },
      xAxis: { type: 'category' as const, data: result.labels, boundaryGap: false, axisLine: { lineStyle: { color: '#dce4df' } }, axisLabel: { color: '#89958f', fontSize: 10, interval: 4 } },
      yAxis: { type: 'value' as const, min: 0, splitLine: { lineStyle: { color: '#edf1ee', type: 'dashed' as const } }, axisLabel: { color: '#89958f', fontSize: 10 } }
    };
    this.charts[0].setOption({
      ...common,
      legend: { top: 0, right: 12, textStyle: { color: '#64736b', fontSize: 10 }, itemWidth: 10, itemHeight: 6 },
      series: [
        { name: this.text('incomingShort'), type: 'line', data: result.labels.map(() => result.incoming), smooth: true, symbol: 'none', lineStyle: { color: '#91b6a4', width: 2 }, areaStyle: { color: 'rgba(145,182,164,.08)' } },
        { name: this.text('throughput'), type: 'line', data: result.processed, smooth: true, symbol: 'none', lineStyle: { color: '#24674f', width: 2.5 } }
      ]
    });
    this.charts[1].setOption({ ...common, series: [{ name: this.text('queueDepth'), type: 'line', data: result.queue, smooth: true, symbol: 'none', lineStyle: { color: '#d69454', width: 2.5 }, areaStyle: { color: 'rgba(214,148,84,.14)' } }] });
    this.charts[2].setOption({ ...common, yAxis: { ...common.yAxis, max: 100, axisLabel: { ...common.yAxis.axisLabel, formatter: '{value}%' } }, series: [{ name: this.text('workerUtil'), type: 'line', data: result.worker, smooth: true, symbol: 'none', lineStyle: { color: '#7189bd', width: 2.5 }, areaStyle: { color: 'rgba(113,137,189,.1)' } }] });
    this.charts[3].setOption({ ...common, yAxis: { ...common.yAxis, max: 100, axisLabel: { ...common.yAxis.axisLabel, formatter: '{value}%' } }, series: [{ name: this.text('postgresUtil'), type: 'line', data: result.postgres, smooth: true, symbol: 'none', lineStyle: { color: '#b27b92', width: 2.5 }, areaStyle: { color: 'rgba(178,123,146,.1)' } }] });
    requestAnimationFrame(() => this.charts.forEach(chart => chart.resize()));
  }

  metricValue(key: string): string {
    const result = this.result();
    if (!result) return '—';
    const values: Record<string, string> = {
      incoming: result.incoming.toLocaleString(),
      throughput: result.throughput.toLocaleString(),
      queueDepth: result.queueDepth.toLocaleString(),
      dropped: result.dropped.toLocaleString(),
      workerUtil: result.workerLoad + '%',
      postgresUtil: result.postgresLoad + '%'
    };
    return values[key] || '—';
  }
}

