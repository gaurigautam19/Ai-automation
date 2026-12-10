import "server-only";

import {
    mkdir,
    readFile,
    writeFile,
    rename,
    unlink,
    readdir,
    stat
} from "node:fs/promises";

import path from "node:path";

import {
    createHash,
    randomUUID
} from "node:crypto";

import sharp from "sharp";

type CachedResponse = {
    body: Buffer;
    status: number;
    headers: [string, string][];
    expiresAt: number;
};

const cache = new Map<string, CachedResponse>();

const pending = new Map<
    string,
    Promise<CachedResponse>
>();

const cooldowns = new Map<string, number>();

const queues = new Map<string, Promise<void>>();

const nextRequest = new Map<string, number>();

const MAX_CACHE_BYTES = 100 * 1024 * 1024;

const MAX_RESPONSE_BYTES = 20 * 1024 * 1024;

let cacheBytes = 0;

const IMAGE_CACHE_DIRECTORY = path.join(
    process.cwd(),
    ".local-media",
    "shopify-originals"
);

const IMAGE_CACHE_TTL =
    7 * 24 * 60 * 60 * 1000;

const MAX_DISK_CACHE_BYTES =
    500 * 1024 * 1024;

let cleanupRunning = false;

function persistentImagePath(key: string) {

    const hash = createHash("sha256")
        .update(key)
        .digest("hex");

    return path.join(
        IMAGE_CACHE_DIRECTORY,
        hash + ".json"
    );
}

async function readPersistentImage(
    key: string
): Promise<CachedResponse | null> {

    const file = persistentImagePath(key);

    try {

        const info = await stat(file);

        if (info.size > 30 * 1024 * 1024) {
            return null;
        }

        const raw = await readFile(
            file,
            "utf8"
        );

        const item = JSON.parse(raw);

        if (
            item.url !== key ||
            item.expiresAt <= Date.now() ||
            typeof item.base64 !== "string" ||
            typeof item.sha256 !== "string"
        ) {
            return null;
        }

        const body = Buffer.from(
            item.base64,
            "base64"
        );

        if (
            body.length === 0 ||
            body.length > MAX_RESPONSE_BYTES
        ) {
            return null;
        }

        const hash = createHash("sha256")
            .update(body)
            .digest("hex");

        if (hash !== item.sha256) {
            return null;
        }

        const metadata = await sharp(body, {
            limitInputPixels: 25000000
        }).metadata();

        if (
            !metadata.width ||
            !metadata.height
        ) {
            return null;
        }

        const mimeTypes: Record<string, string> = {
            jpeg: "image/jpeg",
            png: "image/png",
            webp: "image/webp",
            avif: "image/avif"
        };

        const mimeType =
            mimeTypes[metadata.format || ""];

        if (!mimeType) {
            return null;
        }

        return {
            body,
            status: 200,
            headers: [
                ["content-type", mimeType]
            ],
            expiresAt: Math.min(
                item.expiresAt,
                Date.now() + 3600000
            )
        };

    } catch {

        return null;
    }
}

async function cleanupPersistentImages() {

    if (cleanupRunning) return;

    cleanupRunning = true;

    try {

        const names = await readdir(
            IMAGE_CACHE_DIRECTORY
        );

        const entries: {
            file: string;
            size: number;
            time: number;
        }[] = [];

        for (const name of names) {

            if (!/^[a-f0-9]{64}\.json$/.test(name)) {
                continue;
            }

            const file = path.join(
                IMAGE_CACHE_DIRECTORY,
                name
            );

            try {

                const info = await stat(file);

                entries.push({
                    file,
                    size: info.size,
                    time: info.mtimeMs
                });

            } catch {
                continue;
            }
        }

        entries.sort(
            (a, b) => a.time - b.time
        );

        let total = entries.reduce(
            (sum, item) => sum + item.size,
            0
        );

        for (const entry of entries) {

            if (
                Date.now() - entry.time >
                    IMAGE_CACHE_TTL ||
                total > MAX_DISK_CACHE_BYTES
            ) {

                try {

                    await unlink(entry.file);
                    total -= entry.size;

                } catch {
                    continue;
                }
            }
        }

    } finally {

        cleanupRunning = false;
    }
}

async function savePersistentImage(
    key: string,
    response: CachedResponse
) {

    let temporary = "";

    try {

        const metadata = await sharp(
            response.body,
            {
                limitInputPixels: 25000000
            }
        ).metadata();

        if (
            !metadata.width ||
            !metadata.height ||
            ![
                "jpeg",
                "png",
                "webp",
                "avif"
            ].includes(metadata.format || "")
        ) {
            return;
        }

        await mkdir(
            IMAGE_CACHE_DIRECTORY,
            { recursive: true }
        );

        const file = persistentImagePath(key);

        temporary =
            file + "." + randomUUID() + ".tmp";

        const sha256 = createHash("sha256")
            .update(response.body)
            .digest("hex");

        await writeFile(
            temporary,
            JSON.stringify({
                url: key,
                sha256,
                expiresAt:
                    Date.now() + IMAGE_CACHE_TTL,
                base64:
                    response.body.toString("base64")
            }),
            {
                encoding: "utf8",
                flag: "wx"
            }
        );

        await rename(
            temporary,
            file
        );

        console.log(
            "[SHOPIFY DISK CACHE] Original photograph saved"
        );

        await cleanupPersistentImages();

    } catch {

        console.warn(
            "[SHOPIFY DISK CACHE] Unable to save photograph"
        );

        if (temporary) {

            await unlink(temporary).catch(
                () => undefined
            );
        }
    }
}

function sleep(ms: number) {

    return new Promise<void>(
        resolve => setTimeout(resolve, ms)
    );
}

async function waitForHostCooldown(host: string): Promise<void> {

    while (true) {

        const cooldownUntil = cooldowns.get(host) || 0;

        const remaining = cooldownUntil - Date.now();

        if (remaining <= 0) {
            return;
        }

        console.warn(
            "[SHOPIFY RATE LIMIT] Waiting for host cooldown:",
            host,
            Math.ceil(remaining / 1000),
            "seconds"
        );

        await sleep(remaining);
    }
}


function removeCached(key: string) {

    const existing = cache.get(key);

    if (existing) {

        cacheBytes -= existing.body.length;
        cache.delete(key);
    }
}

function storeCached(
    key: string,
    value: CachedResponse
) {

    removeCached(key);

    for (const [id, item] of cache) {

        if (item.expiresAt <= Date.now()) {
            removeCached(id);
        }
    }

    while (
        cacheBytes + value.body.length > MAX_CACHE_BYTES ||
        cache.size >= 200
    ) {

        const oldest = cache.keys().next().value;

        if (oldest === undefined) break;

        removeCached(oldest);
    }

    cache.set(key, value);
    cacheBytes += value.body.length;
}

function retryDelay(response: Response) {

    const value = response.headers.get("retry-after");

    if (value) {

        const seconds = Number(value);

        if (Number.isFinite(seconds)) {
            return Math.max(1000, seconds * 1000);
        }

        const date = Date.parse(value);

        if (Number.isFinite(date)) {
            return Math.max(1000, date - Date.now());
        }
    }

    return 60000;
}

async function readLimited(response: Response) {

    if (!response.body) {
        throw new Error("Shopify returned an empty response");
    }

    const reader = response.body.getReader();

    const chunks: Uint8Array[] = [];

    let total = 0;

    try {

        while (true) {

            const { done, value } = await reader.read();

            if (done) break;

            total += value.byteLength;

            if (total > MAX_RESPONSE_BYTES) {

                await reader.cancel();

                throw new Error(
                    "Shopify response exceeds size limit"
                );
            }

            chunks.push(value);
        }

    } finally {

        reader.releaseLock();
    }

    return Buffer.concat(chunks);
}

function restoreResponse(
    item: CachedResponse
): Response {

    return new Response(
        new Uint8Array(item.body),
        {
            status: item.status,
            headers: item.headers
        }
    );
}

export async function shopifyFetch(
    input: string | URL,
    options: RequestInit = {}
): Promise<Response> {

    const url = new URL(input.toString());

    if (
        url.protocol !== "https:" ||
        ![
            "dailusretail.com",
            "cdn.shopify.com"
        ].includes(url.hostname) ||
        url.username ||
        url.password ||
        url.port
    ) {
        throw new Error("Unapproved Shopify request");
    }

    if (
        options.method &&
        options.method.toUpperCase() !== "GET"
    ) {
        throw new Error("Shopify manager supports GET only");
    }

    const key = url.href;

    const host = url.hostname;

    const isImage = host === "cdn.shopify.com";

    const ttl = isImage
        ? 60 * 60 * 1000
        : 15 * 60 * 1000;

    const interval = isImage ? 1000 : 2000;

    const cached = cache.get(key);

    if (
        cached &&
        cached.expiresAt > Date.now()
    ) {

        console.log(
            "[SHOPIFY CACHE] Hit:",
            isImage ? "image" : "product data"
        );

        return restoreResponse(cached);
    }

    if (cached) removeCached(key);

    if (isImage) {

        const persistent =
            await readPersistentImage(key);

        if (persistent) {

            storeCached(key, persistent);

            console.log(
                "[SHOPIFY DISK CACHE] Original photograph reused"
            );

            return restoreResponse(persistent);
        }
    }

    const existing = pending.get(key);

    if (existing) {

        console.log(
            "[SHOPIFY CACHE] Reusing pending request"
        );

        return restoreResponse(await existing);
    }

    const task = (async (): Promise<CachedResponse> => {

        const previous =
            queues.get(host) || Promise.resolve();

        let release!: () => void;

        const gate = new Promise<void>(
            resolve => { release = resolve; }
        );

        queues.set(
            host,
            previous.then(() => gate)
        );

        try {

           await previous;

            // SHOPIFY_COOLDOWN_COORDINATION_V2

            await waitForHostCooldown(host);

            const delay = Math.max(
                0,
                (nextRequest.get(host) || 0) -
                Date.now()
            );

            if (delay > 0) {

                await sleep(delay);
            }

            nextRequest.set(
                host,
                Date.now() + interval
            );

            console.log(
                "[SHOPIFY REQUEST]",
                isImage ? "Original image" : url.pathname
            );

            // SHOPIFY_CONTROLLED_RECOVERY_V1

            const maximumRetries = 1;
            const maximumAutomaticWait = 120000;

            let response: Response;
            let attempt = 0;

            while (true) {

                response = await fetch(url, {
                    ...options,
                    method: "GET",
                    redirect: "error",
                    cache: "no-store",
                    signal: AbortSignal.timeout(30000)
                });

                if (response.status !== 429) {
                    break;
                }

                const cooldownDelay =
                    retryDelay(response);

                const retryAt =
                    Date.now() + cooldownDelay + 2000;

                cooldowns.set(host, retryAt);

                console.warn(
                    "[SHOPIFY RATE LIMIT] Cooldown:",
                    Math.ceil(cooldownDelay / 1000),
                    "seconds"
                );

                if (response.body) {
                    await response.body.cancel();
                }

                if (
                    attempt >= maximumRetries ||
                    cooldownDelay > maximumAutomaticWait
                ) {
                    throw new Error(
                        "Shopify HTTP 429: rate limit reached"
                    );
                }

                attempt++;

                console.warn(
                    "[SHOPIFY RECOVERY V1] Respecting cooldown before controlled retry"
                );

                await sleep(
                    Math.max(0, retryAt - Date.now())
                );

                nextRequest.set(
                    host,
                    Date.now() + interval
                );

                console.log(
                    "[SHOPIFY RECOVERY V1] Retry:",
                    attempt + "/" + maximumRetries
                );
            }

            const body = await readLimited(response);

            if (
                !response.ok &&
                /local_rate_limited/i.test(
                    body.toString("utf8", 0, 1000)
                )
            ) {

                cooldowns.set(
                    host,
                    Date.now() + 60000
                );

                throw new Error(
                    "Shopify rate-limit response detected"
                );
            }

            const headers: [string, string][] = [];

            response.headers.forEach((value, name) => {

                if (
                    name !== "content-encoding" &&
                    name !== "content-length"
                ) {
                    headers.push([name, value]);
                }
            });

            const result: CachedResponse = {

                body,

                status: response.status,

                headers,

                expiresAt: Date.now() + ttl
            };

            if (response.ok) {

                storeCached(key, result);

                if (isImage) {

                    await savePersistentImage(
                        key,
                        result
                    );
                }

                console.log(
                    "[SHOPIFY CACHE] Stored:",
                    isImage ? "original image" : "product data"
                );
            }

            return result;

        } finally {

            release();
        }
    })();

    pending.set(key, task);

    try {

        return restoreResponse(await task);

    } finally {

        pending.delete(key);
    }
}