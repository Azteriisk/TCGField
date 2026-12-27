import { useEffect, useRef } from 'react';
import { LibraryWorkspace } from './LibraryWorkspace';
import type { ActiveCard, LibraryCard } from '../types';

interface LibraryDialogProps {
  open: boolean;
  onClose: () => void;
  activeGameId: string;
  canSyncPeer: boolean;
  listeningForNfcCardId: string | null;
  lastNfcNotice: string;
  onRequestListenNfc: (cardId: string | null) => void;
  onSyncPeer: (cards: LibraryCard[]) => void;
  onSummonCard: (gameId: string, card: ActiveCard) => void;
  onLibraryChanged: () => void;
  refreshKey: number;
}

export function LibraryDialog({
  open,
  onClose,
  activeGameId,
  canSyncPeer,
  listeningForNfcCardId,
  lastNfcNotice,
  onRequestListenNfc,
  onSyncPeer,
  onSummonCard,
  onLibraryChanged,
  refreshKey,
}: LibraryDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  // Progressive-enhancement light dismiss fallback for browsers lacking closedby="any"
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const handleClose = () => {
      dialog.returnValue = '';
      onRequestListenNfc(null);
      onClose();
    };
    dialog.addEventListener('close', handleClose);

    let cleanupPointer = () => {};
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const outside = (e: PointerEvent) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let pressedOutside = false;
      const onDown = (e: PointerEvent) => {
        pressedOutside = outside(e);
      };
      const onUp = (e: PointerEvent) => {
        if (pressedOutside && outside(e)) dialog.close();
      };
      dialog.addEventListener('pointerdown', onDown);
      dialog.addEventListener('pointerup', onUp);
      cleanupPointer = () => {
        dialog.removeEventListener('pointerdown', onDown);
        dialog.removeEventListener('pointerup', onUp);
      };
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      cleanupPointer();
    };
  }, [onClose, onRequestListenNfc]);

  return (
    <dialog
      ref={dialogRef}
      id="library-dialog"
      aria-labelledby="library-title"
      className="tcg-dialog tcg-dialog-wide"
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <LibraryWorkspace
        mode="dialog"
        visible={open}
        activeGameId={activeGameId}
        canSyncPeer={canSyncPeer}
        listeningForNfcCardId={listeningForNfcCardId}
        lastNfcNotice={lastNfcNotice}
        onRequestListenNfc={onRequestListenNfc}
        onSyncPeer={onSyncPeer}
        onSummonCard={onSummonCard}
        onAfterSummon={() => dialogRef.current?.close()}
        onCloseDialog={() => dialogRef.current?.close()}
        onLibraryChanged={onLibraryChanged}
        refreshKey={refreshKey}
      />
    </dialog>
  );
}
