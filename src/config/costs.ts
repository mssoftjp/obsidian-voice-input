/** Estimated USD per minute. Check OpenAI pricing before updating. */
export const TRANSCRIPTION_MODEL_COSTS = {
    'gpt-transcribe': 0.0045
} as const;

export const CostCalculator = {
    calculateTranscriptionCost(
        durationSeconds: number,
        model: keyof typeof TRANSCRIPTION_MODEL_COSTS
    ): number {
        const durationMinutes = durationSeconds / 60;
        const costPerMinute = TRANSCRIPTION_MODEL_COSTS[model];
        return durationMinutes * costPerMinute;
    },

    /** Rough estimate using Japanese characters or English words. */
    estimateTokens(text: string, language = 'ja'): number {
        if (language === 'ja') {
            return Math.ceil(text.length * 0.5);
        } else {
            const words = text.split(/\s+/).length;
            return Math.ceil(words * 1.3);
        }
    },

    estimateMonthlyCost(
        dailyMinutes: number,
        transcriptionModel: keyof typeof TRANSCRIPTION_MODEL_COSTS
    ): number {
        return dailyMinutes * 30 * TRANSCRIPTION_MODEL_COSTS[transcriptionModel];
    }
} as const;

export const COST_DISPLAY = {
    formatCost(amount: number, decimals = 2): string {
        return `$${amount.toFixed(decimals)}`;
    },

    compareCost(costA: number, costB: number): string {
        const ratio = costA / costB;
        if (ratio > 1) {
            return `${ratio.toFixed(1)}倍高い`;
        } else {
            return `${(1 / ratio).toFixed(1)}倍安い`;
        }
    }
} as const;

export type TranscriptionModelCosts = typeof TRANSCRIPTION_MODEL_COSTS;
export type CostCalculatorType = typeof CostCalculator;
export type CostDisplayType = typeof COST_DISPLAY;
