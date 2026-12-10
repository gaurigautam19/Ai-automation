import "server-only";

import {
    getShopifyAdminConfig,
    getShopifyAdminAccessToken,
    invalidateShopifyAdminToken
} from "./shopify-admin-auth";

// SHOPIFY_ADMIN_GRAPHQL_CLIENT_V1

type ThrottleStatus = {
    maximumAvailable: number;
    currentlyAvailable: number;
    restoreRate: number;
};

type GraphQLResponse<T> = {
    data?: T;

    errors?: {
        message: string;
        extensions?: {
            code?: string;
        };
    }[];

    extensions?: {
        cost?: {
            requestedQueryCost?: number;
            actualQueryCost?: number;
            throttleStatus?: ThrottleStatus;
        };
    };
};

let queue: Promise<void> = Promise.resolve();

let throttle: ThrottleStatus | null = null;

let throttleUpdatedAt = 0;

let cooldownUntil = 0;

const MAX_WAIT_MS = 120000;

function sleep(ms: number) {
    return new Promise<void>(
        resolve => setTimeout(resolve, ms)
    );
}

async function controlledWait(ms: number) {

    if (!Number.isFinite(ms) || ms > MAX_WAIT_MS) {
        throw new Error(
            "Shopify Admin cooldown exceeds automatic wait limit"
        );
    }

    if (ms > 0) {
        await sleep(ms);
    }
}

function retryDelay(response: Response): number {

    const value = response.headers.get("retry-after");

    if (value) {

        const seconds = Number(value);

        if (Number.isFinite(seconds)) {
            return Math.max(1000, seconds * 1000);
        }

        const timestamp = Date.parse(value);

        if (Number.isFinite(timestamp)) {
            return Math.max(
                1000,
                timestamp - Date.now()
            );
        }
    }

    return 60000;
}

async function respectBudget(
    estimatedCost: number
) {

    if (!throttle || throttle.restoreRate <= 0) {
        return;
    }

    if (estimatedCost > throttle.maximumAvailable) {
        throw new Error(
            "Estimated Shopify query cost exceeds available capacity"
        );
    }

    const elapsed =
        (Date.now() - throttleUpdatedAt) / 1000;

    const available = Math.min(
        throttle.maximumAvailable,
        throttle.currentlyAvailable +
            elapsed * throttle.restoreRate
    );

    if (available < estimatedCost) {

        const wait = Math.ceil(
            ((estimatedCost - available) /
                throttle.restoreRate) * 1000
        ) + 500;

        console.log(
            "[SHOPIFY ADMIN CLIENT] Waiting for query budget:",
            wait,
            "ms"
        );

        await controlledWait(wait);
    }
}

async function executeQuery<T>(
    query: string,
    variables: Record<string, unknown>,
    estimatedCost: number
): Promise<T> {

    const config = getShopifyAdminConfig();

    let authRetried = false;
    let throttleRetried = false;

    let requiredCost = estimatedCost;

    for (let attempt = 0; attempt < 3; attempt++) {

        await controlledWait(
            Math.max(0, cooldownUntil - Date.now())
        );

        await respectBudget(requiredCost);

        const token =
            await getShopifyAdminAccessToken();

        const response = await fetch(
            `https://${config.shop}/admin/api/${config.apiVersion}/graphql.json`,
            {
                method: "POST",
                redirect: "error",
                cache: "no-store",
                signal: AbortSignal.timeout(30000),

                headers: {
                    "Content-Type": "application/json",
                    Accept: "application/json",
                    "X-Shopify-Access-Token": token
                },

                body: JSON.stringify({
                    query,
                    variables
                })
            }
        );

        if (response.status === 401 && !authRetried) {

            authRetried = true;

            await response.body?.cancel();

            invalidateShopifyAdminToken();

            console.warn(
                "[SHOPIFY ADMIN CLIENT] Renewing access token"
            );

            continue;
        }

        if (response.status === 429) {

            const delay = retryDelay(response) + 1000;

            cooldownUntil = Date.now() + delay;

            await response.body?.cancel();

            if (throttleRetried) {
                throw new Error(
                    "Shopify Admin HTTP 429 after controlled retry"
                );
            }

            throttleRetried = true;

            console.warn(
                "[SHOPIFY ADMIN CLIENT] HTTP rate limit:",
                delay,
                "ms"
            );

            continue;
        }

        if (!response.ok) {

            await response.body?.cancel();

            throw new Error(
                `Shopify Admin HTTP ${response.status}`
            );
        }

        const result =
            await response.json() as GraphQLResponse<T>;

        const cost = result.extensions?.cost;

        if (cost?.throttleStatus) {

            const state = cost.throttleStatus;

            if (
                Number.isFinite(state.maximumAvailable) &&
                Number.isFinite(state.currentlyAvailable) &&
                Number.isFinite(state.restoreRate)
            ) {
                throttle = state;
                throttleUpdatedAt = Date.now();
            }
        }

        if (
            typeof cost?.requestedQueryCost === "number" &&
            Number.isFinite(cost.requestedQueryCost)
        ) {
            requiredCost = Math.max(
                requiredCost,
                cost.requestedQueryCost
            );
        }

        if (cost) {

            console.log(
                "[SHOPIFY ADMIN CLIENT] Query cost:",
                cost.actualQueryCost ?? "unknown"
            );

            console.log(
                "[SHOPIFY ADMIN CLIENT] Available budget:",
                throttle?.currentlyAvailable ?? "unknown"
            );
        }

        if (result.errors?.length) {

            const isThrottled =
                result.errors.some(
                    error =>
                        error.extensions?.code === "THROTTLED"
                );

            if (isThrottled) {

                const delay = throttle &&
                    throttle.restoreRate > 0
                    ? Math.max(
                        1000,
                        Math.ceil(
                            (requiredCost -
                                throttle.currentlyAvailable) /
                                throttle.restoreRate * 1000
                        ) + 1000
                    )
                    : 60000;

                cooldownUntil = Date.now() + delay;

                if (!throttleRetried) {

                    throttleRetried = true;

                    console.warn(
                        "[SHOPIFY ADMIN CLIENT] GraphQL throttled"
                    );

                    continue;
                }
            }

            const codes = result.errors
                .map(error =>
                    error.extensions?.code || "GRAPHQL_ERROR"
                )
                .join(", ");

            throw new Error(
                `Shopify Admin GraphQL request failed: ${codes}`
            );
        }

        if (result.data === undefined ||
            result.data === null) {

            throw new Error(
                "Shopify Admin returned no data"
            );
        }

        return result.data;
    }

    throw new Error(
        "Shopify Admin controlled retry exhausted"
    );
}

export async function shopifyAdminQuery<T>(
    query: string,
    variables: Record<string, unknown> = {},
    estimatedCost = 100
): Promise<T> {

    if (
        !query.trim().startsWith("query ") ||
        /\b(mutation|subscription)\b/i.test(query)
    ) {
        throw new Error(
            "Shopify Admin client accepts named read queries only"
        );
    }

    if (
        !Number.isFinite(estimatedCost) ||
        estimatedCost <= 0 ||
        estimatedCost > 1000
    ) {
        throw new Error("Invalid estimated query cost");
    }

    const task = queue.then(
        () => executeQuery<T>(
            query,
            variables,
            estimatedCost
        )
    );

    queue = task.then(
        () => undefined,
        () => undefined
    );

    return task;
}