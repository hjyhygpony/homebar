"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  applyDiyTask,
  createDiyTask,
  getDiyTask,
  getDiyTasksByConversation,
} from "@/lib/diy";
import type {
  DiyDiscussion,
  DiyRecipe,
  DiySuggestion,
  DiyTask,
  DiyTaskKind,
  FlavorNode,
} from "@/lib/types";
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
  basket: FlavorNode[];
  conversationId: number | null;
  onConversationId: (id: number | null) => void;
}

const COST_HINT = "单次约 $0.002（sonnet + bare 模式）";
const BASKET_MARK = "\n\n参考风味篮子：";
const DEFAULT_GENERATE_PROMPT = "请基于以上讨论，生成一款最终的鸡尾酒配方。";

// 历史 prompt 里带了篮子后缀，展示用户气泡时去掉
function userText(prompt: string): string {
  const idx = prompt.indexOf(BASKET_MARK);
  return idx === -1 ? prompt : prompt.slice(0, idx);
}

function parseJson<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function DiyChatDialog({
  open,
  onOpenChange,
  centerNode,
  basket,
  conversationId,
  onConversationId,
}: DiyChatDialogProps) {
  const [tasks, setTasks] = useState<DiyTask[]>([]);
  const [input, setInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [applyingId, setApplyingId] = useState<number | null>(null);
  const [applied, setApplied] = useState<Record<number, string>>({});
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const prevLastStatus = useRef<string | null>(null);
  const autoStarted = useRef(false);

  const basketText = useMemo(
    () => basket.map((b) => b.name_zh ?? b.name).join("、"),
    [basket],
  );

  // 打开且已有会话 id 时拉取历史，关闭重开可恢复
  useEffect(() => {
    if (!open || conversationId == null) return;
    let cancelled = false;
    getDiyTasksByConversation(conversationId)
      .then((items) => {
        if (!cancelled) setTasks(items);
      })
      .catch(() => {
        // 拉取失败不致命，保留本地已有消息
      });
    return () => {
      cancelled = true;
    };
  }, [open, conversationId]);

  const pendingIds = useMemo(
    () =>
      tasks
        .filter((t) => t.status === "queued" || t.status === "running")
        .map((t) => t.id),
    [tasks],
  );

  // 轮询所有排队/进行中的任务
  useEffect(() => {
    if (pendingIds.length === 0) return;
    let cancelled = false;
    const timer = setInterval(async () => {
      try {
        const updated = await Promise.all(pendingIds.map((id) => getDiyTask(id)));
        if (cancelled) return;
        setTasks((prev) =>
          prev.map((t) => updated.find((u) => u.id === t.id) ?? t),
        );
      } catch {
        // 轮询失败不打断，下一轮再试
      }
    }, 1500);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [pendingIds]);

  // 新消息出现 / 最后一条任务状态变化时自动滚动到底部，并在回复完成后聚焦输入框
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
    const last = tasks[tasks.length - 1] ?? null;
    const status = last?.status ?? null;
    if (status === "done" && prevLastStatus.current !== "done") {
      inputRef.current?.focus();
    }
    prevLastStatus.current = status;
  }, [tasks]);

  // 新对话（无 conversationId）且篮子非空：自动创建一条开场 discuss（仅一次）
  useEffect(() => {
    if (!open || autoStarted.current) return;
    if (conversationId != null) return;
    if (basket.length === 0 || tasks.length !== 0) return;
    autoStarted.current = true;
    const prompt = `请根据篮子里的风味，给出搭配思路和方向建议${BASKET_MARK}${basketText}`;
    (async () => {
      try {
        const created = await createDiyTask({
          prompt,
          kind: "discuss",
          center_node_id: centerNode?.id,
        });
        setTasks((prev) => (prev.length ? prev : [created]));
        if (created.conversation_id != null) {
          onConversationId(created.conversation_id);
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    })();
  }, [
    open,
    conversationId,
    basket.length,
    tasks.length,
    basketText,
    centerNode,
    onConversationId,
  ]);

  const submit = useCallback(
    async (kind: DiyTaskKind) => {
      const text = input.trim();
      if (submitting) return;
      if (kind === "discuss" && !text) return;
      setSubmitting(true);
      setError(null);
      try {
        const base = text || DEFAULT_GENERATE_PROMPT;
        const prompt = basketText ? `${base}${BASKET_MARK}${basketText}` : base;
        const lastTask = tasks.length ? tasks[tasks.length - 1] : null;
        const created = await createDiyTask({
          prompt,
          kind,
          center_node_id: centerNode?.id,
          conversation_id: conversationId ?? undefined,
          parent_task_id: kind === "generate" ? lastTask?.id : undefined,
        });
        setTasks((prev) => [...prev, created]);
        if (conversationId == null && created.conversation_id != null) {
          onConversationId(created.conversation_id);
        }
        setInput("");
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setSubmitting(false);
      }
    },
    [input, submitting, basketText, tasks, centerNode, conversationId, onConversationId],
  );

  const apply = useCallback(async (taskId: number) => {
    setApplyingId(taskId);
    setError(null);
    try {
      const detail = await applyDiyTask(taskId);
      setApplied((prev) => ({ ...prev, [taskId]: detail.name }));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setApplyingId(null);
    }
  }, []);

  const useSuggestion = useCallback((s: DiySuggestion) => {
    setInput(`${s.title}：${s.description}`);
  }, []);

  const newConversation = useCallback(() => {
    setTasks([]);
    setInput("");
    setApplied({});
    setError(null);
    onConversationId(null);
  }, [onConversationId]);

  const busy = pendingIds.length > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between gap-2">
            <span>和 AI 讨论</span>
            {conversationId != null ? (
              <button
                type="button"
                onClick={newConversation}
                className="text-xs font-normal text-muted-foreground hover:text-foreground"
              >
                新对话
              </button>
            ) : null}
          </DialogTitle>
        </DialogHeader>

        {centerNode || basket.length > 0 ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {centerNode ? (
              <span>
                风味起点：{centerNode.name_zh ?? centerNode.name}（
                {centerNode.name}）
              </span>
            ) : null}
            {basket.length > 0 ? (
              <span>篮子：{basketText}</span>
            ) : null}
          </div>
        ) : null}

        <div
          ref={scrollRef}
          className="flex max-h-[52vh] min-h-[160px] flex-col gap-4 overflow-auto py-1"
        >
          {tasks.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              描述想要的风味或场景，开始和 AI 讨论
            </p>
          ) : null}
          {tasks.map((task) => (
            <TaskBlock
              key={task.id}
              task={task}
              appliedName={applied[task.id] ?? null}
              applying={applyingId === task.id}
              onApply={() => apply(task.id)}
              onUseSuggestion={useSuggestion}
            />
          ))}
        </div>

        {error ? <p className="text-sm text-destructive">{error}</p> : null}

        <div className="flex flex-col gap-2">
          <Textarea
            ref={inputRef}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="描述想要的风味或场景；可点上方讨论中的方向建议快速填入"
            rows={2}
          />
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">{COST_HINT}</p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => submit("discuss")}
                disabled={submitting || busy || !input.trim()}
              >
                发送讨论
              </Button>
              <Button
                onClick={() => submit("generate")}
                disabled={submitting || busy}
              >
                确认生成
              </Button>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            关闭
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function TaskBlock({
  task,
  appliedName,
  applying,
  onApply,
  onUseSuggestion,
}: {
  task: DiyTask;
  appliedName: string | null;
  applying: boolean;
  onApply: () => void;
  onUseSuggestion: (s: DiySuggestion) => void;
}) {
  const discussion =
    task.kind === "discuss"
      ? parseJson<DiyDiscussion>(task.result_json)
      : null;
  const recipe =
    task.kind === "generate" ? parseJson<DiyRecipe>(task.result_json) : null;
  const processing = task.status === "queued" || task.status === "running";

  return (
    <div className="flex flex-col gap-2">
      <div className="ml-auto max-w-[85%] rounded-md bg-primary/10 px-3 py-2 text-sm">
        {userText(task.prompt)}
      </div>

      {processing ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
          {task.status === "queued" ? "排队中…" : "生成中…"}
        </div>
      ) : task.status === "failed" ? (
        <p className="text-sm text-destructive">
          {task.error || "处理失败"}
        </p>
      ) : discussion ? (
        <div className="rounded-md border px-3 py-2">
          <p className="whitespace-pre-wrap text-sm">{discussion.reply}</p>
          {discussion.suggestions.length > 0 ? (
            <div className="mt-2 rounded-md border bg-accent/50 p-2">
              <p className="text-sm font-semibold">方向建议</p>
              <ul className="mt-1.5 space-y-1">
                {discussion.suggestions.map((s, i) => (
                  <li key={i}>
                    <button
                      type="button"
                      onClick={() => onUseSuggestion(s)}
                      className="w-full rounded-md border bg-background px-2 py-1 text-left text-xs hover:bg-accent"
                    >
                      <span className="font-medium">{s.title}</span>
                      <span className="text-muted-foreground">
                        ：{s.description}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {discussion.similar_cocktails.length > 0 ? (
            <div className="mt-2">
              <p className="text-xs font-medium text-muted-foreground">
                类似经典
              </p>
              <ul className="mt-1 space-y-0.5 text-xs text-muted-foreground">
                {discussion.similar_cocktails.map((c, i) => (
                  <li key={i}>
                    <span className="font-medium text-foreground">
                      {c.name}
                    </span>
                    （{c.structure}）{c.why}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <TaskSources sources={discussion.sources} cost={task.cost_usd} />
        </div>
      ) : recipe ? (
        <div className="rounded-md border px-3 py-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-semibold">{recipe.name}</h3>
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
              <span>甜酸 {recipe.sweet_sour}</span>
              <span>· 浓郁 {recipe.richness}</span>
              <span>· 酒精感 {recipe.alcohol_perception}</span>
              {recipe.abv != null ? <span>· ABV {recipe.abv}%</span> : null}
            </div>
          </div>

          {recipe.reasoning ? (
            <div className="mt-2 rounded-md bg-muted/50 p-2 text-xs text-muted-foreground">
              {recipe.reasoning}
            </div>
          ) : null}

          <ul className="mt-2 divide-y rounded-md border text-sm">
            {recipe.ingredients.map((ing, i) => (
              <li
                key={i}
                className="flex items-center justify-between gap-2 px-3 py-1.5"
              >
                <span className="font-medium">
                  {ing.name}
                  {ing.is_garnish ? (
                    <Badge variant="secondary" className="ml-2">
                      装饰
                    </Badge>
                  ) : null}
                </span>
                <span className="text-muted-foreground">
                  {ing.amount != null ? `${ing.amount} ${ing.unit}` : ing.unit}
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-2 text-sm">
            <p className="mb-1 font-medium">做法</p>
            <p className="whitespace-pre-wrap text-muted-foreground">
              {recipe.steps}
            </p>
          </div>

          <TaskSources sources={recipe.sources} cost={task.cost_usd} />

          <div className="mt-2">
            {appliedName ? (
              <p className="rounded-md bg-muted/50 px-3 py-2 text-sm">
                已加入酒单：{appliedName}
              </p>
            ) : (
              <Button size="sm" onClick={onApply} disabled={applying}>
                {applying ? "加入中…" : "加入酒单"}
              </Button>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function TaskSources({
  sources,
  cost,
}: {
  sources: string[] | undefined;
  cost: number | null;
}) {
  const hasSources = sources && sources.length > 0;
  if (!hasSources && cost == null) return null;
  return (
    <div className="mt-2 flex flex-wrap items-end justify-between gap-2 text-[11px] text-muted-foreground">
      {hasSources ? (
        <div>
          <p className="font-medium">来源</p>
          <ul className="list-inside list-disc">
            {sources!.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
      ) : (
        <span />
      )}
      {cost != null ? <span>成本 ${cost.toFixed(4)}</span> : null}
    </div>
  );
}
