import "server-only";

// GEMINI_MODEL_RECOVERY_V8A

function waitForGeminiRecovery(
    delay: number,
    signal: AbortSignal
): Promise<void> {
    signal.throwIfAborted();

    return new Promise<void>((resolve, reject) => {
        let timer: ReturnType<typeof setTimeout> | undefined;

        const onAbort = () => {
            if (timer !== undefined) {
                clearTimeout(timer);
            }

            signal.removeEventListener("abort", onAbort);
            reject(signal.reason);
        };

        signal.addEventListener("abort", onAbort, {
            once: true
        });

        timer = setTimeout(() => {
            signal.removeEventListener("abort", onAbort);
            resolve();
        }, delay);
    });
}

// GEMINI_RECOVERY_TIMEOUT_V8C4B

export async function geminiMediaFetch(
    url: string,
    options: RequestInit
): Promise<Response> {

    const maxAttempts = 3;

    const recoveryDeadline = AbortSignal.timeout(420000);

    const overallSignal = options.signal
        ? AbortSignal.any([
            options.signal,
            recoveryDeadline
        ])
        : recoveryDeadline;

    const fallbackEnabled =
        process.env.GEMINI_MEDIA_FALLBACK_ENABLED === "true";

    const fallbackModel =
        (process.env.GEMINI_MEDIA_FALLBACK_MODEL || "")
            .trim()
            .replace(/^models\//, "");

    const endpoint = new URL(url);

    const modelMatch = endpoint.pathname.match(
        /\/models\/([^/]+):generateContent$/
    );

    const primaryModel =
        modelMatch?.[1] || "unknown";

    const canFallback =
        fallbackEnabled &&
        endpoint.hostname === "generativelanguage.googleapis.com" &&
        Boolean(modelMatch) &&
        /^[a-zA-Z0-9._-]+$/.test(fallbackModel) &&
        fallbackModel !== primaryModel;

    let activeUrl = url;
    let activeModel = primaryModel;
    let fallbackUsed = false;

    const retryableStatuses = [
        429, 500, 502, 503, 504
    ];

    for (
        let attempt = 1;
        attempt <= maxAttempts;
        attempt++
    ) {

        console.log(
            `[GEMINI MEDIA V8A] Model: ${activeModel}; Attempt ${attempt}/${maxAttempts}`
        );

        let response: Response;

        overallSignal.throwIfAborted();

        const signal = AbortSignal.any([
            overallSignal,
            AbortSignal.timeout(90000)
        ]);

        try {

            response = await fetch(activeUrl, {
                ...options,
                signal
            });

        } catch (error) {

            if (
                overallSignal.aborted ||
                attempt === maxAttempts
            ) {
                throw error;
            }

            console.warn(
                "[GEMINI MEDIA V8A] Network error"
            );

            await waitForGeminiRecovery(attempt * 15000, overallSignal);

            continue;
        }

        console.log(
            `[GEMINI MEDIA V8A] ${activeModel} HTTP: ${response.status}`
        );

        if (response.ok) {
            return response;
        }

        const details = await response.clone().text();

        if (
            response.status === 429 &&
            /limit:\s*0\b|per day|daily/i.test(details)
        ) {

            console.warn(
                "[GEMINI MEDIA V8A] Quota restriction. Recovery stopped."
            );

            return response;
        }

        if (
            !retryableStatuses.includes(response.status) ||
            attempt === maxAttempts
        ) {

            console.error(
                `[GEMINI MEDIA V8A] Request unsuccessful: ${activeModel}, HTTP ${response.status}`
            );

            return response;
        }

        const retryHeader =
            response.headers.get("retry-after");

        let delay = attempt * 15000;

        if (retryHeader) {

            const seconds = Number(retryHeader);

            if (Number.isFinite(seconds)) {

                delay = Math.max(0,seconds*1000);

            } else {

                const date = Date.parse(retryHeader);

                if (Number.isFinite(date)) {
                    delay = Math.max(0,date-Date.now());
                }
            }
        }

        if (delay > 60000) {
            return response;
        }

        if (
            canFallback &&
            !fallbackUsed &&
            attempt >= 2 &&
            [500,502,503,504].includes(response.status)
        ) {

            const fallbackUrl = new URL(url);

            fallbackUrl.pathname =
                fallbackUrl.pathname.replace(
                    /\/models\/[^/]+:generateContent$/,
                    `/models/${fallbackModel}:generateContent`
                );

            activeUrl = fallbackUrl.toString();
            activeModel = fallbackModel;
            fallbackUsed = true;

            console.warn(
                `[GEMINI MEDIA V8A] Switching to approved fallback: ${activeModel}`
            );
        }

        console.warn(
            `[GEMINI MEDIA V8A] Recovery delay: ${delay/1000}s`
        );

        await waitForGeminiRecovery(delay, overallSignal);
    }

    throw new Error(
        "Gemini media request failed after bounded recovery."
    );
}