import { getCommunityNewsMedia } from "./getCommunityNewsMedia";

const pad = (number, length = 2) => String(number).padStart(length, "0");

export const toCommunityNewsLocalDateTime = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const minutes = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  return date.getSeconds() || date.getMilliseconds()
    ? `${minutes}:${pad(date.getSeconds())}${date.getMilliseconds() ? `.${pad(date.getMilliseconds(), 3)}` : ""}` : minutes;
};

const publicationDate = (value, initialPost) => {
  // Preserve the exact instant when an unchanged edit falls in a repeated DST hour.
  if (initialPost?.publish_date && value === toCommunityNewsLocalDateTime(initialPost.publish_date)) {
    return new Date(initialPost.publish_date).toISOString();
  }
  const match = typeof value === "string" && value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/);
  const parts = match && [match[1], Number(match[2]) - 1, match[3], match[4], match[5], match[6] || 0, (match[7] || "").padEnd(3, "0") || 0].map(Number);
  const date = parts && new Date(...parts);
  if (!date || Number.isNaN(date.getTime()) || parts[0] < 1000 || parts[0] > 9999 ||
    [date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), date.getMinutes(), date.getSeconds(), date.getMilliseconds()].some((part, index) => part !== parts[index])) {
    const error = new Error("Choose a valid publication date and time.");
    error.fields = { publish_date: error.message };
    throw error;
  }
  return date.toISOString();
};

export const createCommunityNewsPayload = (post, initialPost) => ({
  title_en: post.title_en.trim(),
  title_bg: post.title_bg.trim(),
  body_en: post.body_en || "",
  body_bg: post.body_bg || "",
  author: post.author?.trim() || null,
  publish_date: publicationDate(post.publish_date, initialPost),
  status: post.status,
  media: getCommunityNewsMedia(post).map((item) => ({
    type: item.type,
    ...(item.type === "video" ? { youtube_video_id: item.youtube_video_id } : { url: item.url }),
    comment_en: item.comment_en || "",
    comment_bg: item.comment_bg || "",
  })),
});
