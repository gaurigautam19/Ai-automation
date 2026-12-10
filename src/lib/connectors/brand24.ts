
export type Brand24Summary = {
  source: "Brand24";
  projectId: number;
  startDate: string;
  endDate: string;
  summary: string;
};

export async function fetchBrand24Summary(options: {
  apiKey: string;
  projectId: string;
}): Promise<Brand24Summary> {
  const { apiKey, projectId } = options;

  if (!apiKey.trim()) {
    throw new Error("Brand24 API key is missing.");
  }

  if (!/^[1-9]\d{0,14}$/.test(projectId)) {
    throw new Error("Invalid Brand24 project ID.");
  }

  const endpoint =
    `https://api-data.brand24.com/api-data/v1/project/` +
    `${projectId}/ai-summary`;

  const response = await fetch(endpoint, {
    method: "GET",
    headers: {
      "X-Api-Key": apiKey,
      Accept: "application/json",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    throw new Error(
      `Brand24 API request failed (${response.status}).`
    );
  }

  const data: unknown = await response.json();

  if (
    !data ||
    typeof data !== "object" ||
    Array.isArray(data)
  ) {
    throw new Error("Invalid Brand24 response.");
  }

  const result = data as Record<string, unknown>;
  const message = result.message;

  if (
    result.status !== "success" ||
    !message ||
    typeof message !== "object" ||
    Array.isArray(message)
  ) {
    throw new Error("Brand24 did not return a valid summary.");
  }

  const item = message as Record<string, unknown>;

  if (
    typeof item.summary !== "string" ||
    typeof item.date_from !== "string" ||
    typeof item.date_to !== "string"
  ) {
    throw new Error("Invalid Brand24 summary fields.");
  }

  return {
    source: "Brand24",
    projectId: Number(projectId),
    startDate: item.date_from,
    endDate: item.date_to,
    summary: item.summary,
  };
}
