import type { ReactNode } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

/**
 * Petite fenêtre centrée qui attend une décision (annonce d'installation,
 * bienvenue de l'app) : toucher à côté ne la ferme pas, et elle n'a pas de croix,
 * seulement ses boutons. `onEscape` garde une sortie au clavier et aux lecteurs
 * d'écran.
 */
export function DecisionDialog({
  visual,
  title,
  onEscape,
  children,
}: {
  /** Illustration au-dessus du titre. */
  visual?: ReactNode;
  title: ReactNode;
  onEscape: () => void;
  children: ReactNode;
}) {
  return (
    <Dialog open onOpenChange={(open) => !open && onEscape()}>
      <DialogContent
        closeLabel={null}
        aria-describedby={undefined}
        onInteractOutside={(event) => event.preventDefault()}
        className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-sm gap-5 overflow-y-auto text-center [overflow-wrap:anywhere]"
      >
        {visual}
        <DialogTitle className="text-balance font-serif text-xl font-medium leading-snug tracking-normal text-on-surface">
          {title}
        </DialogTitle>
        {children}
      </DialogContent>
    </Dialog>
  );
}
