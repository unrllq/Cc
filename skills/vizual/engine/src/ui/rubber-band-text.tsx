import { vRaf, vCaf, vNow, vSetTimeout, vClearTimeout, vSetInterval, vClearInterval } from "@/clock";
// Kinetic Stretch Text (React Component) — Goodmotion
// Website: https://goodmotion.vercel.app/
// Dependencies: npm i gsap @gsap/react

import React, { useEffect, useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

export interface KineticStretchTextProps {
    text?: string;
    children?: React.ReactNode;
    fontFamily?: string;
    fontWeight?: string | number;
    fontStyle?: string;
    letterSpacing?: number;
    textColor?: string;
    backgroundColor?: string;
    /** Stretch Ratio: controls compression vs. expansion intensity (default: 1) */
    extremeCompression?: number;
    /** Wave Cycles: number of stretch/pinch wave peaks across the text (default: 1.35) */
    waveCycles?: number;
    /** Toggle continuous wave flow animation */
    autoPlay?: boolean;
    /** Wave animation speed (0.2 = slow drift, 1 = normal, 2.5 = fast) */
    flowSpeed?: number;
    /** Expands letters near cursor on hover (0 = off, 0.85 = strong, 1.5 = extreme) */
    mouseInfluence?: number;
    className?: string;
    style?: React.CSSProperties;
}

interface TightGlyph {
    char: string;
    canvas: HTMLCanvasElement;
    width: number;
}

export function KineticStretchText({
    text = "OMSE",
    children,
    fontFamily = "Inter, Helvetica Neue, Arial, sans-serif",
    fontWeight = 400,
    fontStyle = "normal",
    letterSpacing = 0,
    textColor = "#111111",
    backgroundColor = "transparent",
    extremeCompression = 1,
    waveCycles = 1.35,
    autoPlay = true,
    flowSpeed = 1,
    mouseInfluence = 0.85,
    className = "",
    style,
}: KineticStretchTextProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const offscreenRef = useRef<HTMLCanvasElement | null>(null);
    const cumulativeTableRef = useRef<Float32Array>(new Float32Array(513));
    const inkMaskRef = useRef<Uint8Array>(new Uint8Array(512));
    const textAspectRef = useRef<number>(4.1);

    const displayText =
        (typeof children === "string" && children.trim().length > 0
            ? children
            : text) || "OMSE";

    // 1. Tight Glyph Packing: render & trim each character individually, then pack tightly onto Offscreen Canvas
    useEffect(() => {
        if (typeof document === "undefined") return;
        let isMounted = true;

        const buildTightPackedTexture = () => {
            if (!isMounted) return;
            if (!offscreenRef.current) {
                offscreenRef.current = document.createElement("canvas");
            }
            const off = offscreenRef.current;
            const ctx = off.getContext("2d");
            if (!ctx) return;

            const chars = Array.from(displayText);
            const refFontSize = 640;
            const pad = 160;

            const measureCanvas = document.createElement("canvas");
            const mCtx = measureCanvas.getContext("2d");
            if (!mCtx) return;

            const fontSpec = `${fontStyle} ${fontWeight} ${refFontSize}px ${fontFamily}`;
            mCtx.font = fontSpec;

            const glyphs: TightGlyph[] = [];
            let globalMinY = Infinity;
            let globalMaxY = -Infinity;

            const rawGlyphData: {
                char: string;
                temp: HTMLCanvasElement;
                minX: number;
                maxX: number;
                minY: number;
                maxY: number;
                isSpace: boolean;
            }[] = [];

            for (let idx = 0; idx < chars.length; idx++) {
                const ch = chars[idx];
                const isSpace = ch === " ";
                mCtx.font = fontSpec;
                const m = mCtx.measureText(ch);
                const w = Math.max(Math.ceil(m.width + pad * 2), 160);
                const h = Math.ceil(refFontSize * 1.45);

                const gCanvas = document.createElement("canvas");
                gCanvas.width = w;
                gCanvas.height = h;
                const gCtx = gCanvas.getContext("2d");
                if (!gCtx) continue;

                if (!isSpace) {
                    gCtx.font = fontSpec;
                    gCtx.fillStyle = textColor;
                    gCtx.textBaseline = "alphabetic";
                    gCtx.fillText(ch, pad, refFontSize * 1.1);

                    const imgData = gCtx.getImageData(0, 0, w, h).data;
                    let minX = w;
                    let maxX = 0;
                    let minY = h;
                    let maxY = 0;
                    let hasInk = false;

                    for (let y = 0; y < h; y++) {
                        const rowOffset = y * w * 4;
                        for (let x = 0; x < w; x++) {
                            if (imgData[rowOffset + x * 4 + 3] > 8) {
                                hasInk = true;
                                if (x < minX) minX = x;
                                if (x > maxX) maxX = x;
                                if (y < minY) minY = y;
                                if (y > maxY) maxY = y;
                            }
                        }
                    }

                    if (hasInk) {
                        if (minY < globalMinY) globalMinY = minY;
                        if (maxY > globalMaxY) globalMaxY = maxY;
                        rawGlyphData.push({
                            char: ch,
                            temp: gCanvas,
                            minX,
                            maxX,
                            minY,
                            maxY,
                            isSpace: false,
                        });
                    }
                } else {
                    rawGlyphData.push({
                        char: ch,
                        temp: gCanvas,
                        minX: 0,
                        maxX: Math.round(refFontSize * 0.24),
                        minY: 0,
                        maxY: h,
                        isSpace: true,
                    });
                }
            }

            if (globalMinY === Infinity || globalMaxY === -Infinity) {
                globalMinY = 80;
                globalMaxY = 550;
            }

            const tightH = Math.max(globalMaxY - globalMinY + 1, 10);
            const baseGap = Math.max(
                0,
                Math.round(tightH * 0.032 + letterSpacing * 2.2)
            );

            let totalPackedW = 0;
            const inkSpans: { start: number; end: number }[] = [];

            for (let i = 0; i < rawGlyphData.length; i++) {
                const item = rawGlyphData[i];
                const gw = Math.max(item.maxX - item.minX + 1, 8);
                const cropped = document.createElement("canvas");
                cropped.width = gw;
                cropped.height = tightH;
                const cCtx = cropped.getContext("2d");
                if (cCtx && !item.isSpace) {
                    cCtx.drawImage(
                        item.temp,
                        item.minX,
                        globalMinY,
                        gw,
                        tightH,
                        0,
                        0,
                        gw,
                        tightH
                    );
                }

                // Release temporary canvas memory
                item.temp.width = 0;
                item.temp.height = 0;

                const startX = totalPackedW;
                const endX = startX + gw;
                if (!item.isSpace) {
                    inkSpans.push({ start: startX, end: endX });
                }

                glyphs.push({
                    char: item.char,
                    canvas: cropped,
                    width: gw,
                });

                totalPackedW +=
                    gw + (i < rawGlyphData.length - 1 ? baseGap : 0);
            }

            const finalW = Math.max(totalPackedW, 10);
            off.width = finalW;
            off.height = tightH;
            ctx.clearRect(0, 0, finalW, tightH);

            let cursorX = 0;
            for (let i = 0; i < glyphs.length; i++) {
                ctx.drawImage(glyphs[i].canvas, cursorX, 0);
                cursorX +=
                    glyphs[i].width + (i < glyphs.length - 1 ? baseGap : 0);
                // Free cropped canvas memory after drawing onto offscreen
                glyphs[i].canvas.width = 0;
                glyphs[i].canvas.height = 0;
            }

            const SAMPLES = 512;
            const mask = inkMaskRef.current;
            for (let s = 0; s < SAMPLES; s++) {
                const uMid = ((s + 0.5) / SAMPLES) * finalW;
                let insideInk = 0;
                for (let k = 0; k < inkSpans.length; k++) {
                    if (
                        uMid >= inkSpans[k].start &&
                        uMid <= inkSpans[k].end
                    ) {
                        insideInk = 1;
                        break;
                    }
                }
                mask[s] = insideInk;
            }

            textAspectRef.current = finalW / tightH;
        };

        buildTightPackedTexture();
        if (document.fonts?.ready) {
            document.fonts.ready.then(() => {
                if (isMounted) buildTightPackedTexture();
            });
        }

        return () => {
            isMounted = false;
        };
    }, [
        displayText,
        fontFamily,
        fontWeight,
        fontStyle,
        letterSpacing,
        textColor,
    ]);

    // 2. High-Performance Slit-Scan Loop with Scope and Battery Hibernation
    useGSAP(
        () => {
            const container = containerRef.current;
            const canvas = canvasRef.current;
            if (!container || !canvas) return;
            const ctx = canvas.getContext("2d");
            if (!ctx) return;

            const state = {
                clock: 0,
                phase1: 0.4,
                phase2: 1.8,
                mouseNormX: 0.5,
                mouseStrength: 0,
            };

            const quickMouseX = gsap.quickTo(state, "mouseNormX", {
                duration: 0.5,
                ease: "power3.out",
            });
            const quickMouseStrength = gsap.quickTo(state, "mouseStrength", {
                duration: 0.65,
                ease: "power3.out",
            });

            const handlePointerMove = (e: PointerEvent) => {
                const rect = container.getBoundingClientRect();
                if (rect.width <= 0) return;
                const norm = Math.min(
                    Math.max((e.clientX - rect.left) / rect.width, 0),
                    1
                );
                quickMouseX(norm);
                quickMouseStrength(mouseInfluence);
            };

            const handlePointerLeave = () => {
                quickMouseStrength(0);
            };

            container.addEventListener("pointermove", handlePointerMove, {
                passive: true,
            });
            container.addEventListener("pointerleave", handlePointerLeave);

            const SAMPLES = 512;
            const lut = cumulativeTableRef.current;
            const mask = inkMaskRef.current;

            const renderFrame = (_time: number, deltaTime: number) => {
                const off = offscreenRef.current;
                if (!off || off.width === 0 || off.height === 0) return;

                const dt = Math.min(deltaTime / 1000, 0.05);

                if (autoPlay) {
                    state.clock += dt * flowSpeed;
                    const velocityMod =
                        0.55 +
                        0.42 * Math.sin(state.clock * 0.72) +
                        0.18 * Math.cos(state.clock * 0.31);
                    const effectiveDt =
                        dt * flowSpeed * Math.max(velocityMod, 0.14);

                    state.phase1 += effectiveDt * 1.15;
                    state.phase2 -= effectiveDt * 0.68;
                }

                const sharpness = 1.6 + extremeCompression * 2.9;
                const minFloor = Math.max(
                    0.032,
                    0.26 * (1 - extremeCompression)
                );

                const k1 = waveCycles * Math.PI * 2;
                const k2 = waveCycles * 0.62 * Math.PI * 2;

                let cumulative = 0;
                lut[0] = 0;

                for (let s = 1; s <= SAMPLES; s++) {
                    const u = (s - 0.5) / SAMPLES;
                    const isGlyphInk = mask[s - 1] === 1;

                    const w1 = 0.5 + 0.5 * Math.sin(k1 * u + state.phase1);
                    const w2 = 0.5 + 0.5 * Math.cos(k2 * u + state.phase2);
                    const combinedWave = Math.pow(
                        0.62 * w1 + 0.38 * w2,
                        sharpness
                    );

                    let density: number;
                    if (isGlyphInk) {
                        density = minFloor + combinedWave * 3.3;

                        if (state.mouseStrength > 0.001) {
                            const dist = u - state.mouseNormX;
                            const gaussian = Math.exp(
                                -(dist * dist) / (2 * 0.13 * 0.13)
                            );
                            density += state.mouseStrength * 3.8 * gaussian;
                        }
                    } else {
                        density = 0.22 + combinedWave * 0.24;
                    }

                    cumulative += density;
                    lut[s] = cumulative;
                }

                const invTotal = 1 / Math.max(cumulative, 0.0001);
                for (let s = 1; s <= SAMPLES; s++) {
                    lut[s] *= invTotal;
                }

                const sampleWarped = (u: number) => {
                    const scaled = Math.min(Math.max(u, 0), 1) * SAMPLES;
                    const idx = Math.floor(scaled);
                    if (idx >= SAMPLES) return 1;
                    const frac = scaled - idx;
                    return lut[idx] + (lut[idx + 1] - lut[idx]) * frac;
                };

                const viewW = Math.max(container.clientWidth || 900, 20);
                const aspect = Math.max(textAspectRef.current, 0.5);
                const drivenTextH = Math.max(viewW / aspect, 20);

                const dpr = Math.min(
                    Math.max(window.devicePixelRatio || 1, 1.25),
                    1.5
                );
                const targetCanvasW = Math.round(viewW * dpr);
                const targetCanvasH = Math.round(drivenTextH * dpr);

                if (
                    canvas.width !== targetCanvasW ||
                    canvas.height !== targetCanvasH
                ) {
                    canvas.width = targetCanvasW;
                    canvas.height = targetCanvasH;
                }

                ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
                ctx.clearRect(0, 0, viewW, drivenTextH);

                ctx.imageSmoothingEnabled = true;
                ctx.imageSmoothingQuality = "high";

                // Responsive Slice count: lighter on mobile to preserve 60fps without GPU bottleneck
                const isMobile = viewW < 600;
                const maxSlices = isMobile ? 180 : 480;
                const minSlices = isMobile ? 100 : 220;
                const numSlices = Math.min(
                    Math.max(
                        Math.round(viewW / (isMobile ? 3.2 : 2.0)),
                        minSlices
                    ),
                    maxSlices
                );

                const srcW = off.width;
                const srcH = off.height;
                const srcSliceW = srcW / numSlices;

                const overflowScale =
                    1.0 +
                    0.045 *
                        (0.5 +
                            0.5 *
                                Math.sin(
                                    state.phase1 * 0.8 + state.phase2 * 0.5
                                ));
                const totalRenderW = viewW * overflowScale;

                for (let i = 0; i < numSlices; i++) {
                    const u0 = i / numSlices;
                    const u1 = (i + 1) / numSlices;

                    const m0 = sampleWarped(u0);
                    const m1 = sampleWarped(u1);

                    const dstX = m0 * totalRenderW;
                    const dstW = Math.max(
                        (m1 - m0) * totalRenderW + 0.4,
                        0.15
                    );

                    if (dstX > viewW) break;
                    if (dstX + dstW < 0) continue;

                    ctx.drawImage(
                        off,
                        i * srcSliceW,
                        0,
                        srcSliceW,
                        srcH,
                        dstX,
                        0,
                        dstW,
                        drivenTextH
                    );
                }
            };

            // Battery Hibernation: only run ticker when element is in viewport and tab is active
            let isIntersecting = true;
            let isTabActive =
                typeof document !== "undefined" ? !document.hidden : true;
            let isTickerActive = false;

            const updateTickerState = () => {
                const shouldRun = isIntersecting && isTabActive;
                if (shouldRun && !isTickerActive) {
                    gsap.ticker.add(renderFrame);
                    isTickerActive = true;
                } else if (!shouldRun && isTickerActive) {
                    gsap.ticker.remove(renderFrame);
                    isTickerActive = false;
                }
            };

            // Start ticker initially
            updateTickerState();

            let observer: IntersectionObserver | null = null;
            if (typeof IntersectionObserver !== "undefined") {
                observer = new IntersectionObserver(
                    ([entry]) => {
                        isIntersecting = entry.isIntersecting;
                        updateTickerState();
                    },
                    { threshold: 0.02 }
                );
                observer.observe(container);
            }

            const handleVisibilityChange = () => {
                isTabActive = !document.hidden;
                updateTickerState();
            };
            document.addEventListener(
                "visibilitychange",
                handleVisibilityChange
            );

            return () => {
                if (isTickerActive) {
                    gsap.ticker.remove(renderFrame);
                }
                if (observer) {
                    observer.disconnect();
                }
                document.removeEventListener(
                    "visibilitychange",
                    handleVisibilityChange
                );
                container.removeEventListener("pointermove", handlePointerMove);
                container.removeEventListener(
                    "pointerleave",
                    handlePointerLeave
                );
            };
        },
        {
            scope: containerRef,
            dependencies: [
                extremeCompression,
                waveCycles,
                autoPlay,
                flowSpeed,
                mouseInfluence,
            ],
        }
    );

    return (
        <div
            ref={containerRef}
            className={className}
            style={{
                position: "relative",
                width: "100%",
                backgroundColor,
                display: "block",
                overflow: "visible",
                userSelect: "none",
                touchAction: "pan-y",
                cursor: "ew-resize",
                ...style,
            }}
        >
            {/* Accessible text for SEO bots and screen readers */}
            <span
                style={{
                    position: "absolute",
                    width: 1,
                    height: 1,
                    padding: 0,
                    margin: -1,
                    overflow: "hidden",
                    clip: "rect(0, 0, 0, 0)",
                    whiteSpace: "nowrap",
                    border: 0,
                }}
            >
                {displayText}
            </span>

            <canvas
                ref={canvasRef}
                role="img"
                aria-label={displayText}
                style={{
                    display: "block",
                    width: "100%",
                    height: "auto",
                }}
            />
        </div>
    );
}

export const RubberBandText = KineticStretchText;
export default KineticStretchText;