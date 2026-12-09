export interface Video {
  /** Instagram post or reel URL. */
  url: string;
  title: string;
  description?: string;
}

/** Videos on the /videos page, newest first. Add Instagram posts or reels here. */
export const videos: Video[] = [
  { url: "https://www.instagram.com/p/DgWubldT4ed/", title: "Which coffee accessories do you actually need?" },
];

/** Instagram's embed URL for a post or reel link, or undefined if it isn't one. */
export function instagramEmbed(url: string): string | undefined {
  const m = url.match(/instagram\.com\/(p|reel|tv)\/([\w-]+)/);
  return m ? `https://www.instagram.com/${m[1]}/${m[2]}/embed/` : undefined;
}
