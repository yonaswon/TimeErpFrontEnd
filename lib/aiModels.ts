export const DEFAULT_AI_MODEL = 'deepseek/deepseek-v4.1-flash-1017';

export interface AiModel {
    id: string;
    name: string;
    provider: string;
    context_length: number | null;
    prompt_price: number | null;
    completion_price: number | null;
}

/** Used if the backend cannot reach OpenRouter. Keep in sync with the backend
 *  curated catalog: DeepSeek first, OpenAI second, then the other providers. */
export const FALLBACK_AI_MODELS: AiModel[] = [
    // DeepSeek (default)
    {
        id: DEFAULT_AI_MODEL,
        name: 'DeepSeek: DeepSeek V4.1 Flash 1017',
        provider: 'deepseek',
        context_length: 1048576,
        prompt_price: 0.02,
        completion_price: 0.2,
    },
    {
        id: 'deepseek/deepseek-v4-flash-0731',
        name: 'DeepSeek: DeepSeek V4 Flash 0731',
        provider: 'deepseek',
        context_length: 1048576,
        prompt_price: 0.06,
        completion_price: 0.18,
    },
    // OpenAI (lite first, premium last)
    {
        id: 'openai/gpt-5.4-nano',
        name: 'OpenAI: GPT-5.4 Nano',
        provider: 'openai',
        context_length: 400000,
        prompt_price: 0.2,
        completion_price: 1.25,
    },
    {
        id: 'openai/gpt-4.1-nano',
        name: 'OpenAI: GPT-4.1 Nano',
        provider: 'openai',
        context_length: 1047576,
        prompt_price: 0.1,
        completion_price: 0.4,
    },
    {
        id: 'openai/gpt-oss-20b',
        name: 'OpenAI: gpt-oss-20b',
        provider: 'openai',
        context_length: 131072,
        prompt_price: 0.03,
        completion_price: 0.13,
    },
    {
        id: 'openai/gpt-oss-120b',
        name: 'OpenAI: gpt-oss-120b',
        provider: 'openai',
        context_length: 131072,
        prompt_price: 0.09,
        completion_price: 0.36,
    },
    {
        id: 'openai/gpt-5.4-mini',
        name: 'OpenAI: GPT-5.4 Mini',
        provider: 'openai',
        context_length: 400000,
        prompt_price: 0.75,
        completion_price: 4.5,
    },
    {
        id: 'openai/gpt-4o-mini',
        name: 'OpenAI: GPT-4o-mini',
        provider: 'openai',
        context_length: 128000,
        prompt_price: 0.15,
        completion_price: 0.6,
    },
    {
        id: 'openai/gpt-4.1-mini',
        name: 'OpenAI: GPT-4.1 Mini',
        provider: 'openai',
        context_length: 1047576,
        prompt_price: 0.4,
        completion_price: 1.6,
    },
    {
        id: 'openai/gpt-5.4',
        name: 'OpenAI: GPT-5.4',
        provider: 'openai',
        context_length: 1050000,
        prompt_price: 2.5,
        completion_price: 15,
    },
    // Google
    {
        id: 'google/gemini-2.5-flash-lite',
        name: 'Google: Gemini 2.5 Flash Lite',
        provider: 'google',
        context_length: 1048576,
        prompt_price: 0.1,
        completion_price: 0.4,
    },
    {
        id: 'google/gemini-3.1-flash-lite',
        name: 'Google: Gemini 3.1 Flash Lite',
        provider: 'google',
        context_length: 1048576,
        prompt_price: 0.25,
        completion_price: 1.5,
    },
    {
        id: 'google/gemini-3.8-flash',
        name: 'Google: Gemini 3.8 Flash',
        provider: 'google',
        context_length: 1048576,
        prompt_price: 0.75,
        completion_price: 3.75,
    },
    // Anthropic
    {
        id: 'anthropic/claude-haiku-5.5',
        name: 'Anthropic: Claude Haiku 5.5',
        provider: 'anthropic',
        context_length: 1000000,
        prompt_price: 0.1,
        completion_price: 0.5,
    },
    {
        id: 'anthropic/claude-sonnet-4.5',
        name: 'Anthropic: Claude Sonnet 4.5',
        provider: 'anthropic',
        context_length: 1000000,
        prompt_price: 3,
        completion_price: 15,
    },
    // Mistral
    {
        id: 'mistralai/ministral-14b-2512',
        name: 'Mistral: Ministral 3 14B 2512',
        provider: 'mistralai',
        context_length: 262144,
        prompt_price: 0.2,
        completion_price: 0.2,
    },
    {
        id: 'mistralai/mistral-small-3.2-24b-instruct',
        name: 'Mistral: Mistral Small 3.2 24B',
        provider: 'mistralai',
        context_length: 131072,
        prompt_price: 0.075,
        completion_price: 0.2,
    },
    // Qwen
    {
        id: 'qwen/qwen3.7-flash',
        name: 'Qwen: Qwen3.7 Flash',
        provider: 'qwen',
        context_length: 1000000,
        prompt_price: 0.03,
        completion_price: 0.13,
    },
    {
        id: 'qwen/qwen3.5-flash-02-23',
        name: 'Qwen: Qwen3.5-Flash',
        provider: 'qwen',
        context_length: 1000000,
        prompt_price: 0.065,
        completion_price: 0.26,
    },
    // NVIDIA
    {
        id: 'nvidia/nemotron-3.5-lightning',
        name: 'NVIDIA: Nemotron 3.5 Lightning',
        provider: 'nvidia',
        context_length: 1048576,
        prompt_price: 0.025,
        completion_price: 0.1,
    },
    // Z.AI
    {
        id: 'z-ai/glm-5.3-flash',
        name: 'Z.ai: GLM 5.3 Flash',
        provider: 'z-ai',
        context_length: 1048576,
        prompt_price: 0.105,
        completion_price: 0.34,
    },
    // MiniMax
    {
        id: 'minimax/minimax-m3.1-flash',
        name: 'MiniMax: MiniMax M3.1 Flash',
        provider: 'minimax',
        context_length: 1048576,
        prompt_price: 0.15,
        completion_price: 0.6,
    },
    // ByteDance
    {
        id: 'bytedance-seed/seed-2.0-mini',
        name: 'ByteDance Seed: Seed-2.0-Mini',
        provider: 'bytedance-seed',
        context_length: 262144,
        prompt_price: 0.1,
        completion_price: 0.4,
    },
    // Upstage
    {
        id: 'upstage/solar-mini-4-5',
        name: 'Upstage: Solar Mini 4.5',
        provider: 'upstage',
        context_length: 524288,
        prompt_price: 0.01,
        completion_price: 0.04,
    },
];

const PROVIDER_LABELS: Record<string, string> = {
    openai: 'OpenAI',
    deepseek: 'DeepSeek',
    anthropic: 'Anthropic',
    google: 'Google',
    'x-ai': 'xAI',
    'meta-llama': 'Meta',
    meta: 'Meta',
    mistralai: 'Mistral',
    qwen: 'Qwen',
    cohere: 'Cohere',
    amazon: 'Amazon',
    nvidia: 'NVIDIA',
    moonshotai: 'Moonshot',
    minimax: 'MiniMax',
    microsoft: 'Microsoft',
    'z-ai': 'Z.AI',
    'aion-labs': 'Aion Labs',
    inclusionai: 'InclusionAI',
    thinkingmachines: 'Thinking Machines',
    'bytedance-seed': 'ByteDance Seed',
    upstage: 'Upstage',
};

export function providerLabel(provider: string): string {
    if (PROVIDER_LABELS[provider]) return PROVIDER_LABELS[provider];
    return provider
        .split(/[-_]/)
        .filter(Boolean)
        .map(part => part.charAt(0).toUpperCase() + part.slice(1))
        .join(' ');
}

/** "OpenAI: GPT-5.4 Mini" -> "GPT-5.4 Mini" (the group header shows provider). */
export function displayModelName(name: string): string {
    return name.replace(/^[^:]+:\s*/, '');
}

export function formatContextLength(value: number | null): string {
    if (!value || value <= 0) return '';
    if (value >= 1_000_000) {
        const millions = value / 1_000_000;
        return `${Number.isInteger(millions) ? millions : millions.toFixed(1)}M`;
    }
    if (value >= 1_000) return `${Math.round(value / 1_000)}K`;
    return String(value);
}

export function formatPrice(value: number | null): string {
    if (value == null) return '';
    if (value === 0) return 'free';
    if (value < 0.01) return `$${value.toFixed(3)}`;
    if (value < 1) return `$${value.toFixed(2)}`;
    return `$${value.toFixed(2)}`;
}

export function modelMeta(model: AiModel): string {
    const parts: string[] = [];
    const context = formatContextLength(model.context_length);
    if (context) parts.push(`${context} ctx`);
    if (model.prompt_price != null) parts.push(`${formatPrice(model.prompt_price)}/M in`);
    if (model.completion_price != null) parts.push(`${formatPrice(model.completion_price)}/M out`);
    return parts.join(' · ');
}

export function filterAiModels(models: AiModel[], query: string): AiModel[] {
    const needle = query.trim().toLowerCase();
    if (!needle) return models;
    return models.filter(model =>
        model.name.toLowerCase().includes(needle) ||
        model.id.toLowerCase().includes(needle) ||
        model.provider.toLowerCase().includes(needle) ||
        providerLabel(model.provider).toLowerCase().includes(needle)
    );
}

export function groupAiModels(models: AiModel[]): Array<[string, AiModel[]]> {
    const groups = new Map<string, AiModel[]>();
    for (const model of models) {
        const existing = groups.get(model.provider);
        if (existing) existing.push(model);
        else groups.set(model.provider, [model]);
    }

    // Keep the curated order: DeepSeek default, then OpenAI, then the rest.
    const priority = [
        'deepseek',
        'openai',
        'google',
        'anthropic',
        'mistralai',
        'qwen',
        'nvidia',
        'z-ai',
        'minimax',
        'bytedance-seed',
        'upstage',
    ];
    return Array.from(groups.entries()).sort(([a], [b]) => {
        const ai = priority.indexOf(a);
        const bi = priority.indexOf(b);
        if (ai !== -1 || bi !== -1) {
            if (ai === -1) return 1;
            if (bi === -1) return -1;
            return ai - bi;
        }
        return providerLabel(a).localeCompare(providerLabel(b));
    });
}
