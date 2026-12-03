export const DEFAULT_AI_MODEL = 'deepseek/deepseek-v4.1-flash-1017';

export interface AiModel {
    id: string;
    name: string;
    provider: string;
    context_length: number | null;
    prompt_price: number | null;
    completion_price: number | null;
}

/** Used if the backend cannot reach OpenRouter. */
export const FALLBACK_AI_MODELS: AiModel[] = [
    {
        id: DEFAULT_AI_MODEL,
        name: 'DeepSeek: DeepSeek V4.1 Flash 1017',
        provider: 'deepseek',
        context_length: 1048576,
        prompt_price: 0.02,
        completion_price: 0.2,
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
        id: 'openai/gpt-5.4',
        name: 'OpenAI: GPT-5.4',
        provider: 'openai',
        context_length: 1050000,
        prompt_price: 2.5,
        completion_price: 15,
    },
    {
        id: 'google/gemini-3.8-flash',
        name: 'Google: Gemini 3.8 Flash',
        provider: 'google',
        context_length: 1048576,
        prompt_price: 0.825,
        completion_price: 4.125,
    },
    {
        id: 'anthropic/claude-sonnet-4.5',
        name: 'Anthropic: Claude Sonnet 4.5',
        provider: 'anthropic',
        context_length: 1000000,
        prompt_price: 3,
        completion_price: 15,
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

    const priority = ['deepseek', 'openai', 'anthropic', 'google'];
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
