export function FeedbackFilters({
                                    theme,
                                    selectedRepo,
                                    selectedAuthor,
                                    selectedType,
                                    searchId,
                                    availableRepos,
                                    availableAuthors,
                                    onFilterChange,
                                    showProjectFilters = false, // New prop to show project-specific filters
                                }) {
    return (
        <div className={`mb-6 p-4 rounded-2xl border ${
            theme === 'light' ? 'bg-white/60 border-black/10' : 'bg-black/60 border-white/10'
        }`}>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Repository Filter */}
                <div>
                    <label className={`block text-sm font-medium mb-2 ${
                        theme === 'light' ? 'text-gray-700' : 'text-gray-300'
                    }`}>
                        Repository
                    </label>
                    <select
                        value={selectedRepo || 'all'}
                        onChange={(e) => onFilterChange({
                            repository: e.target.value,
                            author: 'all' // Reset author when changing repo
                        })}
                        className={`w-full px-3 py-2 rounded-lg border ${
                            theme === 'light'
                                ? 'bg-white border-gray-300 text-black'
                                : 'bg-gray-900 border-gray-600 text-white'
                        } focus:outline-none focus:ring-2 focus:ring-purple-500`}
                    >
                        {availableRepos.map((repo) => (
                            <option key={repo} value={repo}>
                                {repo === 'all' ? 'All Repositories' : repo}
                            </option>
                        ))}
                    </select>
                </div>

                {/* Author Filter - Only show for non-project types */}
                {!showProjectFilters && (
                    <div>
                        <label className={`block text-sm font-medium mb-2 ${
                            theme === 'light' ? 'text-gray-700' : 'text-gray-300'
                        }`}>
                            Author
                        </label>
                        <select
                            value={selectedAuthor || 'all'}
                            onChange={(e) => onFilterChange({ author: e.target.value })}
                            className={`w-full px-3 py-2 rounded-lg border ${
                                theme === 'light'
                                    ? 'bg-white border-gray-300 text-black'
                                    : 'bg-gray-900 border-gray-600 text-white'
                            } focus:outline-none focus:ring-2 focus:ring-purple-500`}
                        >
                            <option value="all">All Authors</option>
                            {availableAuthors.map((author) => (
                                <option key={author} value={author}>
                                    {author}
                                </option>
                            ))}
                        </select>
                    </div>
                )}

                {/* Type Filter */}
                <div>
                    <label className={`block text-sm font-medium mb-2 ${
                        theme === 'light' ? 'text-gray-700' : 'text-gray-300'
                    }`}>
                        Type
                    </label>
                    <select
                        value={selectedType || 'all'}
                        onChange={(e) => onFilterChange({ type: e.target.value })}
                        className={`w-full px-3 py-2 rounded-lg border ${
                            theme === 'light'
                                ? 'bg-white border-gray-300 text-black'
                                : 'bg-gray-900 border-gray-600 text-white'
                        } focus:outline-none focus:ring-2 focus:ring-purple-500`}
                    >
                        {showProjectFilters ? (
                            // Project-specific filters
                            <>
                                <option value="PROJECT">All Projects</option>
                                <option value="PROJECT_ANALYSIS">Analysis</option>
                                <option value="PROJECT_AUDIT">Audit</option>
                            </>
                        ) : (
                            // PR and Push filters
                            <>
                                <option value="PR_AND_PUSH">All Types</option>
                                <option value="PR_REVIEW">Pull Requests</option>
                                <option value="PUSH_REVIEW">Push Reviews</option>
                            </>
                        )}
                    </select>
                </div>

                {/* Search by ID - Only show for non-project types */}
                {!showProjectFilters && (
                    <div>
                        <label className={`block text-sm font-medium mb-2 ${
                            theme === 'light' ? 'text-gray-700' : 'text-gray-300'
                        }`}>
                            Search by ID
                        </label>
                        <input
                            type="text"
                            value={searchId || ''}
                            onChange={(e) => onFilterChange({ prId: e.target.value })}
                            placeholder="Enter PR ID"
                            className={`w-full px-3 py-2 rounded-lg border ${
                                theme === 'light'
                                    ? 'bg-white border-gray-300 text-black placeholder-gray-400'
                                    : 'bg-gray-900 border-gray-600 text-white placeholder-gray-500'
                            } focus:outline-none focus:ring-2 focus:ring-purple-500`}
                        />
                    </div>
                )}
            </div>
        </div>
    );
}