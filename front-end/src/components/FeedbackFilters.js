import React, { useState, useRef, useEffect } from 'react';
import { DropdownButton, Dropdown } from 'react-bootstrap';


export function FeedbackFilters({
                                    theme,
                                    selectedRepo,
                                    selectedAuthor,
                                    selectedType,
                                    searchId,
                                    availableRepos,
                                    availableAuthors,
                                    onFilterChange
                                }) {
    const [isSearching, setIsSearching] = useState(false);
    const searchTimeoutRef = useRef(null);

    useEffect(() => {
        return () => {
            if (searchTimeoutRef.current) {
                clearTimeout(searchTimeoutRef.current);
            }
        };
    }, []);

    const handleSearchId = (e) => {
        const value = e.target.value.replace(/[^0-9]/g, '');
        onFilterChange({ prId: value });

        if (searchTimeoutRef.current) {
            clearTimeout(searchTimeoutRef.current);
        }

        setIsSearching(true);
        searchTimeoutRef.current = setTimeout(() => {
            setIsSearching(false);
        }, 500);
    };

    return (
        <div className="flex flex-col lg:flex-row justify-between items-center mb-8 gap-4 flex-wrap">
            <div className="flex items-center gap-4 flex-wrap">
                {/* Repository filter */}
                <div className="w-64">
                    <DropdownButton
                        id="repo-dropdown"
                        title={selectedRepo === 'all' ? 'All Repositories' : `Repo: ${selectedRepo}`}
                        variant="outline-secondary"
                        className="ai-dropdown w-full"
                        menuVariant={theme === 'light' ? 'light' : 'dark'}
                        onSelect={(repo) => onFilterChange({ repository: repo })}
                    >
                        <Dropdown.Item eventKey="all" active={selectedRepo === 'all'}>
                            All Repositories
                        </Dropdown.Item>
                        {availableRepos.filter(r => r !== 'all').map(repo => (
                            <Dropdown.Item key={repo} eventKey={repo} active={selectedRepo === repo}>
                                {repo}
                            </Dropdown.Item>
                        ))}
                    </DropdownButton>
                </div>

                {/* Author filter */}
                <div className="w-64">
                    <DropdownButton
                        id="author-dropdown"
                        title={selectedAuthor ? `Author: ${selectedAuthor}` : 'All Authors'}
                        variant="outline-secondary"
                        className="ai-dropdown w-full"
                        menuVariant={theme === 'light' ? 'light' : 'dark'}
                        onSelect={(author) => onFilterChange({ author: author || null })}
                    >
                        <Dropdown.Item eventKey="" active={selectedAuthor === null}>
                            All Authors
                        </Dropdown.Item>
                        {availableAuthors.map(author => (
                            <Dropdown.Item key={author} eventKey={author} active={selectedAuthor === author}>
                                {author}
                            </Dropdown.Item>
                        ))}
                    </DropdownButton>
                </div>

                {/* Type filter: All / PR / Push */}
                <div className="w-48">
                    <DropdownButton
                        id="type-dropdown"
                        title={
                            selectedType === 'all'
                                ? 'All Types'
                                : selectedType === 'pr'
                                    ? 'Pull Request'
                                    : 'Push'
                        }
                        variant="outline-secondary"
                        className="ai-dropdown w-full"
                        menuVariant={theme === 'light' ? 'light' : 'dark'}
                        onSelect={(type) => onFilterChange({ type })}
                    >
                        <Dropdown.Item eventKey="all" active={selectedType === 'all'}>
                            All Types
                        </Dropdown.Item>
                        <Dropdown.Item eventKey="pr" active={selectedType === 'pr'}>
                             Pull Request
                        </Dropdown.Item>
                        <Dropdown.Item eventKey="push" active={selectedType === 'push'}>
                             Push
                        </Dropdown.Item>
                    </DropdownButton>
                </div>

                {/* Search by PR ID  */}
                {selectedType !== 'push' && (
                    <div className="relative">
                        <input
                            type="text"
                            placeholder="Search by PR ID"
                            value={searchId}
                            onChange={handleSearchId}
                            className={`w-40 px-3 py-2 text-sm border ${
                                theme === 'light'
                                    ? 'border-gray-300 bg-white text-black'
                                    : 'border-gray-600 bg-gray-800 text-white'
                            } rounded ${isSearching ? 'pr-8' : ''}`}
                        />
                        {isSearching && (
                            <div className="absolute right-2 top-1/2 -translate-y-1/2">
                                <div className={`animate-spin rounded-full h-4 w-4 border-2 ${
                                    theme === 'light'
                                        ? 'border-blue-600 border-t-transparent'
                                        : 'border-purple-600 border-t-transparent'
                                }`}></div>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}

export default FeedbackFilters;