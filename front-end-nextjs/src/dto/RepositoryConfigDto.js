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


export class RepositoryConfigDto {
  constructor(data = {}) {
    this.id = data.id || null;
    this.repoFullName = data.repoFullName || "";
    this.enabled = data.enabled ?? true;
    this.reviewAspects = data.reviewAspects || [...DEFAULT_REVIEW_ASPECTS];
    this.aiModelDto = data.aiModelDto || data.selectedAiModel || null;
    this.selectedAiModel = data.selectedAiModel || data.aiModelDto || null;
    this.reviewEnabled = data.reviewEnabled;
    this.pushReviewEnabled = data.pushReviewEnabled;
    this.prReviewEnabled = data.prReviewEnabled;
    this.inlineCommentsEnabled = data.inlineCommentsEnabled ?? true;
    this.customPrompt = data.customPrompt || "";
  }

  static fromApiResponse(apiData) {
    return new RepositoryConfigDto(apiData);
  }

  toJSON() {
    return {
      id: this.id,
      repoFullName: this.repoFullName,
      enabled: this.enabled,
      reviewAspects: this.reviewAspects,
      aiModelDto: this.aiModelDto || this.selectedAiModel || null,
      reviewEnabled: this.reviewEnabled,
      pushReviewEnabled: this.pushReviewEnabled,
      prReviewEnabled: this.prReviewEnabled,
      inlineCommentsEnabled: this.inlineCommentsEnabled,
      customPrompt: this.customPrompt,
    };
  }
}
