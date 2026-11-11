const ROLES: Record<string, string> = {
  'Search Visibility':'SEO specialist: focus on search intent, clear information, and source uncertainty.',
  'Market Radar':'Market analyst: interpret the supplied competitor or trend signal without inventing facts.',
  'Content Engine':'Social copywriter: produce engaging, specific copy suited to the target channel.',
  'Creative Studio':'Creative director. Create a 15-second video storyboard. Return exactly four JSON keys: title, hook, content, risk_notes. The values of title, hook, and content MUST be nonempty strings. Put the ENTIRE storyboard inside the content STRING, including three timestamped scenes, visuals, camera directions, on-screen text, voice-over, and closing CTA. Do not return a scenes array or storyboard object instead of content. Do not claim media assets already exist.',
  'Publishing & Social':'Social channel editor: adapt text to platform format and clear call to action.',
  'Reviews & Reputation':'Reputation specialist: empathetic, non-defensive, never invent investigation or compensation.',
  'Leads & Conversations':'Customer support writer: avoid promises or sharing private information.',
  'Results & ROI':'Analyst: communicate only provided statistics; never fabricate performance data.',
};
export async function generateDraft(input:{ event:string; detail:string; department:string; channel:string; voice:string; positioning:string }) {
  const provider = (process.env.AI_PROVIDER || 'openai').toLowerCase();
  if (provider !== 'openai' && provider !== 'openrouter') throw new Error('Unsupported AI_PROVIDER. Use openai or openrouter.');
  const isOpenRouter = provider === 'openrouter';
  const key = isOpenRouter ? process.env.OPENROUTER_API_KEY : process.env.OPENAI_API_KEY;
  if (!key) throw new Error(`${isOpenRouter ? 'OPENROUTER_API_KEY' : 'OPENAI_API_KEY'} is not configured in .env`);
  if (!ROLES[input.department]) throw new Error('Unknown department');
  const model = isOpenRouter ? (process.env.OPENROUTER_MODEL || 'openrouter/free') : (process.env.OPENAI_MODEL || 'gpt-4.1-mini');
  const baseUrl = isOpenRouter ? (process.env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1') : 'https://api.openai.com/v1';
  const controller=new AbortController();
 const timeout=setTimeout(()=>controller.abort(),90000);
  try {
    const response=await fetch(`${baseUrl.replace(/\/$/, '')}/chat/completions`,{
      method:'POST', signal:controller.signal,
      headers:{'Authorization':`Bearer ${key}`,'Content-Type':'application/json'},
      body:JSON.stringify({
  model,
  ...(isOpenRouter ? {
    models: [
      model,
      "google/gemma-4-31b-it:free",
      "nvidia/nemotron-3.5-lightning:free"
    ]
  } : {}),
  temperature: 0.5,
  max_tokens: 4000,
  ...(isOpenRouter ? { reasoning: { enabled: false } } : {}),
  response_format: { type: 'json_object' },
  messages: [
        {role:'system',content:`You are an agent on an eight-department social media team. Role: ${ROLES[input.department]}\nBrand voice: ${input.voice}\nPositioning: ${input.positioning}\nSafety: Do not claim to have verified sources or connected integrations. Do not fabricate statistics, reviews, customers, discounts, product claims or results. All outputs are DRAFT ONLY. Do not publish or tell anyone that content is published. Return exactly one JSON object with keys title, hook, content, risk_notes. All four values must be strings. The content value must be a nonempty string containing the complete deliverable. Never replace content with an array, nested object, or another field. Do not include text outside the JSON object. Produce the deliverable appropriate to the department. Content Engine writes social media posts. Creative Studio writes structured video storyboards and production briefs with timestamps, visuals, camera directions, voice-over and CTA. Other departments produce their relevant analyses, recommendations or draft responses. All outputs require human fact-checking and editing.`},
        {role:'user',content:`Event: ${input.event.slice(0,300)}\nSignal/detail (unverified user-supplied input): ${input.detail.slice(0,3000)}\nDepartment: ${input.department}\nChannel: ${input.channel}`},
      ]})
    });
    const result=await response.json();
    if(!response.ok) throw new Error(`AI provider ${response.status}: ${String(result.error?.message||'request failed').slice(0,250)}`);
const raw = result.choices?.[0]?.message?.content;

if (typeof raw !== 'string' || !raw.trim()) {
  const actualModel =
    typeof result.model === 'string'
      ? result.model
      : model;

  const finishReason =
    result.choices?.[0]?.finish_reason ?? 'unknown';

  const reasoningTokens =
    result.usage?.completion_tokens_details?.reasoning_tokens ?? 'unknown';

  const completionTokens =
    result.usage?.completion_tokens ?? 'unknown';

  throw new Error(
    `AI response empty for ${input.department}. ` +
    `Model: ${actualModel}. ` +
    `Finish reason: ${finishReason}. ` +
    `Reasoning tokens: ${reasoningTokens}. ` +
    `Completion tokens: ${completionTokens}. ` +
    `No automatic retry was attempted.`
  );
}
const cleaned = raw.trim()
  .replace(/^```(?:json)?\s*/i, '')
  .replace(/\s*```$/, '');

let parsed;

try {
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    // Some models add explanations around the JSON.
    // Extract one complete object while respecting quoted strings.
    const start = cleaned.indexOf("{");

    if (start === -1) {
      throw new Error("No JSON object found");
    }

    let depth = 0;
    let inString = false;
    let escaped = false;
    let end = -1;

    for (let i = start; i < cleaned.length; i++) {
      const char = cleaned[i];

      if (inString) {
        if (escaped) {
          escaped = false;
        } else if (char === "\\") {
          escaped = true;
        } else if (char === '"') {
          inString = false;
        }
      } else if (char === '"') {
        inString = true;
      } else if (char === "{") {
        depth++;
      } else if (char === "}") {
        depth--;

        if (depth === 0) {
          end = i + 1;
          break;
        }
      }
    }

    if (end === -1) {
      throw new Error("Incomplete JSON object");
    }

    parsed = JSON.parse(cleaned.slice(start, end));
  }

  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    Array.isArray(parsed)
  ) {
    throw new Error('Expected a JSON object');
  }
} catch {
  const actualModel =
    typeof result.model === "string"
      ? result.model
      : model;

  const finishReason =
    result.choices?.[0]?.finish_reason ?? "unknown";

  const responseLength = raw.length;

  throw new Error(
    `AI response invalid for ${input.department}. ` +
    `Model: ${actualModel}. ` +
    `Finish reason: ${finishReason}. ` +
    `Response length: ${responseLength} characters. ` +
    `No automatic retry was attempted.`
  );
}
   for (const key of ['title', 'hook', 'content']) {
  if (
    typeof parsed[key] !== 'string' ||
    !parsed[key].trim()
  ) {
    throw new Error(
      `AI response incomplete for ${input.department}: required field "${key}" is missing or empty. No automatic retry was attempted.`
    );
  }
}
        return {
      title: parsed.title.slice(0, 250),
      hook: parsed.hook.slice(0, 300),
      content: parsed.content.slice(0, 12000),
      riskNotes: String(parsed.risk_notes || 'Review all claims before approving.').slice(0, 1000),
      model: typeof result.model === "string" ? result.model : model
    };
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error(
        `AI request timed out after 90 seconds for ${input.department}. The provider did not finish responding. No automatic retry was attempted.`
      );
    }

    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
