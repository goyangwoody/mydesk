import { useEffect, useCallback } from 'react';
import { usePhotosStore, useSelectionStore, useEditorStore } from '../store';

export function FullscreenRatingMode() {
    const { photos } = usePhotosStore();
    const { selectedIds, isFullscreenRating, setFullscreenRating, selectPhoto } = useSelectionStore();
    const { savePhotoRating, isSaving } = useEditorStore();

    const currentId = selectedIds.size === 1 ? [...selectedIds][0] : null;
    const currentIndex = currentId ? photos.findIndex(p => p.id === currentId) : -1;
    const currentPhoto = currentIndex !== -1 ? photos[currentIndex] : null;

    // Handle closing
    const handleClose = useCallback(() => {
        setFullscreenRating(false);
    }, [setFullscreenRating]);

    // Handle rating click
    const handleRatingClick = async (ratingValue: number) => {
        if (!currentPhoto || isSaving) return;
        const currentRating = currentPhoto.rating || 0;
        const newRating = currentRating === ratingValue ? 0 : ratingValue;

        // We only support single photo rating in fullscreen mode for now
        await savePhotoRating(currentPhoto.id, newRating);
    };

    // Keyboard navigation & rating
    useEffect(() => {
        if (!isFullscreenRating) return;

        const handleKeyDown = (e: KeyboardEvent) => {
            // Don't trigger if typing in an input (though there shouldn't be any in this mode)
            if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
                return;
            }

            if (e.key === 'Escape') {
                handleClose();
                return;
            }

            if (currentIndex === -1) return;

            // Navigation: Left/Right arrows
            let nextIndex = currentIndex;
            if (e.key === 'ArrowLeft') {
                nextIndex = Math.max(0, currentIndex - 1);
            } else if (e.key === 'ArrowRight') {
                nextIndex = Math.min(photos.length - 1, currentIndex + 1);
            }

            if (nextIndex !== currentIndex) {
                e.preventDefault();
                selectPhoto(photos[nextIndex].id);
                return; // Don't process rating keys if we just navigated
            }

            // Rating: 0-5 keys
            const ratingKey = parseInt(e.key, 10);
            if (!isNaN(ratingKey) && ratingKey >= 0 && ratingKey <= 5 && !isSaving) {
                e.preventDefault();
                handleRatingClick(ratingKey);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        // Prevent scrolling main body when fullscreen
        document.body.style.overflow = 'hidden';

        return () => {
            window.removeEventListener('keydown', handleKeyDown);
            document.body.style.overflow = '';
        };
    }, [isFullscreenRating, currentIndex, photos, selectPhoto, handleClose, isSaving, handleRatingClick]);

    if (!isFullscreenRating || !currentPhoto) return null;

    // Use the best available image quality
    const imageUrl = `http://localhost:3001${currentPhoto.assets.large || currentPhoto.assets.webOriginal || currentPhoto.assets.medium}`;
    const currentRating = currentPhoto.rating || 0;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 text-white">
            {/* Close button */}
            <button
                onClick={handleClose}
                className="absolute top-4 right-4 p-2 text-gray-400 hover:text-white bg-black/50 rounded-full transition-colors z-10"
                title="닫기 (ESC)"
            >
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18"></line>
                    <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
            </button>

            {/* Main Image */}
            <div className="relative w-full h-full flex items-center justify-center p-4 md:p-12">
                <img
                    src={imageUrl}
                    alt={`Photo ${currentPhoto.id}`}
                    className="max-w-full max-h-full object-contain pointer-events-none"
                />

                {/* Navigation Overlays */}
                {currentIndex > 0 && (
                    <button
                        onClick={() => selectPhoto(photos[currentIndex - 1].id)}
                        className="absolute left-4 p-4 text-white/50 hover:text-white bg-black/20 hover:bg-black/50 rounded-full transition-all"
                        title="이전 사진 (Arrow Left)"
                    >
                        ←
                    </button>
                )}
                {currentIndex < photos.length - 1 && (
                    <button
                        onClick={() => selectPhoto(photos[currentIndex + 1].id)}
                        className="absolute right-4 p-4 text-white/50 hover:text-white bg-black/20 hover:bg-black/50 rounded-full transition-all"
                        title="다음 사진 (Arrow Right)"
                    >
                        →
                    </button>
                )}
            </div>

            {/* Bottom Control Bar */}
            <div className="absolute bottom-0 inset-x-0 p-6 bg-gradient-to-t from-black/90 to-transparent flex flex-col items-center gap-4">
                {/* Info */}
                <div className="text-sm text-gray-400">
                    {currentIndex + 1} / {photos.length} — {currentPhoto.id}
                    {currentPhoto.exif && (
                        <span className="ml-4">
                            {currentPhoto.exif.camera && `${currentPhoto.exif.camera} • `}
                            {currentPhoto.exif.lens}
                        </span>
                    )}
                </div>

                {/* Star Rating UI */}
                <div className="flex items-center gap-2 bg-black/40 backdrop-blur-md px-6 py-3 rounded-2xl border border-white/10">
                    <span className="text-sm font-medium mr-2 text-gray-300">별점:</span>
                    {[1, 2, 3, 4, 5].map((star) => (
                        <button
                            key={star}
                            onClick={() => handleRatingClick(star)}
                            disabled={isSaving}
                            className={`text-4xl transition-all hover:scale-125 hover:-translate-y-1 ${star <= currentRating
                                    ? 'text-yellow-400 drop-shadow-[0_0_8px_rgba(250,204,21,0.5)]'
                                    : 'text-gray-600 hover:text-yellow-200'
                                } disabled:opacity-50`}
                            title={`${star}점 부여 (단축키: ${star})`}
                        >
                            ★
                        </button>
                    ))}
                    {currentRating > 0 && (
                        <button
                            onClick={() => handleRatingClick(0)}
                            disabled={isSaving}
                            className="ml-4 px-3 py-1.5 text-xs font-medium bg-red-500/20 hover:bg-red-500/40 text-red-200 rounded-lg transition-colors border border-red-500/30"
                            title="별점 지우기 (단축키: 0)"
                        >
                            초기화
                        </button>
                    )}
                </div>
                <div className="text-xs text-gray-500 mt-1">단축키: 숫자 1~5 (평가), 0 (초기화), 좌우 화살표 (이동)</div>
            </div>
        </div>
    );
}
