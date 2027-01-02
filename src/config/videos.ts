export interface Video {
  /** Instagram post or reel URL, or a YouTube video URL (a t= start time is kept). */
  url: string;
  title: string;
  /** When the video was published, YYYY-MM-DD. The page lists newest first. */
  date: string;
  description?: string;
  /** false when the post's author has turned off embedding: the page shows a link card, not a broken player. */
  embeddable?: boolean;
}

/** Videos on the /videos page (sorted by date there, newest first). Add Instagram posts or reels and YouTube videos here. */
export const videos: Video[] = [
  {
    url: "https://www.instagram.com/p/DhWA-KwBc4d/",
    title: "Home espresso machine recommendations",
    date: "2026-12-24",
    description: "Missi Calvert's picks for home, including Breville and Ascaso machines.",
    embeddable: false,
  },
  {
    url: "https://www.instagram.com/p/DgWubldT4ed/",
    title: "Which coffee accessories do you actually need?",
    date: "2026-11-30",
  },
  {
    url: "https://www.instagram.com/p/Dfy94AIz_MA/",
    title: "Choosing a coffee grinder",
    date: "2026-11-16",
    description: "Grinders tested and used by a former coffee-gear seller, and which suits which kind of coffee.",
  },
  {
    url: "https://www.instagram.com/p/DfoGa4ETVbA/",
    title: "Which espresso machines are worth the money?",
    date: "2026-11-12",
    description: "A former espresso machine seller's take, from research and customer feedback.",
  },
  {
    url: "https://www.youtube.com/watch?v=3VohJapkObs",
    title: "The Best Espresso Grinder Under £500",
    date: "2023-12-22",
    description: "James Hoffmann compares espresso grinders at this price.",
  },
  {
    url: "https://www.youtube.com/watch?v=xb3IxAr4RCo&t=763s",
    title: "How I Make Espresso: Tools and Techniques",
    date: "2022-03-29",
    description: "James Hoffmann on his espresso tools and technique. Starts at 12:43.",
  },
  {
    url: "https://www.youtube.com/watch?v=e0kQ5WqjcU8",
    title: "The Best Espresso Machine Under £1,500",
    date: "2021-06-01",
    description: "James Hoffmann compares mid-range espresso machines.",
  },
];

export type VideoSource = "instagram" | "youtube";

/** Videos newest first. */
export const videosByDate = (list: Video[] = videos) => [...list].sort((a, b) => b.date.localeCompare(a.date));

/** Where a video link is from, its embed URL, or undefined if it isn't a supported link. */
export function videoEmbed(url: string): { source: VideoSource; src: string } | undefined {
  const ig = url.match(/instagram\.com\/(p|reel|tv)\/([\w-]+)/);
  if (ig) return { source: "instagram", src: `https://www.instagram.com/${ig[1]}/${ig[2]}/embed/` };
  const yt = url.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/);
  if (yt) {
    const t = url.match(/[?&](?:t|start)=(\d+)/)?.[1];
    return { source: "youtube", src: `https://www.youtube-nocookie.com/embed/${yt[1]}${t ? `?start=${t}` : ""}` };
  }
  return undefined;
}
