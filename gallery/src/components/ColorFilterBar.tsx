import React from 'react';
import { motion } from 'framer-motion';
import { usePhotosStore } from '../store';

// 정의된 색상 테마 목록과 각 테마별 스타일
const COLOR_THEMES = [
    { name: 'Red', bgClass: 'bg-red-500', hex: '#ef4444' },
    { name: 'Orange', bgClass: 'bg-orange-500', hex: '#f97316' },
    { name: 'Yellow', bgClass: 'bg-yellow-400', hex: '#facc15' },
    { name: 'Green', bgClass: 'bg-emerald-500', hex: '#10b981' },
    { name: 'Teal', bgClass: 'bg-teal-500', hex: '#14b8a6' },
    { name: 'Blue', bgClass: 'bg-blue-500', hex: '#3b82f6' },
    { name: 'Purple', bgClass: 'bg-purple-500', hex: '#a855f7' },
    { name: 'Pink', bgClass: 'bg-pink-500', hex: '#ec4899' },
    { name: 'Brown', bgClass: 'bg-amber-800', hex: '#92400e' },
    { name: 'White', bgClass: 'bg-gray-50 border border-gray-200', hex: '#f9fafb' },
    { name: 'Gray', bgClass: 'bg-gray-400', hex: '#9ca3af' },
    { name: 'Black', bgClass: 'bg-gray-900', hex: '#111827' },
];

export function ColorFilterBar() {
    const { filters, setFilter } = usePhotosStore();
    const selectedTheme = filters.selectedColorTheme;

    const handleSelect = (themeName: string) => {
        // 이미 선택된 색상이면 해제 (전체 보기)
        if (selectedTheme === themeName) {
            setFilter('selectedColorTheme', null);
        } else {
            setFilter('selectedColorTheme', themeName);
        }
    };

    return (
        <div className="w-full overflow-x-auto pb-4 pt-2 -mx-4 px-4 sm:mx-0 sm:px-0 scrollbar-hide">
            <div className="flex w-max space-x-3 items-center">

                {/* 전체 보기 (Clear) 버튼 */}
                <motion.button
                    onClick={() => setFilter('selectedColorTheme', null)}
                    className={`flex items-center justify-center h-10 px-4 rounded-full text-sm font-medium transition-colors ${!selectedTheme
                            ? 'bg-gray-900 text-white shadow-md'
                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                        }`}
                    whileTap={{ scale: 0.95 }}
                >
                    All Colors
                </motion.button>

                {/* 무지개 색상 테마 칩스 */}
                {COLOR_THEMES.map((theme) => {
                    const isSelected = selectedTheme === theme.name;
                    return (
                        <motion.button
                            key={theme.name}
                            onClick={() => handleSelect(theme.name)}
                            className={`relative flex items-center justify-center h-10 px-4 rounded-full transition-all group ${isSelected
                                    ? 'ring-2 ring-offset-2 ring-gray-900 bg-white shadow-sm'
                                    : 'bg-gray-50 hover:bg-gray-100'
                                }`}
                            whileTap={{ scale: 0.95 }}
                        >
                            {/* 색상 원형 뱃지 */}
                            <div
                                className={`w-4 h-4 rounded-full mr-2 shadow-sm ${theme.bgClass}`}
                            />
                            <span className={`text-sm font-medium ${isSelected ? 'text-gray-900' : 'text-gray-600 group-hover:text-gray-900'}`}>
                                {theme.name}
                            </span>

                            {/* 선택되었을 때 나타나는 부드러운 배경 하이라이트 */}
                            {isSelected && (
                                <motion.div
                                    layoutId="filter-highlight"
                                    className="absolute inset-0 rounded-full border border-gray-200 pointer-events-none"
                                    initial={false}
                                    transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                                />
                            )}
                        </motion.button>
                    );
                })}
            </div>
        </div>
    );
}
