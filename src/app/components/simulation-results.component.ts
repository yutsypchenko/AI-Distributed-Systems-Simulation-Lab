import { AfterViewInit, Component, ElementRef, Input, OnChanges, OnDestroy, SimpleChanges, ViewChild } from '@angular/core';
import * as echarts from 'echarts';
import { Language, SimulationResult } from '../models';

@Component({
  selector: 'app-simulation-results',
  standalone: true,
  templateUrl: './simulation-results.component.html',
  styleUrl: './simulation-results.component.css'
})
export class SimulationResultsComponent implements AfterViewInit, OnChanges, OnDestroy {
  @ViewChild('throughputChart') private throughputChart!: ElementRef<HTMLDivElement>;
  @ViewChild('queueChart') private queueChart!: ElementRef<HTMLDivElement>;
  @ViewChild('workerChart') private workerChart!: ElementRef<HTMLDivElement>;
  @ViewChild('postgresChart') private postgresChart!: ElementRef<HTMLDivElement>;

  @Input() result: SimulationResult | null = null;
  @Input() chartHint = '';
  @Input() language: Language = 'en';
  @Input({ required: true }) t!: (key: string) => string;

  private charts: echarts.ECharts[] = [];
  private resizeObserver?: ResizeObserver;

  ngAfterViewInit(): void {
    this.resizeObserver = new ResizeObserver(() => this.charts.forEach(chart => chart.resize()));
    [this.throughputChart.nativeElement, this.queueChart.nativeElement, this.workerChart.nativeElement, this.postgresChart.nativeElement]
      .forEach(element => this.resizeObserver?.observe(element));
    if (this.result) this.renderCharts(this.result);
  }

  ngOnChanges(changes: SimpleChanges): void {
    if ((changes['result'] || changes['language']) && this.result && this.throughputChart) {
      this.renderCharts(this.result);
    }
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    this.charts.forEach(chart => chart.dispose());
  }

  metricValue(key: string): string {
    if (!this.result) return '—';
    const values: Record<string, string> = {
      incoming: this.result.incoming.toLocaleString(),
      throughput: this.result.throughput.toLocaleString(),
      queueDepth: this.result.queueDepth.toLocaleString(),
      dropped: this.result.dropped.toLocaleString(),
      workerUtil: this.result.workerLoad + '%',
      postgresUtil: this.result.postgresLoad + '%'
    };
    return values[key] || '—';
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
      tooltip: { trigger: 'axis' as const, backgroundColor: '#272333', borderWidth: 0, textStyle: { color: '#f5f1ff' } },
      xAxis: { type: 'category' as const, data: result.labels, boundaryGap: false, axisLine: { lineStyle: { color: '#36364a' } }, axisLabel: { color: '#9698ad', fontSize: 10, interval: 4 } },
      yAxis: { type: 'value' as const, min: 0, splitLine: { lineStyle: { color: '#303041', type: 'dashed' as const } }, axisLabel: { color: '#9698ad', fontSize: 10 } }
    };
    this.charts[0].setOption({
      ...common,
      legend: { top: 0, right: 12, textStyle: { color: '#a6a7bb', fontSize: 10 }, itemWidth: 10, itemHeight: 6 },
      series: [
        { name: this.t('incomingShort'), type: 'line', data: result.labels.map(() => result.incoming), smooth: true, symbol: 'none', lineStyle: { color: '#55d4b8', width: 2 }, areaStyle: { color: 'rgba(85,212,184,.08)' } },
        { name: this.t('throughput'), type: 'line', data: result.processed, smooth: true, symbol: 'none', lineStyle: { color: '#9a7aff', width: 2.5 } }
      ]
    });
    this.charts[1].setOption({ ...common, series: [{ name: this.t('queueDepth'), type: 'line', data: result.queue, smooth: true, symbol: 'none', lineStyle: { color: '#e7a960', width: 2.5 }, areaStyle: { color: 'rgba(231,169,96,.14)' } }] });
    this.charts[2].setOption({ ...common, yAxis: { ...common.yAxis, max: 100, axisLabel: { ...common.yAxis.axisLabel, formatter: '{value}%' } }, series: [{ name: this.t('workerUtil'), type: 'line', data: result.worker, smooth: true, symbol: 'none', lineStyle: { color: '#9a7aff', width: 2.5 }, areaStyle: { color: 'rgba(154,122,255,.1)' } }] });
    this.charts[3].setOption({ ...common, yAxis: { ...common.yAxis, max: 100, axisLabel: { ...common.yAxis.axisLabel, formatter: '{value}%' } }, series: [{ name: this.t('postgresUtil'), type: 'line', data: result.postgres, smooth: true, symbol: 'none', lineStyle: { color: '#55d4b8', width: 2.5 }, areaStyle: { color: 'rgba(85,212,184,.1)' } }] });
    requestAnimationFrame(() => this.charts.forEach(chart => chart.resize()));
  }
}

