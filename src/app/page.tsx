'use client';

import { useState } from 'react';
import StarfieldBackground from '@/components/StarfieldBackground';
import SidebarList from '@/components/SidebarList';
import CanvasDrawer from '@/components/CanvasDrawer';
import { Constellation } from '@/data/constellations';

export default function Home() {
  const [movingTo, setMovingTo] = useState<string | null>(null);
  const [selectedConstellation, setSelectedConstellation] = useState<Constellation | null>(null);

  const handleIdentify = (name: string | null) => {
    setMovingTo(name);
  };

  const handleSelectFromSidebar = (c: Constellation) => {
    setSelectedConstellation(c);
    setMovingTo(c.name);
  };

  return (
    <main className="flex flex-col h-screen overflow-hidden">
      <StarfieldBackground movingTo={movingTo} />

      <header className="p-6 text-center bg-gradient-to-b from-[rgba(5,5,16,1)] to-[rgba(5,5,16,0)] z-10">
        <h1 className="text-[2rem] tracking-[0.4rem] uppercase text-accent-gold [text-shadow:0_0_15px_rgba(244,208,63,0.3)]">
          Stellaris
        </h1>
      </header>

      <div className="flex-1 flex relative p-4 gap-4 overflow-hidden">
        <CanvasDrawer onIdentify={handleIdentify} externalSelection={selectedConstellation} />
        <SidebarList onSelect={handleSelectFromSidebar} />
      </div>
    </main>
  );
}
