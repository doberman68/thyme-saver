/** Recipe photos load through our proxy so the source site sees no tracking referrer. */
export const imageSrc = (url: string) => `/api/image?url=${encodeURIComponent(url)}`;
