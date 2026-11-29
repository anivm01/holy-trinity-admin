import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import CommunityNewsPage from "./CommunityNewsPage";
import { fetchCommunityNews, saveCommunityNewsPost, deleteCommunityNewsPost, changeCommunityNewsStatus } from "../../components/CommunityNews/communityNewsApi";

jest.mock("axios", () => ({}));

jest.mock("../../components/CommunityNews/communityNewsApi", () => ({
  fetchCommunityNews: jest.fn(), saveCommunityNewsPost: jest.fn(), deleteCommunityNewsPost: jest.fn(), changeCommunityNewsStatus: jest.fn(),
  getCommunityNewsError: (error, fallback) => error.response?.data?.message || error.message || fallback,
}));
jest.mock("../../components/CommunityNews/uploadCommunityNewsImage", () => ({ uploadCommunityNewsImage: jest.fn() }));
jest.mock("../../components/UI/Wysiwyg/Wysiwyg", () => function Editor({ editorLabel, content, setContent }) {
  return <label>{editorLabel}<textarea value={content} onChange={(event) => setContent(event.target.value)} /></label>;
});

const post = {
  id: 7, title_en: "Saved parish news", title_bg: "Новини от енорията",
  body_en: "<p>Original text</p>", body_bg: "", author: null,
  publish_date: "2026-11-29T15:30:00.000Z", status: "draft", slug: "saved-parish-news", media: [],
};
const response = (posts = [post], total = posts.length, page = 1) => ({
  data: posts, total_posts: total,
  pagination: { page, limit: 20, total, total_pages: Math.ceil(total / 20) },
});
const list = () => screen.getByRole("region", { name: "Saved posts" });
const waitForPost = () => within(list()).findByRole("heading", { name: post.title_en });
const fillTitles = () => {
  fireEvent.change(screen.getByLabelText("Title in English *"), { target: { value: "New post" } });
  fireEvent.change(screen.getByLabelText("Заглавие на български *"), { target: { value: "Нова публикация" } });
};

beforeEach(() => {
  jest.clearAllMocks();
  fetchCommunityNews.mockReset().mockResolvedValue(response());
  saveCommunityNewsPost.mockReset().mockResolvedValue(post);
  deleteCommunityNewsPost.mockReset().mockResolvedValue({});
  changeCommunityNewsStatus.mockReset().mockResolvedValue({ ...post, status: "published" });
});

test("loads saved API records and offers retry after a load failure", async () => {
  fetchCommunityNews.mockRejectedValueOnce(new Error("Connection failed"));
  render(<CommunityNewsPage />);
  expect(await screen.findByRole("alert")).toHaveTextContent("Connection failed");
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  await waitForPost();
  expect(fetchCommunityNews).toHaveBeenLastCalledWith({ search: "", status: "all", page: 1 }, expect.anything());
  expect(screen.queryByText("Admin prototype")).not.toBeInTheDocument();
});

test("create failures preserve the form, while a successful retry clears it and reloads posts", async () => {
  saveCommunityNewsPost.mockRejectedValueOnce(new Error("Save failed"));
  render(<CommunityNewsPage />);
  await waitForPost();
  fillTitles();
  fireEvent.click(screen.getByRole("button", { name: "Add post" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Save failed");
  expect(screen.getByLabelText("Title in English *")).toHaveValue("New post");
  const created = { ...post, id: 8, title_en: "New post" };
  saveCommunityNewsPost.mockResolvedValueOnce(created);
  fetchCommunityNews.mockResolvedValueOnce(response([created, post]));
  fireEvent.click(screen.getByRole("button", { name: "Add post" }));
  await within(list()).findByRole("heading", { name: "New post" });
  expect(screen.getByLabelText("Title in English *")).toHaveValue("");
  expect(saveCommunityNewsPost).toHaveBeenLastCalledWith(expect.objectContaining({ title_en: "New post", author: null, media: [] }));
  expect(saveCommunityNewsPost.mock.calls[1][0]).not.toHaveProperty("id");
});

test("an edit keeps the modal open after failure and closes only when the API save succeeds", async () => {
  saveCommunityNewsPost.mockRejectedValueOnce(new Error("Edit failed"));
  render(<CommunityNewsPage />);
  await waitForPost();
  fireEvent.click(within(list()).getByRole("button", { name: "Edit" }));
  const form = screen.getByRole("region", { name: "Update community post" });
  expect(within(form).getByLabelText("Author (optional)")).toHaveValue("");
  fireEvent.change(within(form).getByLabelText("Title in English *"), { target: { value: "Edited post" } });
  fireEvent.click(within(form).getByRole("button", { name: "Save changes" }));
  expect(await within(form).findByRole("alert")).toHaveTextContent("Edit failed");
  expect(within(form).getByLabelText("Title in English *")).toHaveValue("Edited post");
  saveCommunityNewsPost.mockResolvedValueOnce({ ...post, title_en: "Edited post" });
  fetchCommunityNews.mockResolvedValueOnce(response([{ ...post, title_en: "Edited post" }]));
  fireEvent.click(within(form).getByRole("button", { name: "Save changes" }));
  await waitFor(() => expect(screen.queryByRole("region", { name: "Update community post" })).not.toBeInTheDocument());
  expect(saveCommunityNewsPost).toHaveBeenLastCalledWith(expect.objectContaining({ title_en: "Edited post", publish_date: post.publish_date }), 7);
  await within(list()).findByRole("heading", { name: "Edited post" });
});

test("status confirmation waits for the API, keeps the previous status on failure, and retries", async () => {
  let rejectStatus;
  changeCommunityNewsStatus.mockImplementationOnce(() => new Promise((resolve, reject) => { rejectStatus = reject; }));
  render(<CommunityNewsPage />);
  await waitForPost();
  fireEvent.click(within(list()).getByRole("button", { name: "Change status from draft to published" }));
  const dialog = screen.getByRole("dialog", { name: "Change post status?" });
  fireEvent.click(within(dialog).getByRole("button", { name: "Yes, publish" }));
  expect(within(dialog).getByRole("button", { name: "Saving..." })).toBeDisabled();
  expect(within(list()).getByRole("button", { name: "Change status from draft to published" })).toBeInTheDocument();
  await act(async () => rejectStatus(new Error("Status failed")));
  expect(within(dialog).getByRole("alert")).toHaveTextContent("Status failed");
  fetchCommunityNews.mockResolvedValueOnce(response([{ ...post, status: "published" }]));
  fireEvent.click(within(dialog).getByRole("button", { name: "Yes, publish" }));
  await waitFor(() => expect(screen.queryByRole("dialog", { name: "Change post status?" })).not.toBeInTheDocument());
  await within(list()).findByRole("button", { name: "Change status from published to draft" });
  expect(changeCommunityNewsStatus).toHaveBeenLastCalledWith(7, "published");
});

test("delete failures stay in the confirmation popup and successful deletion refreshes the empty list", async () => {
  deleteCommunityNewsPost.mockRejectedValueOnce(new Error("Delete failed"));
  render(<CommunityNewsPage />);
  await waitForPost();
  fireEvent.click(within(list()).getByRole("button", { name: "Delete" }));
  const popup = screen.getByRole("heading", { name: "Are you sure you want to delete this item?" }).closest(".delete-popup");
  fireEvent.click(within(popup).getByRole("button", { name: "Delete" }));
  expect(await within(popup).findByRole("alert")).toHaveTextContent("Delete failed");
  expect(within(list()).getByRole("heading", { name: post.title_en })).toBeInTheDocument();
  fetchCommunityNews.mockResolvedValueOnce(response([]));
  fireEvent.click(within(popup).getByRole("button", { name: "Delete" }));
  await within(list()).findByRole("heading", { name: "No posts yet" });
  expect(screen.queryByText("Are you sure you want to delete this item?")).not.toBeInTheDocument();
  expect(deleteCommunityNewsPost).toHaveBeenLastCalledWith(7);
});

test("late responses for old filters cannot overwrite the newest search results", async () => {
  let finishOldRequest;
  fetchCommunityNews.mockImplementationOnce(() => new Promise((resolve) => { finishOldRequest = resolve; }));
  render(<CommunityNewsPage />);
  fetchCommunityNews.mockResolvedValueOnce(response([{ ...post, title_en: "Newest result" }]));
  fireEvent.change(screen.getByLabelText("Search posts"), { target: { value: "newest" } });
  await within(list()).findByRole("heading", { name: "Newest result" });
  expect(fetchCommunityNews.mock.calls[0][1].aborted).toBe(true);
  await act(async () => finishOldRequest(response([{ ...post, title_en: "Old result" }])));
  expect(within(list()).queryByRole("heading", { name: "Old result" })).not.toBeInTheDocument();
  expect(within(list()).getByRole("heading", { name: "Newest result" })).toBeInTheDocument();
});

test("deleting the last item on a later page returns to a valid page", async () => {
  fetchCommunityNews.mockResolvedValueOnce(response([post], 21));
  render(<CommunityNewsPage />);
  await waitForPost();
  fetchCommunityNews.mockResolvedValueOnce(response([post], 21, 2));
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  await waitFor(() => expect(screen.getByText("Page 2 of 2")).toBeInTheDocument());
  await waitForPost();
  fireEvent.click(within(list()).getByRole("button", { name: "Delete" }));
  const popup = screen.getByRole("heading", { name: "Are you sure you want to delete this item?" }).closest(".delete-popup");
  fetchCommunityNews.mockResolvedValueOnce(response([], 20, 2)).mockResolvedValueOnce(response([post], 20, 1));
  await act(async () => fireEvent.click(within(popup).getByRole("button", { name: "Delete" })));
  await waitFor(() => expect(fetchCommunityNews).toHaveBeenLastCalledWith({ search: "", status: "all", page: 1 }, expect.anything()));
  await waitForPost();
});

test("publishing under the draft filter refreshes the matching count and removes the published post", async () => {
  render(<CommunityNewsPage />);
  await waitForPost();
  await act(async () => fireEvent.change(within(list()).getByLabelText("Status"), { target: { value: "draft" } }));
  expect(fetchCommunityNews).toHaveBeenLastCalledWith({ search: "", status: "draft", page: 1 }, expect.anything());
  await waitForPost();
  fireEvent.click(within(list()).getByRole("button", { name: "Change status from draft to published" }));
  fetchCommunityNews.mockResolvedValueOnce({ ...response([], 0), total_posts: 1 });
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Yes, publish" })));
  expect(within(list()).getByRole("heading", { name: "No matching posts" })).toBeInTheDocument();
  expect(screen.getByText("Showing 0 of 0 matching posts (1 total)")).toBeInTheDocument();
});
