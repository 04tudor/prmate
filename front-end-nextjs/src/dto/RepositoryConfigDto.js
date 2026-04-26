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
    this.selectedAiModel = data.selectedAiModel || null;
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
      selectedAiModel: this.selectedAiModel,
      customPrompt: this.customPrompt,
    };
  }
}