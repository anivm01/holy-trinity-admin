import { createCommunityNewsPayload, toCommunityNewsLocalDateTime } from "./communityNewsPayload";

const form = {
  id: 15, slug: "server-slug", title_en: " Post ", title_bg: " Новини ", author: " ",
  body_en: "<p>Hello</p>", body_bg: "", status: "draft", publish_date: "2026-11-29T10:30",
  images: [{ url: "old-duplicate" }], created_at: "server-time",
  media: [
    { type: "video", youtube_video_id: "aqz-KE-bpKQ", client_id: "temporary", comment_bg: "Видео" },
    { type: "image", url: "https://example.com/image.jpg", file: new File(["data"], "test.jpg"), upload_status: "uploaded", comment_en: "  Caption  " },
  ],
};

test("sends only writable fields and preserves mixed-media order and comments", () => {
  const payload = createCommunityNewsPayload(form);
  expect(Object.keys(payload).sort()).toEqual(["title_en", "title_bg", "body_en", "body_bg", "author", "status", "publish_date", "media"].sort());
  expect(payload.title_en).toBe("Post");
  expect(payload.author).toBeNull();
  expect(payload.media).toEqual([
    { type: "video", youtube_video_id: "aqz-KE-bpKQ", comment_en: "", comment_bg: "Видео" },
    { type: "image", url: "https://example.com/image.jpg", comment_en: "  Caption  ", comment_bg: "" },
  ]);
  expect(payload.publish_date).toBe(new Date(form.publish_date).toISOString());
});

test("editing converts UTC dates to local input values and round trips unchanged instants", () => {
  for (const instant of ["2026-11-29T15:30:00.000Z", "2026-07-01T14:30:22.123Z", "2026-11-01T06:30:00.000Z"]) {
    const local = toCommunityNewsLocalDateTime(instant);
    const date = new Date(instant);
    expect(local).toContain("T" + String(date.getHours()).padStart(2, "0") + ":" + String(date.getMinutes()).padStart(2, "0"));
    expect(createCommunityNewsPayload({ ...form, publish_date: local }, { publish_date: instant }).publish_date).toBe(instant);
  }
});

test("invalid local publication dates are rejected before uploads start", () => {
  for (const publish_date of ["", "2026-02-30T10:30", "2026-11-29T25:00", "2026-11-29T10:30Z"]) {
    expect(() => createCommunityNewsPayload({ ...form, publish_date })).toThrow("Choose a valid publication date and time.");
  }
});
