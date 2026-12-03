"use client";

import { useState } from "react";

import { FLAVOR_CATEGORY_LABELS } from "@/components/diy/flavor-layout";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createFlavorEdge, createFlavorNode } from "@/lib/flavors";
import type { FlavorNode } from "@/lib/types";

const NO_CATEGORY = "none";
const CATEGORY_OPTIONS = Object.entries(FLAVOR_CATEGORY_LABELS);

interface AddFlavorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  centerNode: FlavorNode | null;
  onCreated: (node: FlavorNode) => Promise<void> | void;
}

export function AddFlavorDialog({
  open,
  onOpenChange,
  centerNode,
  onCreated,
}: AddFlavorDialogProps) {
  const [name, setName] = useState("");
  const [nameZh, setNameZh] = useState("");
  const [category, setCategory] = useState<string>(NO_CATEGORY);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError("请输入英文名");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const created = await createFlavorNode({
        name: trimmed,
        name_zh: nameZh.trim() || null,
        category: category === NO_CATEGORY ? null : category,
      });
      if (centerNode) {
        await createFlavorEdge({
          source_id: centerNode.id,
          target_id: created.id,
        });
      }
      await onCreated(created);
      onOpenChange(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>添加风味</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="flavor-name">英文名</Label>
            <Input
              id="flavor-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="如：Kiwi"
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="flavor-name-zh">中文名（可选）</Label>
            <Input
              id="flavor-name-zh"
              value={nameZh}
              onChange={(event) => setNameZh(event.target.value)}
              placeholder="如：奇异果"
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label>分类（可选）</Label>
            <Select
              value={category}
              onValueChange={(value) => {
                if (value) setCategory(value);
              }}
            >
              <SelectTrigger aria-label="分类">
                <SelectValue>
                  {(value: string) =>
                    value === NO_CATEGORY
                      ? "不指定分类"
                      : FLAVOR_CATEGORY_LABELS[value] ?? value
                  }
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_CATEGORY}>不指定分类</SelectItem>
                {CATEGORY_OPTIONS.map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <p className="text-xs text-muted-foreground">
            {centerNode
              ? `添加后将自动与当前中心「${centerNode.name_zh ?? centerNode.name}」建立关联`
              : "添加后可在列表中找到；从左侧选择中心风味时会自动建立关联"}
          </p>

          {error ? <p className="text-sm text-destructive">{error}</p> : null}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              取消
            </Button>
            <Button type="submit" disabled={submitting || !name.trim()}>
              {submitting ? "添加中…" : "添加"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
