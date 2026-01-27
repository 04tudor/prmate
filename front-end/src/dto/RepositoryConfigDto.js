
export class RepositoryConfigDto {
    constructor({ aiModel, reviewAspects, reviewEnabled } = {}) {
        this.aiModel = aiModel || null;
        this.reviewAspects = reviewAspects || null;
        this.reviewEnabled = reviewEnabled !== undefined ? reviewEnabled : null;
    }


    toJSON() {
        const obj = {};

        if (this.aiModel !== null) obj.aiModel = this.aiModel;
        if (this.reviewAspects !== null) obj.reviewAspects = this.reviewAspects;
        if (this.reviewEnabled !== null) obj.reviewEnabled = this.reviewEnabled;

        return obj;
    }

    static fromJSON(data) {
        return new RepositoryConfigDto({
            aiModel: data.aiModel || null,
            reviewAspects: data.reviewAspects || null,
            reviewEnabled: data.reviewEnabled !== undefined ? data.reviewEnabled : null
        });
    }
}

export const DEFAULT_REVIEW_ASPECTS = [
    "Summary",
    "Syntax & Style",
    "Correctness & Logic",
    "Potential Bugs",
    "Security Considerations",
    "Performance & Scalability",
    "Maintainability & Readability",
    "Documentation & Comments",
    "Best Practices & Design Principles",
    "Recommendations"
];


export function createAiModel(id, ai, model) {
    return { id, ai, model };
}


export class RepositoryConfigBuilder {
    constructor() {
        this.config = {
            aiModel: null,
            reviewAspects: null,
            reviewEnabled: null
        };
    }


    setAiModel(aiModel) {
        this.config.aiModel = aiModel;
        return this;
    }


    setAiModelById(id, ai, model) {
        this.config.aiModel = createAiModel(id, ai, model);
        return this;
    }


    setReviewAspects(reviewAspects) {
        this.config.reviewAspects = reviewAspects;
        return this;
    }

    setReviewEnabled(enabled) {
        this.config.reviewEnabled = enabled;
        return this;
    }

    build() {
        return new RepositoryConfigDto(this.config);
    }
}
