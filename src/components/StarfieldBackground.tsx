'use client';

import { useEffect, useState } from 'react';

type Star = {
    id: number;
    size: number;
    left: string;
    top: string;
    duration: string;
};

type StarLayer = {
    id: number;
    depth: number;
    stars: Star[];
};

export default function StarfieldBackground({ movingTo }: { movingTo: string | null }) {
    const [layers, setLayers] = useState<StarLayer[]>([]);

    useEffect(() => {
        const newLayers: StarLayer[] = [];
        let starIdCounter = 0;

        for (let l = 1; l <= 3; l++) {
            const count = l === 1 ? 80 : l === 2 ? 40 : 20;
            const stars: Star[] = [];

            for (let i = 0; i < count; i++) {
                stars.push({
                    id: starIdCounter++,
                    size: Math.random() * (4 - l) + 1,
                    left: Math.random() * 100 + '%',
                    top: Math.random() * 100 + '%',
                    duration: (Math.random() * 3 + 2) + 's',
                });
            }

            newLayers.push({ id: l, depth: l, stars });
        }
        setLayers(newLayers);
    }, []);

    let hash = 0;
    if (movingTo) {
        for (let i = 0; i < movingTo.length; i++) {
            hash = movingTo.charCodeAt(i) + ((hash << 5) - hash);
        }
    }

    return (
        <div className={`fixed inset-0 w-full h-full z-[-1] bg-black overflow-hidden pointer-events-none perspective-[1000px] ${movingTo ? 'space-moving' : ''}`}>
            {layers.map((layer) => {
                const moveX = movingTo ? (hash % 100) * layer.depth * 0.5 : 0;
                const moveY = movingTo ? ((hash >> 4) % 100) * layer.depth * 0.5 : 0;
                const transformStyle = movingTo
                    ? `translate(${moveX}px, ${moveY}px) scale(${1 + layer.depth * 0.1})`
                    : 'translate(0, 0) scale(1)';

                return (
                    <div
                        key={layer.id}
                        className={`absolute top-[-50%] left-[-50%] w-[200%] h-[200%] transition-transform ${movingTo ? 'duration-1500 ease-[cubic-bezier(0.4,0,0.2,1)]' : 'duration-[2000ms] ease-[cubic-bezier(0.2,0,0.2,1)]'}`}
                        style={{ transform: transformStyle }}
                    >
                        {layer.stars.map((star) => (
                            <div
                                key={star.id}
                                className="absolute bg-white rounded-full opacity-50"
                                style={{
                                    width: `${star.size}px`,
                                    height: `${star.size}px`,
                                    left: star.left,
                                    top: star.top,
                                    animation: `twinkle ${star.duration} infinite alternate ease-in-out`,
                                }}
                            />
                        ))}
                    </div>
                );
            })}
        </div>
    );
}
