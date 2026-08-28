"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { Ingredient } from "@/lib/ingredients";

interface DeleteIngredientDialogProps {
  ingredient: Ingredient | null;
  onOpenChange: (open: boolean) => void;
  onConfirm: (ingredient: Ingredient) => Promise<void>;
}

export function DeleteIngredientDialog({
  ingredient,
  onOpenChange,
  onConfirm,
}: DeleteIngredientDialogProps) {
  return (
    <AlertDialog open={ingredient !== null} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>删除材料</AlertDialogTitle>
          <AlertDialogDescription>
            确定要删除「{ingredient?.name}」吗？此操作无法撤销。
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() => ingredient && onConfirm(ingredient)}
          >
            删除
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
