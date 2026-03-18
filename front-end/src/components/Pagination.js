import React from 'react';
import { FaChevronLeft, FaChevronRight } from 'react-icons/fa';

export function Pagination({
                               theme,
                               currentPage,
                               totalPages,
                               totalElements,
                               pageSize,
                               itemsOnPage,
                               hasNext,
                               hasPrevious,
                               onNextPage,
                               onPreviousPage,
                               onPageSizeChange,
                               itemLabel = 'feedbacks'
                           }) {
    const startItem = itemsOnPage > 0 ? (currentPage * pageSize) + 1 : 0;
    const endItem = Math.min((currentPage + 1) * pageSize, totalElements);

    return (
        <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
            <div className={`text-sm ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                Showing {startItem} - {endItem} of {totalElements} {itemLabel}
            </div>

            {/* Controls */}
            <div className="flex items-center gap-3">
                <select
                    value={pageSize}
                    onChange={(e) => onPageSizeChange(Number(e.target.value))}
                    className={`px-3 py-2 text-sm border rounded ${
                        theme === 'light'
                            ? 'border-gray-300 bg-white text-black'
                            : 'border-gray-600 bg-gray-800 text-white'
                    }`}
                >
                    <option value="5">5 per page</option>
                    <option value="10">10 per page</option>
                    <option value="20">20 per page</option>
                    <option value="50">50 per page</option>
                </select>

                {/* Navigation buttons */}
                <div className="flex items-center gap-2">
                    <button
                        onClick={onPreviousPage}
                        disabled={!hasPrevious}
                        className={`p-2 rounded transition ${
                            hasPrevious
                                ? theme === 'light'
                                    ? 'bg-blue-600 text-white hover:bg-blue-700'
                                    : 'bg-purple-600 text-white hover:bg-purple-700'
                                : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                        }`}
                        aria-label="Previous page"
                    >
                        <FaChevronLeft />
                    </button>

                    <span className={`px-4 py-2 text-sm ${
                        theme === 'light' ? 'text-gray-700' : 'text-gray-300'
                    }`}>
            Page {currentPage + 1} of {totalPages}
          </span>

                    <button
                        onClick={onNextPage}
                        disabled={!hasNext}
                        className={`p-2 rounded transition ${
                            hasNext
                                ? theme === 'light'
                                    ? 'bg-blue-600 text-white hover:bg-blue-700'
                                    : 'bg-purple-600 text-white hover:bg-purple-700'
                                : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                        }`}
                        aria-label="Next page"
                    >
                        <FaChevronRight />
                    </button>
                </div>
            </div>
        </div>
    );
}


export function PaginationSimple({
                                     theme,
                                     currentPage,
                                     totalPages,
                                     hasNext,
                                     hasPrevious,
                                     onNextPage,
                                     onPreviousPage
                                 }) {
    if (totalPages <= 1) {
        return null;
    }

    return (
        <div className="flex justify-center items-center gap-3 mt-8">
            <button
                onClick={onPreviousPage}
                disabled={!hasPrevious}
                className={`px-4 py-2 rounded transition ${
                    hasPrevious
                        ? theme === 'light'
                            ? 'bg-blue-600 text-white hover:bg-blue-700'
                            : 'bg-purple-600 text-white hover:bg-purple-700'
                        : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                }`}
            >
                Previous
            </button>

            <span className={`px-4 py-2 text-sm ${
                theme === 'light' ? 'text-gray-700' : 'text-gray-300'
            }`}>
        Page {currentPage + 1} of {totalPages}
      </span>

            <button
                onClick={onNextPage}
                disabled={!hasNext}
                className={`px-4 py-2 rounded transition ${
                    hasNext
                        ? theme === 'light'
                            ? 'bg-blue-600 text-white hover:bg-blue-700'
                            : 'bg-purple-600 text-white hover:bg-purple-700'
                        : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                }`}
            >
                Next
            </button>
        </div>
    );
}

export default Pagination;