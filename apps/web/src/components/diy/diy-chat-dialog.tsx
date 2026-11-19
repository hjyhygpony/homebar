"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { applyDiyTask, createDiyTask, getDiyTask } from "@/lib/diy";
import type { DiyRecipe, DiyTask, FlavorNode } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";

interface DiyChatDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  centerNode: FlavorNode | null;
}

const COST_HINT = "单次生成约 $0.002（sonnet + bare 模式）";

function parseRecipe(task: DiyTask): DiyRecipe | null {
  if (!task.result_json) return null;
  try {
    return JSON.parse(task.result_json) as DiyRecipe;
  } catch {
    return null;
  }
}

export function DiyChatDialog({
  open,
  onOpenChange,
  centerNode,
}: DiyChatDialogProps) {
  const [input, setInput] = useState("");
  const [task, setTask] = useState<DiyTask | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [applying, setApplying] = useState(false);
  const [appliedName, setAppliedName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const recipe = useMemo(() => (task ? parseRecipe(task) : null), [task]);
  const processing = task?.status === "queued" || task?.status === "running";

  // poll while queued/running
  useEffect(() => {
    if (!task || !processing) return;
    let cancelled = false;
    const timer = setInterval(async () => {
      try {
        const t = await getDiyTask(task.id);
        if (cancelled) return;
        setTask(t);
        if (t.status === "done" || t.status === "failed") {
          clearInterval(timer);
        }
      } catch {
        // 轮询失败不打断，下一轮再试
      }
    }, 1500);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [task, processing]);

  const submit = useCallback(async () => {
    const prompt = input.trim();
    if (!prompt) return;
    setSubmitting(true);
    setError(null);
    setAppliedName(null);
    try {
      const created = await createDiyTask(prompt, centerNode?.id);
      setTask(created);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSubmitting(false);
    }
  }, [input, centerNode]);

  const apply = useCallback(async () => {
    if (!task) return;
    setApplying(true);
    setError(null);
    try {
      const detail = await applyDiyTask(task.id);
      setAppliedName(detail.name);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setApplying(false);
    }
  }, [task]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>和 AI 讨论</DialogTitle>
        </DialogHeader>

        {centerNode ? (
          <p className="text-xs text-muted-foreground">
            风味起点：{centerNode.name_zh ?? centerNode.name}（{centerNode.name}）
          </p>
        ) : null}

        {!task ? (
          <div className="flex flex-col gap-3">
            <Textarea
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="描述你想要的风味、场景或灵感，例如：想要一杯带烟熏感的威士忌酸，适合秋天的夜晚"
              rows={4}
            />
            <div className="flex items-center justify-between">
              <p className="text-xs text-muted-foreground">{COST_HINT}</p>
              <Button onClick={submit} disabled={submitting || !input.trim()}>
                {submitting ? "提交中…" : "生成配方"}
              </Button>
            </div>
          </div>
        ) : processing ? (
          <div className="flex flex-col items-center gap-2 py-8 text-sm text-muted-foreground">
            <p>{task.status === "queued" ? "排队中…" : "生成中…"}</p>
            <p className="text-xs">第 {task.attempts} 次尝试 · 预计数秒</p>
          </div>
        ) : task.status === "failed" ? (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-destructive">{task.error || "生成失败"}</p>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setTask(null)}>
                返回修改
              </Button>
              <Button onClick={submit} disabled={submitting}>
                重试
              </Button>
            </div>
          </div>
        ) : recipe ? (
          <div className="flex max-h-[60vh] flex-col gap-3 overflow-auto">
            <div>
              <h3 className="text-base font-semibold">{recipe.name}</h3>
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                <span>甜酸 {recipe.sweet_sour}</span>
                <span>· 浓郁 {recipe.richness}</span>
                <span>· 酒精感 {recipe.alcohol_perception}</span>
                {recipe.abv != null ? <span>· ABV {recipe.abv}%</span> : null}
                {task.cost_usd != null ? (
                  <span>· 成本 ${task.cost_usd.toFixed(4)}</span>
                ) : null}
              </div>
            </div>

            {recipe.reasoning ? (
              <div className="rounded-md bg-muted/50 p-2 text-xs text-muted-foreground">
                {recipe.reasoning}
              </div>
            ) : null}

            <div className="rounded-md border">
              <ul className="divide-y text-sm">
                {recipe.ingredients.map((ing, i) => (
                  <li key={i} className="flex items-center justify-between gap-2 px-3 py-1.5">
                    <span className="font-medium">
                      {ing.name}
                      {ing.is_garnish ? (
                        <Badge variant="secondary" className="ml-2">装饰</Badge>
                      ) : null}
                    </span>
                    <span className="text-muted-foreground">
                      {ing.amount != null ? `${ing.amount} ${ing.unit}` : ing.unit}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="text-sm">
              <p className="mb-1 font-medium">做法</p>
              <p className="whitespace-pre-wrap text-muted-foreground">{recipe.steps}</p>
            </div>

            {recipe.sources?.length ? (
              <div className="text-xs text-muted-foreground">
                <p className="mb-1 font-medium">引用来源</p>
                <ul className="list-inside list-disc">
                  {recipe.sources.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            {error ? <p className="text-sm text-destructive">{error}</p> : null}

            {appliedName ? (
              <p className="rounded-md bg-muted/50 px-3 py-2 text-sm">
                已加入酒单：{appliedName}
              </p>
            ) : (
              <Button onClick={apply} disabled={applying}>
                {applying ? "加入中…" : "加入酒单"}
              </Button>
            )}
          </div>
        ) : null}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            关闭
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
