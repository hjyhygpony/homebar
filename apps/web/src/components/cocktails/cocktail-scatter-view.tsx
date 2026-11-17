"use client";

// 坐标视图（散点图）：X/Y 轴从 甜酸/浓郁/酒精感/ABV 四维任选；
// 点色 = 酒精感（0–10 色阶），点大小 = ABV（null 用固定小点）。
// 纯 SVG 实现，viewBox 自适应宽度。

import { useMemo, useState } from "react";

import type { CocktailSummary } from "@/lib/types";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type AxisKey = "sweet_sour" | "richness" | "alcohol_perception" | "abv";

const AXIS_OPTIONS: Array<{ value: AxisKey; label: string }> = [
  { value: "sweet_sour", label: "甜酸" },
  { value: "richness", label: "浓郁" },
  { value: "alcohol_perception", label: "酒精感" },
  { value: "abv", label: "ABV" },
];

const AXIS_LABELS: Record<AxisKey, string> = {
  sweet_sour: "甜酸",
  richness: "浓郁",
  alcohol_perception: "酒精感",
  abv: "ABV",
};

// viewBox 坐标系（通过 className="h-auto w-full" 等比缩放）
const VIEW_W = 720;
const VIEW_H = 440;
const MARGIN = { top: 20, right: 24, bottom: 44, left: 48 };
const PLOT_W = VIEW_W - MARGIN.left - MARGIN.right;
const PLOT_H = VIEW_H - MARGIN.top - MARGIN.bottom;

const UNKNOWN_ABV_RADIUS = 5;

// 酒精感 0–10 → 蓝（弱）到红（强）
function alcoholColor(value: number): string {
  const t = Math.min(10, Math.max(0, value)) / 10;
  const hue = 215 - t * 207;
  return `hsl(${Math.round(hue)} 72% 52%)`;
}

function axisValue(item: CocktailSummary, key: AxisKey): number | null {
  return key === "abv" ? item.abv : item[key];
}

// ABV 轴：按数据 min–max 取整齐刻度；0–10 维固定 [0,10]
interface AxisScale {
  domain: [number, number];
  ticks: number[];
  toCoord: (value: number) => number;
}

function buildScale(key: AxisKey, values: number[], size: number): AxisScale {
  let domain: [number, number];
  let ticks: number[];
  if (key === "abv" && values.length === 0) {
    domain = [0, 10];
    ticks = [0, 2, 4, 6, 8, 10];
  } else if (key === "abv") {
    let lo = Math.min(...values);
    let hi = Math.max(...values);
    if (lo === hi) {
      lo = Math.max(0, lo - 5);
      hi = hi + 5;
    }
    const rawStep = (hi - lo) / 4;
    const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
    const norm = rawStep / mag;
    const step = (norm > 5 ? 10 : norm > 2 ? 5 : norm > 1 ? 2 : 1) * mag;
    // 域两端各留半个步距，避免极值点贴边；刻度仍取整步距
    const d0 = Math.max(0, Math.floor(lo / step) * step - step / 2);
    const d1 = Math.ceil(hi / step) * step + step / 2;
    domain = [d0, d1];
    ticks = [];
    for (let t = Math.ceil(d0 / step) * step; t <= d1; t += step) {
      ticks.push(Math.round(t * 100) / 100);
    }
  } else {
    domain = [0, 10];
    ticks = [0, 2, 4, 6, 8, 10];
  }
  const [d0, d1] = domain;
  return {
    domain,
    ticks,
    toCoord: (value) => ((value - d0) / (d1 - d0)) * size,
  };
}

function formatTick(key: AxisKey, value: number): string {
  return key === "abv" ? `${value}%` : String(value);
}

interface CocktailScatterViewProps {
  items: CocktailSummary[];
  loaded: boolean;
  onSelect: (id: number) => void;
}

export function CocktailScatterView({ items, loaded, onSelect }: CocktailScatterViewProps) {
  const [xKey, setXKey] = useState<AxisKey>("sweet_sour");
  const [yKey, setYKey] = useState<AxisKey>("richness");
  const [hoveredId, setHoveredId] = useState<number | null>(null);

  const abvOnAxis = xKey === "abv" || yKey === "abv";
  // abv 作轴时，abv 为 null 的酒不绘入
  const plotted = useMemo(
    () =>
      abvOnAxis ? items.filter((item) => item.abv !== null) : items,
    [items, abvOnAxis],
  );
  const hiddenCount = items.length - plotted.length;

  const xScale = useMemo(
    () => buildScale(xKey, plotted.map((item) => axisValue(item, xKey) ?? 0), PLOT_W),
    [xKey, plotted],
  );
  const yScale = useMemo(
    () => buildScale(yKey, plotted.map((item) => axisValue(item, yKey) ?? 0), PLOT_H),
    [yKey, plotted],
  );

  const maxAbv = useMemo(() => {
    const values = items
      .map((item) => item.abv)
      .filter((value): value is number => value !== null);
    return values.length > 0 ? Math.max(...values) : null;
  }, [items]);

  function radiusOf(item: CocktailSummary): number {
    if (item.abv === null || maxAbv === null || maxAbv <= 0) return UNKNOWN_ABV_RADIUS;
    return 5 + 9 * (item.abv / maxAbv);
  }

  const points = plotted.map((item) => {
    const xValue = axisValue(item, xKey) ?? 0;
    const yValue = axisValue(item, yKey) ?? 0;
    return {
      item,
      cx: MARGIN.left + xScale.toCoord(xValue),
      cy: MARGIN.top + (PLOT_H - yScale.toCoord(yValue)),
      r: radiusOf(item),
    };
  });

  const hoveredPoint = points.find((point) => point.item.id === hoveredId) ?? null;

  const legendGradient = `linear-gradient(to right, ${alcoholColor(0)}, ${alcoholColor(5)}, ${alcoholColor(10)})`;

  if (loaded && items.length === 0) {
    return (
      <div className="rounded-md border py-10 text-center text-sm text-muted-foreground">
        没有符合筛选条件的酒，试试调整或重置筛选。
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-md border p-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1.5">
          <Label>X 轴</Label>
          <Select value={xKey} onValueChange={(value) => setXKey(value as AxisKey)}>
            <SelectTrigger aria-label="X 轴维度" className="min-w-28">
              <SelectValue>{(value: AxisKey) => AXIS_LABELS[value]}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {AXIS_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>Y 轴</Label>
          <Select value={yKey} onValueChange={(value) => setYKey(value as AxisKey)}>
            <SelectTrigger aria-label="Y 轴维度" className="min-w-28">
              <SelectValue>{(value: AxisKey) => AXIS_LABELS[value]}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {AXIS_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1.5 sm:ml-auto">
          <span className="text-xs text-muted-foreground">
            颜色 = 酒精感 · 大小 = ABV
          </span>
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-muted-foreground tabular-nums">0</span>
            <div
              className="h-2 w-28 rounded-full"
              style={{ background: legendGradient }}
              role="img"
              aria-label="酒精感色阶，从 0 到 10"
            />
            <span className="text-xs text-muted-foreground tabular-nums">10</span>
          </div>
        </div>
      </div>

      {hiddenCount > 0 ? (
        <p className="text-xs text-muted-foreground">
          {hiddenCount} 杯 ABV 未知已隐藏
        </p>
      ) : null}

      <div className="relative">
        <svg
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          className="h-auto w-full select-none"
        >
          {/* 网格与刻度 */}
          {xScale.ticks.map((tick) => {
            const x = MARGIN.left + xScale.toCoord(tick);
            return (
              <g key={`x-${tick}`}>
                <line
                  x1={x}
                  y1={MARGIN.top}
                  x2={x}
                  y2={MARGIN.top + PLOT_H}
                  stroke="currentColor"
                  className="text-border"
                  strokeWidth={1}
                />
                <text
                  x={x}
                  y={MARGIN.top + PLOT_H + 16}
                  textAnchor="middle"
                  className="fill-muted-foreground text-[11px] tabular-nums"
                >
                  {formatTick(xKey, tick)}
                </text>
              </g>
            );
          })}
          {yScale.ticks.map((tick) => {
            const y = MARGIN.top + (PLOT_H - yScale.toCoord(tick));
            return (
              <g key={`y-${tick}`}>
                <line
                  x1={MARGIN.left}
                  y1={y}
                  x2={MARGIN.left + PLOT_W}
                  y2={y}
                  stroke="currentColor"
                  className="text-border"
                  strokeWidth={1}
                />
                <text
                  x={MARGIN.left - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-muted-foreground text-[11px] tabular-nums"
                >
                  {formatTick(yKey, tick)}
                </text>
              </g>
            );
          })}
          {/* 轴标题 */}
          <text
            x={MARGIN.left + PLOT_W / 2}
            y={VIEW_H - 6}
            textAnchor="middle"
            className="fill-foreground text-[12px]"
          >
            {AXIS_LABELS[xKey]}
          </text>
          <text
            x={-(MARGIN.top + PLOT_H / 2)}
            y={14}
            textAnchor="middle"
            transform="rotate(-90)"
            className="fill-foreground text-[12px]"
          >
            {AXIS_LABELS[yKey]}
          </text>

          {/* 数据点：始终按 items 原数组顺序渲染，绝不因 hover 重排 DOM。
              否则快速点击时 mousedown/mouseup 之间节点被移动，浏览器会丢掉 click。 */}
          {points.map(({ item, cx, cy, r }) => {
            const hovered = item.id === hoveredId;
            return (
              <circle
                key={item.id}
                cx={cx}
                cy={cy}
                r={hovered ? r + 2 : r}
                fill={alcoholColor(item.alcohol_perception)}
                fillOpacity={0.85}
                stroke={hovered ? "currentColor" : "white"}
                strokeWidth={hovered ? 2 : 1}
                className="cursor-pointer text-foreground outline-none focus-visible:stroke-[3]"
                tabIndex={0}
                role="button"
                aria-label={`${item.name}：甜酸 ${item.sweet_sour}，浓郁 ${item.richness}，酒精感 ${item.alcohol_perception}，ABV ${item.abv !== null ? `${item.abv}%` : "未知"}`}
                onMouseEnter={() => setHoveredId(item.id)}
                onMouseLeave={() => setHoveredId(null)}
                onFocus={() => setHoveredId(item.id)}
                onBlur={() => setHoveredId(null)}
                onClick={() => onSelect(item.id)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onSelect(item.id);
                  }
                }}
              />
            );
          })}

          {/* hover 高亮描边：用覆盖层保证置顶，但不移动原 DOM、不拦截点击 */}
          {hoveredPoint ? (
            <circle
              cx={hoveredPoint.cx}
              cy={hoveredPoint.cy}
              r={hoveredPoint.r + 2}
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              className="pointer-events-none text-foreground"
              aria-hidden="true"
            />
          ) : null}
        </svg>

        {hoveredPoint ? (
          <div
            className="pointer-events-none absolute z-10 w-40 rounded-md border bg-popover px-2.5 py-2 text-xs shadow-md"
            style={{
              left: `${Math.min(88, Math.max(12, (hoveredPoint.cx / VIEW_W) * 100))}%`,
              top: `calc(${(hoveredPoint.cy / VIEW_H) * 100}% - ${hoveredPoint.r + 10}px)`,
              transform: "translate(-50%, -100%)",
            }}
          >
            <p className="mb-1 font-medium">{hoveredPoint.item.name}</p>
            <p className="text-muted-foreground tabular-nums">
              甜酸 {hoveredPoint.item.sweet_sour} · 浓郁 {hoveredPoint.item.richness}
              <br />
              酒精感 {hoveredPoint.item.alcohol_perception} · ABV{" "}
              {hoveredPoint.item.abv !== null
                ? `${hoveredPoint.item.abv}%`
                : "未知"}
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
