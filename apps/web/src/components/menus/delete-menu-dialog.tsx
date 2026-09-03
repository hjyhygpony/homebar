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
import type { Menu } from "@/lib/types";

interface DeleteMenuDialogProps {
  menu: Menu | null;
  onOpenChange: (open: boolean) => void;
  onConfirm: (menu: Menu) => Promise<void>;
}

export function DeleteMenuDialog({
  menu,
  onOpenChange,
  onConfirm,
}: DeleteMenuDialogProps) {
  return (
    <AlertDialog open={menu !== null} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>删除菜单</AlertDialogTitle>
          <AlertDialogDescription>
            确定要删除「{menu?.name}」吗？此操作无法撤销。
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() => menu && onConfirm(menu)}
          >
            删除
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
