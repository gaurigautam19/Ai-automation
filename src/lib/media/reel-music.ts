import "server-only";

import path from "node:path";
import { readdir } from "node:fs/promises";
import { randomInt } from "node:crypto";

const MUSIC_ROOT = path.resolve(
    ".local-media",
    "music"
);

const extensions = new Set([
    ".mp3",
    ".wav",
    ".m4a",
    ".aac",
    ".flac"
]);

async function scanMusic(
    directory: string
): Promise<string[]> {

    const entries = await readdir(directory, {
        withFileTypes: true
    }).catch(() => []);

    const files: string[] = [];

    for (const entry of entries) {

        const location = path.join(
            directory,
            entry.name
        );

        if (entry.isDirectory()) {
            files.push(...await scanMusic(location));
        }

        if (
            entry.isFile() &&
            extensions.has(
                path.extname(entry.name).toLowerCase()
            )
        ) {
            files.push(location);
        }
    }

    return files;
}

let previousTrack: string | undefined;

export async function selectReelMusic(
    creativeDirection: string = ""
): Promise<string | null> {

    const tracks = await scanMusic(MUSIC_ROOT);

    if (!tracks.length) {

        console.log(
            "[REEL MUSIC] No local music available"
        );

        return null;
    }

    const direction = creativeDirection.toLowerCase();

    const matching = tracks.filter(track => {

        const mood = path.basename(
            path.dirname(track)
        ).toLowerCase();

        return direction.includes(mood);
    });

    const candidates =
        matching.length ? matching : tracks;

    const alternatives = candidates.filter(
        track => track !== previousTrack
    );

    const pool =
        alternatives.length
            ? alternatives
            : candidates;

    const selected = pool[randomInt(pool.length)];

    previousTrack = selected;

    console.log(
        "[REEL MUSIC] Selected:",
        path.basename(selected)
    );

    console.log(
        "[REEL MUSIC] Mood:",
        path.basename(path.dirname(selected))
    );

    return selected;
}
