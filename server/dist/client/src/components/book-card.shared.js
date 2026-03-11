export const resolveUiBookStatus = (status) => {
    if (status === 'abridged_ready' || status === 'bitesize_ready' || status === 'processing') {
        return 'processing';
    }
    if (status === 'completed') {
        return 'complete';
    }
    return 'pending';
};
export const statusLabel = (status) => {
    const ui = resolveUiBookStatus(status);
    if (ui === 'processing') {
        return 'Processing';
    }
    if (ui === 'complete') {
        return 'Complete';
    }
    return 'Pending';
};
export const coverImageSrc = (coverImage) => {
    if (!coverImage || coverImage.trim().length === 0) {
        return null;
    }
    if (coverImage.startsWith('data:')) {
        return coverImage;
    }
    return `data:image/jpeg;base64,${coverImage}`;
};
