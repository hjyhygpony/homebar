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
import type { CocktailSummary } from "@/lib/types";

interface DeleteCocktailDialogProps {
  cocktail: CocktailSummary | null;
  onOpenChange: (open: boolean) => void;
  onConfirm: (cocktail: CocktailSummary) => Promise<void>;
}

export function DeleteCocktailDialog({
  cocktail,
  onOpenChange,
  onConfirm,
}: DeleteCocktailDialogProps) {
  return (
    <AlertDialog open={cocktail !== null} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>删除酒</AlertDialogTitle>
          <AlertDialogDescription>
            确定要删除「{cocktail?.name}」吗？此操作无法撤销。
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() => cocktail && onConfirm(cocktail)}
          >
            删除
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
