import { constellations, Constellation } from '@/data/constellations';

type SidebarListProps = {
    onSelect: (c: Constellation) => void;
};

export default function SidebarList({ onSelect }: SidebarListProps) {
    const sorted = [...constellations].sort((a, b) => a.name.localeCompare(b.name));

    return (
        <div className="w-[260px] bg-white/5 rounded-[15px] border border-white/10 flex flex-col overflow-hidden backdrop-blur-md">
            <div className="p-[1.2rem] border-b border-white/10 font-semibold text-accent-gold bg-white/5">
                IAU 88 Catalog
            </div>
            <div className="flex-1 overflow-y-auto p-[0.4rem] custom-scrollbar">
                {sorted.map((c, index) => (
                    <div
                        key={`${c.id}-${index}`}
                        onClick={() => onSelect(c)}
                        className="p-[0.6rem_0.8rem] rounded-lg cursor-pointer transition-colors duration-200 text-[0.85rem] flex justify-between hover:bg-white/10"
                    >
                        <span>{c.name}</span>
                        <span className="opacity-40 text-[0.7rem]">{c.starCount} Stars</span>
                    </div>
                ))}
            </div>
        </div>
    );
}
