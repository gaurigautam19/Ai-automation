import "server-only";

import sharp from "sharp";
import path from "node:path";
import os from "node:os";

import { randomUUID } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdir, mkdtemp, rm } from "node:fs/promises";

import { generateReelStoryboard } from "./gemini-reel-director";
import { generateCreativeBackground } from "./creative-background-provider";
import { groundProductOnScene } from "./surface-aware-composer";

const execute = promisify(execFile);

type Style = "BOLD_DRAMATIC" | "SOFT_ELEGANT";

type Product = {
    id: number;
    title: string;
    vendor?: string;
    description?: string;
    images: string[];
    productUrl: string;
};

export async function generateDynamicReel(
    product: Product,
    cutout: Buffer,
    style: Style
) {

    if (
        process.env.NODE_ENV !== "development" ||
        process.env.PUBLISHING_ENABLED !== "false"
    ) {
        throw new Error("Publishing safety check failed.");
    }

    const id = randomUUID();

    const outputDir = path.join(
        process.cwd(),
        ".local-media",
        "videos"
    );

    await mkdir(outputDir, { recursive: true });

    const directory = await mkdtemp(
        path.join(os.tmpdir(), "dailus-dynamic-reel-")
    );

    const output = path.join(outputDir, id + ".mp4");

    try {

        console.log("[DYNAMIC REEL] Product:", product.title);

        const scenes = await generateReelStoryboard(
            product,
            cutout,
            style
        );

        console.log("[DYNAMIC REEL] AI scene count:", scenes.length);

        const clips: string[] = [];
        const durations: number[] = [];

        for (let i = 0; i < scenes.length; i++) {

            const scene = scenes[i];

            console.log(
                `[DYNAMIC REEL] Generating scene ${i + 1}/${scenes.length}`
            );

            const background = await generateCreativeBackground([
                scene.prompt,
                "Professional commercial photography.",
                "Realistic natural lighting and physical materials.",
                "Empty environment with a suitable supporting surface.",
                "No products, packaging, people or text.",
                "Vertical 9:16 composition."
            ].join(" "), 1080, 1920).catch((error: unknown) => {

                const message = error instanceof Error
                    ? error.message
                    : String(error);

                console.error("[REEL SCENE FAILED]", {
                    scene: i + 1,
                    reason: message
                });

                if (/CONTENT_FILTERED/i.test(message)) {
                    throw new Error(
                        "Scene " + (i + 1) +
                        " was rejected by NVIDIA's content filter. " +
                        "No rejected image or fallback was used."
                    );
                }

                throw error;
            });

            const photograph = await groundProductOnScene(
                cutout,
                Buffer.from(background.base64, "base64"),
                {
                    width: 1080,
                    height: 1920
                }
            );

            const imageFile = path.join(
                directory,
                `scene-${i}.png`
            );

            const clipFile = path.join(
                directory,
                `scene-${i}.mp4`
            );

            await sharp(photograph)
                
                .png()
                .toFile(imageFile);

            const fps = 30;

            const frames = Math.round(
                scene.duration * fps
            );

            const duration = frames / fps;

            const zoomDifference =
                scene.zoomEnd - scene.zoomStart;

            const zoomExpression =
                `${scene.zoomStart}+(${zoomDifference})*on/${frames - 1}`;

            const progress =
                `on/${Math.max(1, frames - 1)}`;

            const easing =
                `((${progress})*(${progress})*(3-2*(${progress})))`;

            const cameraX =
                `${scene.focusStartX}+` +
                `(${scene.focusEndX - scene.focusStartX})*${easing}`;

            const cameraY =
                `${scene.focusStartY}+` +
                `(${scene.focusEndY - scene.focusStartY})*${easing}`;

            const dynamicZoom =
                `${scene.zoomStart}+` +
                `(${scene.zoomEnd - scene.zoomStart})*${easing}`;

            const filter = [
                "scale=2160:3840",
                `zoompan=z='${dynamicZoom}':` +
                `x='(iw-iw/zoom)*(${cameraX})':` +
                `y='(ih-ih/zoom)*(${cameraY})':` +
                `d=${frames}:s=1080x1920:fps=${fps}`,
                "setsar=1",
                "format=yuv420p"
            ].join(",");

            console.log("[AI CAMERA]", {
                startX: scene.focusStartX,
                startY: scene.focusStartY,
                endX: scene.focusEndX,
                endY: scene.focusEndY,
                zoomStart: scene.zoomStart,
                zoomEnd: scene.zoomEnd
            });

            await execute("ffmpeg", [
                "-hide_banner",
                "-loglevel", "error",
                "-y",
                "-i", imageFile,
                "-vf", filter,
                "-frames:v", String(frames),
                "-c:v", "libx264",
                "-preset", "veryfast",
                "-crf", "20",
                "-threads", "2",
                "-pix_fmt", "yuv420p",
                "-an",
                clipFile
            ], {
                timeout: 600000,
                maxBuffer: 4 * 1024 * 1024,
                windowsHide: true
            });

            clips.push(clipFile);
            durations.push(duration);

            console.log(
                "[DYNAMIC REEL] Scene completed:",
                i + 1
            );
        }

        const args: string[] = [
            "-hide_banner",
            "-loglevel", "error",
            "-y"
        ];

        for (const clip of clips) {
            args.push("-i", clip);
        }

        const filters: string[] = [];

        for (let i = 0; i < clips.length; i++) {

            filters.push(
                `[${i}:v]fps=30,format=yuv420p,` +
                `settb=1/30,setsar=1,setpts=PTS-STARTPTS[v${i}]`
            );
        }

        let previous = "v0";
        let totalDuration = durations[0];

        for (let i = 1; i < clips.length; i++) {

            const transition = scenes[i].transition;

            const transitionFrames = Math.round(
                scenes[i].transitionDuration * 30
            );

            const transitionDuration =
                transitionFrames / 30;

            const offset =
                totalDuration - transitionDuration;

            const next = `merged${i}`;

            filters.push(
                `[${previous}][v${i}]` +
                `xfade=transition=${transition}:` +
                `duration=${transitionDuration.toFixed(6)}:` +
                `offset=${offset.toFixed(6)}[${next}]`
            );

            previous = next;

            totalDuration +=
                durations[i] - transitionDuration;

            console.log(
                "[DYNAMIC REEL] Transition:",
                transition,
                "Duration:",
                transitionDuration
            );
        }

        filters.push(
            `[${previous}]drawtext=text=DailusRetail.com:fontsize=32:fontcolor=white:borderw=2:bordercolor=black@0.45:x=(w-tw)/2:y=h-280,format=yuv420p[final]`
        );

        args.push(
            "-filter_complex_threads", "2",
            "-filter_complex", filters.join(";"),
            "-map", "[final]",
            "-c:v", "libx264",
            "-preset", "veryfast",
            "-crf", "20",
            "-threads", "2",
            "-pix_fmt", "yuv420p",
            "-movflags", "+faststart",
            "-an",
            output
        );

        await execute("ffmpeg", args, {
            timeout: 600000,
            maxBuffer: 4 * 1024 * 1024,
            windowsHide: true
        });

        const probe = await execute("ffprobe", [
            "-v", "error",
            "-select_streams", "v:0",
            "-show_entries",
            "stream=width,height,codec_name:format=duration",
            "-of", "json",
            output
        ]);

        const result = JSON.parse(probe.stdout);

        const video = result.streams?.[0];

        const duration = Number(result.format?.duration);

        if (
            !video ||
            video.width !== 1080 ||
            video.height !== 1920 ||
            video.codec_name !== "h264" ||
            !Number.isFinite(duration) ||
            duration <= 0
        ) {
            throw new Error("Dynamic Reel validation failed.");
        }

        console.log("[DYNAMIC REEL] Completed:", output);

        return {
            id,
            style,
            filePath: output,
            videoUrl: "/api/media/videos/" + id,
            width: video.width,
            height: video.height,
            duration,
            sceneCount: scenes.length,
            storyboard: scenes,
            creativeSource: "gemini",
            backgroundProvider: process.env.CREATIVE_IMAGE_PROVIDER === "studio" ? "studio" : process.env.CREATIVE_IMAGE_PROVIDER === "canva" ? "canva" : "nvidia"
        };

    } catch (error) {

        await rm(output, { force: true });

        throw error;

    } finally {

        await rm(directory, {
            recursive: true,
            force: true
        });
    }
}

