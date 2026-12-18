'use client';

import React, { useRef, useState } from 'react';

type SheetSnap = 'peek' | 'half' | 'full';

interface EditorialPanelProps {
  header: React.ReactNode;
  liveStrip?: React.ReactNode;
  children: React.ReactNode;
}

export function EditorialPanel({
  header,
  liveStrip,
  children,
}: EditorialPanelProps) {
  const [snap, setSnap] = useState<SheetSnap>('half');
  const dragStartY = useRef<number | null>(null);

  function cycleSnap() {
    setSnap((prev) => (prev === 'peek' ? 'half' : prev === 'half' ? 'full' : 'peek'));
  }

  function handleTouchStart(e: React.TouchEvent) {
    dragStartY.current = e.touches[0].clientY;
  }

  function handleTouchEnd(e: React.TouchEvent) {
    if (dragStartY.current === null) return;
    const deltaY = e.changedTouches[0].clientY - dragStartY.current;
    dragStartY.current = null;
    if (deltaY < -35) {
      setSnap((prev) => (prev === 'peek' ? 'half' : 'full'));
    } else if (deltaY > 35) {
      setSnap((prev) => (prev === 'full' ? 'half' : 'peek'));
    }
  }

  const mobileHeightClass =
    snap === 'peek' ? 'h-[124px]' : snap === 'half' ? 'h-[54vh]' : 'h-[86vh]';

  return (
    <aside
      className={`fixed inset-x-0 bottom-0 z-30 flex flex-col rounded-t-xl border-t shadow-lg transition-[height] duration-300 ease-out md:static md:h-full md:w-[440px] md:shrink-0 md:rounded-none md:border-t-0 md:border-l md:shadow-none lg:w-[476px] ${mobileHeightClass}`}
      style={{
        backgroundColor: 'var(--surface)',
        borderColor: 'var(--line)',
      }}
    >
      {/* Mobile 3-Snap Drag Handle */}
      <button
        type="button"
        className="flex min-h-8 w-full shrink-0 items-center justify-center md:hidden"
        onClick={cycleSnap}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        aria-label="Resize panel height"
      >
        <span
          className="h-1 w-10 rounded-full"
          style={{ backgroundColor: 'var(--line-strong)' }}
        />
      </button>

      {/* Region Header */}
      {header}

      {/* Always-Accessible 1-Tap Live Broadcast Strip */}
      {liveStrip}

      {/* Scrollable Unified Briefing */}
      <div className="nf-scroll flex-1 overflow-y-auto">{children}</div>
    </aside>
  );
}
