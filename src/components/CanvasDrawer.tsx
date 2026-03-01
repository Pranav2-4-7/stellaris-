'use client';

import { useEffect, useRef, useState } from 'react';
import { constellations, Constellation, Point } from '@/data/constellations';
import { supabase } from '@/lib/supabase';

type CanvasDrawerProps = {
    onIdentify: (name: string | null) => void;
    externalSelection?: Constellation | null;
};

export default function CanvasDrawer({ onIdentify, externalSelection }: CanvasDrawerProps) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const [drawing, setDrawing] = useState(false);
    const [points, setPoints] = useState<Point[]>([]);
    const [starCountFilter, setStarCountFilter] = useState<string>('');
    const [isSaving, setIsSaving] = useState(false);

    const [result, setResult] = useState<{ match: Constellation | null; conf: number } | null>(null);

    const initCanvas = () => {
        const canvas = canvasRef.current;
        const container = containerRef.current;
        if (!canvas || !container) return;

        const rect = container.getBoundingClientRect();
        canvas.width = rect.width;
        canvas.height = rect.height;

        const ctx = canvas.getContext('2d');
        if (ctx) {
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.lineWidth = 3;
            ctx.strokeStyle = '#3498db';
            ctx.shadowBlur = 8;
            ctx.shadowColor = '#3498db';
        }
    };

    useEffect(() => {
        initCanvas();
        window.addEventListener('resize', initCanvas);
        return () => window.removeEventListener('resize', initCanvas);
    }, []);

    // Effect to handle selections from the Sidebar Catalog
    useEffect(() => {
        if (externalSelection) {
            clearCanvas();
            setResult({ match: externalSelection, conf: 100 });
            onIdentify(externalSelection.name);

            // Allow state to settle before drawing
            setTimeout(() => {
                renderStarPoints(externalSelection);
            }, 50);
        }
    }, [externalSelection]);

    const pointsRef = useRef<Point[]>([]);

    const startDrawing = (e: React.MouseEvent<HTMLCanvasElement>) => {
        setDrawing(true);
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const rect = canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        if (ctx) {
            ctx.beginPath();
            ctx.moveTo(x, y);
        }
        const pt = { x, y };
        setPoints(prev => [...prev, pt]);
        pointsRef.current.push(pt);
    };

    const draw = (e: React.MouseEvent<HTMLCanvasElement>) => {
        if (!drawing) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const rect = canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        if (ctx) {
            ctx.lineTo(x, y);
            ctx.stroke();
        }
        const pt = { x, y };
        setPoints(prev => [...prev, pt]);
        pointsRef.current.push(pt);
    };

    const stopDrawing = () => setDrawing(false);

    const normalizePattern = (pts: Point[]) => {
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        pts.forEach(p => {
            minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
            minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
        });
        const width = maxX - minX;
        const height = maxY - minY;
        const size = Math.max(width, height);
        if (size === 0) return pts.map(() => ({ x: 0, y: 0 }));

        return pts.map(p => ({
            x: (p.x - minX) / size,
            y: (p.y - minY) / size
        }));
    };

    const compareToConstellation = (user: Point[], constObj: Constellation) => {
        let constPts: Point[] = [];
        constObj.lines.forEach(line => {
            line.forEach(p => constPts.push({ x: p[0], y: p[1] }));
        });
        const normalizedConst = normalizePattern(constPts);

        const step = Math.floor(user.length / 20) || 1;
        const userSample = user.filter((_, i) => i % step === 0).slice(0, 20);

        const cStep = Math.floor(normalizedConst.length / 20) || 1;
        const constSample = normalizedConst.filter((_, i) => i % cStep === 0).slice(0, 20);

        let distUtoC = 0;
        userSample.forEach(uP => {
            let minDist = Infinity;
            normalizedConst.forEach(cP => {
                const d = Math.sqrt((uP.x - cP.x) ** 2 + (uP.y - cP.y) ** 2);
                if (d < minDist) minDist = d;
            });
            distUtoC += minDist;
        });
        distUtoC /= (userSample.length || 1);

        let distCtoU = 0;
        constSample.forEach(cP => {
            let minDist = Infinity;
            userSample.forEach(uP => {
                const d = Math.sqrt((uP.x - cP.x) ** 2 + (uP.y - cP.y) ** 2);
                if (d < minDist) minDist = d;
            });
            distCtoU += minDist;
        });
        distCtoU /= (constSample.length || 1);

        const avgDist = (distUtoC + distCtoU) / 2;
        return Math.max(0, 1 - (avgDist / 0.2));
    };

    const autoMatch = () => {
        if (pointsRef.current.length < 10) return;

        const normalizedUser = normalizePattern(pointsRef.current);
        let bestMatch: Constellation | null = null;
        let maxScore = -1;

        const targetStarCount = starCountFilter ? parseInt(starCountFilter) : null;

        for (const c of constellations) {
            if (targetStarCount !== null) {
                const diff = Math.abs(c.starCount - targetStarCount);
                if (diff > 1) continue;
            }

            const score = compareToConstellation(normalizedUser, c);
            if (score > maxScore) {
                maxScore = score;
                bestMatch = c;
            }
        }

        if (bestMatch && maxScore > 0.4) {
            const conf = Math.round(maxScore * 100);
            setResult({ match: bestMatch, conf });
            onIdentify(bestMatch.name);
            renderStarPoints(bestMatch);
        } else {
            setResult({ match: null, conf: 0 });
            onIdentify(null);
        }
    };

    const renderStarPoints = (constObj: Constellation) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // Flatten the data simply to figure out the geometric center and boundaries
        const allPoints: Point[] = [];
        constObj.lines.forEach(line => line.forEach(p => allPoints.push({ x: p[0], y: p[1] })));

        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        allPoints.forEach(p => {
            minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
            minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
        });

        const width = maxX - minX;
        const height = maxY - minY;
        const size = Math.max(width, height) || 1;
        const centerX = minX + width / 2;
        const centerY = minY + height / 2;

        const scale = Math.min(canvas.width, canvas.height) * 0.4;

        // Push the drawing toward the right side since the UI card is now on the left
        const offsetX = canvas.width * 0.65;
        const offsetY = canvas.height / 2;

        ctx.shadowBlur = 15;
        ctx.shadowColor = '#fff';
        ctx.strokeStyle = '#3498db';
        ctx.fillStyle = '#fff';
        ctx.lineWidth = 2;

        // Draw the exact connecting lines
        constObj.lines.forEach(line => {
            if (line.length === 0) return;

            ctx.beginPath();
            line.forEach((p, idx) => {
                const normX = (p[0] - centerX) / size;
                const normY = (p[1] - centerY) / size;

                const finalX = (normX * scale) + offsetX;
                const finalY = (normY * scale) + offsetY;

                if (idx === 0) {
                    ctx.moveTo(finalX, finalY);
                } else {
                    ctx.lineTo(finalX, finalY);
                }
            });
            ctx.stroke();
        });

        // Draw the star nodes as actual 4-point stars
        allPoints.forEach(p => {
            const normX = (p.x - centerX) / size;
            const normY = (p.y - centerY) / size;

            const finalX = (normX * scale) + offsetX;
            const finalY = (normY * scale) + offsetY;

            const spikes = 4;
            const outerRadius = 6;
            const innerRadius = 2;

            let rot = Math.PI / 2 * 3;
            let x = finalX;
            let y = finalY;
            const step = Math.PI / spikes;

            ctx.beginPath();
            ctx.moveTo(finalX, finalY - outerRadius);
            for (let i = 0; i < spikes; i++) {
                x = finalX + Math.cos(rot) * outerRadius;
                y = finalY + Math.sin(rot) * outerRadius;
                ctx.lineTo(x, y);
                rot += step;

                x = finalX + Math.cos(rot) * innerRadius;
                y = finalY + Math.sin(rot) * innerRadius;
                ctx.lineTo(x, y);
                rot += step;
            }
            ctx.lineTo(finalX, finalY - outerRadius);
            ctx.closePath();

            ctx.shadowBlur = 20;
            ctx.shadowColor = '#fff';
            ctx.fillStyle = '#fff';
            ctx.fill();
        });

        ctx.shadowBlur = 0;
    };

    const clearCanvas = () => {
        const canvas = canvasRef.current;
        if (canvas) {
            const ctx = canvas.getContext('2d');
            if (ctx) {
                ctx.clearRect(0, 0, canvas.width, canvas.height);
            }
        }
        setPoints([]);
        pointsRef.current = [];
        setResult(null);
        onIdentify(null);
    };

    const handleSave = async () => {
        if (!result || !result.match) {
            alert("Identify a constellation first before saving.");
            return;
        }

        setIsSaving(true);
        try {
            const { data: userData, error: userError } = await supabase.auth.getUser();
            if (userError || !userData?.user) {
                alert("You must be logged in to save drawings. Please set up authentication first.");
                setIsSaving(false);
                return;
            }

            const { error: insertError } = await supabase.from('drawings').insert({
                user_id: userData.user.id,
                constellation_id: null, // Depending on if we extract the actual UUID from catalog, we leave null or insert
                points: pointsRef.current,
                accuracy_score: result.conf,
            });

            if (insertError) {
                console.error("Error saving drawing:", insertError);
                alert("Failed to save drawing to Supabase.");
            } else {
                alert("Drawing saved successfully!");
            }
        } catch (e) {
            console.error("Unknown error:", e);
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div
            ref={containerRef}
            className={`flex-1 bg-white/5 border-2 rounded-[20px] relative backdrop-blur-[2px] cursor-crosshair transition-colors duration-500 shadow-[inset_0_0_50px_rgba(0,0,0,0.5)] ${result?.match ? 'border-accent-gold' : 'border-white/10'}`}
        >
            <canvas
                ref={canvasRef}
                className="block w-full h-full"
                onMouseDown={startDrawing}
                onMouseMove={draw}
                onMouseUp={stopDrawing}
                onMouseLeave={stopDrawing}
            />

            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex gap-6 items-center bg-black/40 px-5 py-2.5 rounded-full backdrop-blur-md border border-white/10 z-20">
                <div className="flex items-center gap-3 text-white text-[0.85rem]">
                    <span>Stars:</span>
                    <input
                        type="number"
                        min="2"
                        max="50"
                        placeholder="Any"
                        className="w-[45px] bg-white/10 border border-white/20 rounded p-1 text-center text-white outline-none focus:border-accent-gold"
                        value={starCountFilter}
                        onChange={(e) => setStarCountFilter(e.target.value)}
                    />
                </div>
                <button
                    onClick={clearCanvas}
                    className="bg-white/10 border border-white/20 text-white px-5 py-2.5 rounded-full font-semibold transition-all duration-300 backdrop-blur-md hover:bg-white/20 hover:border-accent-gold hover:-translate-y-[2px]"
                >
                    Clear
                </button>
                <button
                    onClick={autoMatch}
                    className="bg-white/10 border border-white/20 text-white px-5 py-2.5 rounded-full font-semibold transition-all duration-300 backdrop-blur-md hover:bg-white/20 hover:border-accent-gold hover:-translate-y-[2px]"
                >
                    Identify
                </button>
                <button
                    onClick={handleSave}
                    disabled={isSaving || !result?.match}
                    className="bg-white/10 border border-white/20 text-white px-5 py-2.5 rounded-full font-semibold transition-all duration-300 backdrop-blur-md hover:bg-white/20 hover:border-accent-gold hover:-translate-y-[2px] disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    {isSaving ? "Saving..." : "Save"}
                </button>
            </div>

            <div
                className={`absolute top-8 left-8 w-[380px] bg-black/95 p-8 rounded-xl border border-white/10 backdrop-blur-xl transition-all duration-500 ease-[cubic-bezier(0.4,0,0.2,1)] flex flex-col items-center text-center gap-5 shadow-[0_20px_50px_rgba(0,0,0,0.8)] text-white ${result ? 'opacity-100 translate-y-0 pointer-events-auto' : 'opacity-0 -translate-y-5 pointer-events-none'
                    }`}
            >
                <div className="flex items-baseline gap-2 mb-2">
                    <div className="text-[1.8rem] font-bold">{result?.match?.name || 'Unknown'}</div>
                    <div className="text-[1.2rem] font-medium text-white/80">{result?.conf ? `(${result.conf}%)` : ''}</div>
                </div>

                {result?.match && (
                    <>
                        <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-left w-full text-base mb-3 justify-center">
                            <div className="font-bold text-right">Stars:</div>
                            <div>{result.match.starCount}</div>

                            <div className="font-bold text-right">Best time:</div>
                            <div>{result.match.bestTime}</div>

                            <div className="font-bold text-right">Direction:</div>
                            <div>{result.match.direction}</div>

                            <div className="font-bold text-right">Latitude:</div>
                            <div>{result.match.latitude}</div>
                        </div>

                        <div className="text-center w-full text-base leading-snug">
                            <span className="font-bold">Mythology:</span> <span>{result.match.mythology}</span>
                        </div>

                        <div className="text-center w-full text-base leading-snug">
                            <span className="font-bold">Navigation:</span> <span>{result.match.navigation}</span>
                        </div>
                    </>
                )}

                <button
                    onClick={clearCanvas}
                    className="mt-4 bg-[#f0f0f0] text-[#111] px-6 py-2 border-none rounded text-base font-medium cursor-pointer transition-colors hover:bg-white"
                >
                    Back
                </button>
            </div>
        </div>
    );
}
