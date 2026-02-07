
export const FeedbackStatus = {
    PROCESSING: 'PROCESSING',
    COMPLETED: 'COMPLETED',
    FAILED: 'FAILED'
};

export class RepositoryDetailsDto {
    constructor(data = {}) {
        this.id = data.id || null;
        this.fullName = data.fullName || 'Unknown Repository';
        this.name = data.name || '';
        this.permission = data.permission || '';
        this.reviewEnabled = data.reviewEnabled || false;
        this.lastSyncedAt = data.lastSyncedAt ? new Date(data.lastSyncedAt) : null;
    }
}

export class FeedbackDto {
    constructor(data = {}) {
        this.id = data.id || null;
        this.repository = data.repository ? new RepositoryDetailsDto(data.repository) : null;
        this.prId = data.prId || null;
        this.commitHash = data.commitHash || null;
        this.comment = data.comment || '';
        this.model = data.model || '';
        this.createdAt = data.createdAt ? new Date(data.createdAt) : new Date();
        this.prAuthorUuid = data.prAuthorUuid || '';
        this.prAuthorUsername = data.prAuthorUsername || 'Unknown';
        this.reviewedByUsername = data.reviewedByUsername || '';
        this.rate = data.rate || 0;
        this.cost = data.cost || 0;
        this.status = data.status || FeedbackStatus.PROCESSING;
    }


    isPush() {
        return this.prId == null;
    }


    isPullRequest() {
        return this.prId != null;
    }

    getShortHash() {
        return this.commitHash ? this.commitHash.substring(0, 7) : 'unknown';
    }

    getFormattedDate(locale = 'ro-RO') {
        return this.createdAt.toLocaleDateString(locale);
    }

    getFormattedTime(locale = 'ro-RO') {
        return this.createdAt.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
    }

    getFormattedDateTime(locale = 'ro-RO') {
        return this.createdAt.toLocaleString(locale);
    }


    getRepositoryName() {
        return this.repository?.fullName || 'Unknown Repository';
    }


    isFailed() {
        return this.status === FeedbackStatus.FAILED;
    }


    getDisplayTitle() {
        if (this.isPush()) {
            return `Push ${this.getShortHash()} by @${this.prAuthorUsername}`;
        }
        return `PR #${this.prId} by @${this.prAuthorUsername}`;
    }

    getDetailLine(locale = 'ro-RO') {
        if (this.isPush()) {
            return `Push by @${this.prAuthorUsername} · Commit ${this.getShortHash()} · ${this.getFormattedDateTime(locale)}`;
        }
        return `PR #${this.prId} by @${this.prAuthorUsername} · ${this.getFormattedDateTime(locale)}`;
    }


    static fromApiResponse(data) {
        return new FeedbackDto(data);
    }


    static fromApiResponseArray(dataArray) {
        if (!Array.isArray(dataArray)) {
            return [];
        }
        return dataArray.map(data => FeedbackDto.fromApiResponse(data));
    }


    static removeDuplicates(feedbacks) {
        const uniqueMap = new Map();
        feedbacks.forEach(fb => {
            if (fb.id && !uniqueMap.has(fb.id)) {
                uniqueMap.set(fb.id, fb);
            }
        });
        return Array.from(uniqueMap.values());
    }

    static sortByDate(feedbacks, ascending = false) {
        return [...feedbacks].sort((a, b) => {
            const timeA = a.createdAt.getTime();
            const timeB = b.createdAt.getTime();
            return ascending ? timeA - timeB : timeB - timeA;
        });
    }


    static groupByRepository(feedbacks) {
        const grouped = feedbacks.reduce((acc, fb) => {
            const repoKey = fb.getRepositoryName();
            if (!acc[repoKey]) {
                acc[repoKey] = [];
            }
            acc[repoKey].push(fb);
            return acc;
        }, {});

        Object.keys(grouped).forEach(repo => {
            grouped[repo] = FeedbackDto.sortByDate(grouped[repo]);
        });

        return Object.fromEntries(
            Object.entries(grouped).sort(([, a], [, b]) => {
                const aTime = a[0]?.createdAt.getTime() || 0;
                const bTime = b[0]?.createdAt.getTime() || 0;
                return bTime - aTime;
            })
        );
    }





    /**
     * Get unique repository names from feedbacks
     */
    static getUniqueRepositories(feedbacks) {
        const repos = new Set(feedbacks.map(fb => fb.getRepositoryName()));
        return Array.from(repos).sort();
    }

    /**
     * Get unique authors from feedbacks
     */
    static getUniqueAuthors(feedbacks) {
        const authors = new Set(
            feedbacks
                .map(fb => fb.prAuthorUsername)
                .filter(Boolean)
        );
        return Array.from(authors).sort();
    }


    static getAuthorsForRepository(feedbacks, repositoryName) {
        if (repositoryName === 'all') {
            return FeedbackDto.getUniqueAuthors(feedbacks);
        }
        const repoFeedbacks = feedbacks.filter(fb => fb.getRepositoryName() === repositoryName);
        return FeedbackDto.getUniqueAuthors(repoFeedbacks);
    }
}

export default FeedbackDto;