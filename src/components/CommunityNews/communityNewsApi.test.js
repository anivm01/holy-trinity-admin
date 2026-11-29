import axios from "axios";
import { API_URL } from "../../utilities/api";
import { fetchCommunityNews, saveCommunityNewsPost, deleteCommunityNewsPost, changeCommunityNewsStatus } from "./communityNewsApi";

jest.mock("axios", () => ({ get: jest.fn(), post: jest.fn(), put: jest.fn(), patch: jest.fn(), delete: jest.fn() }));
beforeEach(() => { jest.clearAllMocks(); sessionStorage.setItem("authToken", "test-token"); });

test("list requests send pagination, filters, cancellation, and authorization to the protected collection", async () => {
  const result = { data: [], pagination: { total: 0 }, total_posts: 0 };
  axios.get.mockResolvedValueOnce({ data: result });
  const controller = new AbortController();
  expect(await fetchCommunityNews({ search: "news", status: "draft", page: 2 }, controller.signal)).toEqual(result);
  expect(axios.get).toHaveBeenCalledWith(`${API_URL}/community-news`, {
    params: { search: "news", status: "draft", page: 2, limit: 20 }, signal: controller.signal,
    headers: { Authorization: "Bearer test-token" },
  });
});

test("create, edit, status, and delete use the existing controller routes", async () => {
  const post = { title_en: "News" };
  axios.post.mockResolvedValueOnce({ data: { data: { ...post, id: 7 } } });
  axios.put.mockResolvedValueOnce({ data: { data: { ...post, id: 7 } } });
  axios.patch.mockResolvedValueOnce({ data: { data: { ...post, id: 7, status: "published" } } });
  await saveCommunityNewsPost(post);
  await saveCommunityNewsPost(post, 7);
  await changeCommunityNewsStatus(7, "published");
  await deleteCommunityNewsPost(7);
  const config = { headers: { Authorization: "Bearer test-token" } };
  expect(axios.post).toHaveBeenCalledWith(`${API_URL}/community-news`, post, config);
  expect(axios.put).toHaveBeenCalledWith(`${API_URL}/community-news/7`, post, config);
  expect(axios.patch).toHaveBeenCalledWith(`${API_URL}/community-news/7/status`, { status: "published" }, config);
  expect(axios.delete).toHaveBeenCalledWith(`${API_URL}/community-news/7`, config);
});
