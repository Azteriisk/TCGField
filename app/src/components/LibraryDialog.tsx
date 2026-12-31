import { useEffect, useRef } from 'react';
import { LibraryWorkspace } from './LibraryWorkspace';
import type { PlayingCardTheme } from '../games/playingCardTheme';
import type { ActiveCard, LibraryCard, VirtualDeck } from '../types';

interface LibraryDialogProps {
  open: boolean;
  onClose: () => void;
  activeGameId: string;
  activeDeckId?: string | null;
  initialSubTab?: 'collection' | 'catalog' | 'decks';
  initialCatalogGameId?: string | null;
  playingCardTheme?: PlayingCardTheme;
  onPlayingCardThemeChange?: (next: PlayingCardTheme) => void;
  canSyncPeer: boolean;
  listeningForNfcCardId: string | null;
  lastNfcNotice: string;
  onRequestListenNfc: (cardId: string | null) => void;
  onSyncPeer: (cards: LibraryCard[]) => void;
  onSummonCard: (gameId: string, card: ActiveCard) => void;
  onPlayVirtualDeck?: (deck: VirtualDeck) => void;
  onDecksChanged?: () => void;
  onLibraryChanged: () => void;
  refreshKey: number;
}

export function LibraryDialog({
  open,
  onClose,
  activeGameId,
  activeDeckId,
  initialSubTab = 'catalog',
  initialCatalogGameId = null,
  playingCardTheme,
  onPlayingCardThemeChange,
  canSyncPeer,
  listeningForNfcCardId,
  lastNfcNotice,
  onRequestListenNfc,
  onSyncPeer,
  onSummonCard,
  onPlayVirtualDeck,
  onDecksChanged,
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
        activeDeckId={activeDeckId}
        initialSubTab={initialSubTab}
        initialCatalogGameId={initialCatalogGameId}
        playingCardTheme={playingCardTheme}
        onPlayingCardThemeChange={onPlayingCardThemeChange}
        canSyncPeer={canSyncPeer}
        listeningForNfcCardId={listeningForNfcCardId}
        lastNfcNotice={lastNfcNotice}
        onRequestListenNfc={onRequestListenNfc}
        onSyncPeer={onSyncPeer}
        onSummonCard={onSummonCard}
        onPlayVirtualDeck={(deck) => {
          onPlayVirtualDeck?.(deck);
          dialogRef.current?.close();
        }}
        onDecksChanged={onDecksChanged}
        onAfterSummon={() => dialogRef.current?.close()}
        onCloseDialog={() => dialogRef.current?.close()}
        onLibraryChanged={onLibraryChanged}
        refreshKey={refreshKey}
      />
    </dialog>
  );
}
