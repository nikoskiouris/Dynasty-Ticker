import * as Dialog from "@radix-ui/react-dialog";
import { useRef } from "react";

/** Keep the explanation beside its trigger, or dock a long explanation at the foot of a phone. */
export function LuckTip({ text }: { text: string }) {
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  function place() {
    const rect = trigger.current?.getBoundingClientRect();
    const pop = panel.current;
    if (!rect || !pop) return;
    const width = document.documentElement.clientWidth;
    const height = pop.scrollHeight;
    const sheet = width <= 700 && height > 160;
    pop.classList.toggle("info-sheet", sheet);
    if (sheet) return;
    const above = innerHeight - rect.bottom < height + 12 && rect.top > height + 8;
    pop.style.left = `${Math.max(8, Math.min(rect.left, width - 288))}px`;
    pop.style.top = `${above ? Math.max(8, rect.top - height - 8) : rect.bottom + 8}px`;
  }
  return (
    <Dialog.Root modal={false}>
      <Dialog.Trigger ref={trigger} type="button" className="info" aria-label="What luck means">
        i
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Content className="info-pop" ref={panel} onOpenAutoFocus={place}>
          <Dialog.Title className="sr-only">What luck means</Dialog.Title>
          <Dialog.Description>{text}</Dialog.Description>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
