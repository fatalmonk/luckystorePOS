import { useRef, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';

/** Shared inventory-only responsive sheet. Read and edit panels retain their content/actions. */
export function InventoryProductSheet({ open, onRequestClose, title, description, children, editing = false, style, closeButtonRef }: {
  open: boolean; onRequestClose: () => void; title: string; description: string; children: ReactNode;
  editing?: boolean; style?: CSSProperties; closeButtonRef?: RefObject<HTMLButtonElement | null>;
}) {
  const trigger = useRef<HTMLElement | null>(null);
  return <Sheet open={open} onOpenChange={next => { if (!next) onRequestClose(); }}>
    <SheetContent side="right" showCloseButton={!editing} style={style}
      className={cn('flex flex-col w-full max-w-full sm:max-w-none bg-surface border-border gap-0 p-0 overflow-hidden min-h-0',
        'max-lg:top-auto max-lg:bottom-0 max-lg:left-0 max-lg:right-0 max-lg:h-[90dvh] max-lg:max-h-[92dvh] max-lg:rounded-t-3xl max-lg:border-t max-lg:border-l-0 lg:max-w-[480px] lg:h-full lg:inset-y-0 lg:right-0 lg:left-auto',
        'max-lg:data-[state=open]:slide-in-from-bottom max-lg:data-[state=closed]:slide-out-to-bottom max-lg:data-[state=open]:[--tw-enter-translate-x:0%] max-lg:data-[state=closed]:[--tw-exit-translate-x:0%]')}
      onOpenAutoFocus={event => {
        trigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        if (closeButtonRef?.current) { event.preventDefault(); closeButtonRef.current.focus(); }
      }}
      onCloseAutoFocus={event => {
        event.preventDefault();
        // Do not steal focus from a newly opened dialog when transitioning detail → edit.
        const nextDialog = document.activeElement?.closest('[role="dialog"], [role="alertdialog"]');
        if (!nextDialog && trigger.current?.isConnected) trigger.current.focus();
      }}>
      <SheetHeader className={editing ? 'sr-only' : 'shrink-0 border-b border-border px-4 py-4 sm:px-6 pr-12'}>
        <SheetTitle>{title}</SheetTitle><SheetDescription>{description}</SheetDescription>
      </SheetHeader>
      {editing ? <>{children}</> : <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 sm:px-6 pb-[max(env(safe-area-inset-bottom,16px),16px)]">{children}</div>}
    </SheetContent>
  </Sheet>;
}
