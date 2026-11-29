import axios from "axios";
import { API_URL } from "../../utilities/api";

const authorization = () => ({
  headers: { Authorization: `Bearer ${sessionStorage.getItem("authToken")}` },
});

export const getCommunityNewsError = (error, fallback = "Unable to save the post.") => {
  if ([401, 403].includes(error.response?.status)) return "Your session has expired or access was denied. Please sign in again.";
  return error.response?.data?.message || error.message || fallback;
};

export const fetchCommunityNews = async (filters, signal) => {
  const response = await axios.get(`${API_URL}/community-news`, {
    ...authorization(), params: { ...filters, limit: 20 }, signal,
  });
  return response.data;
};

export const saveCommunityNewsPost = async (post, id) => {
  const response = id
    ? await axios.put(`${API_URL}/community-news/${id}`, post, authorization())
    : await axios.post(`${API_URL}/community-news`, post, authorization());
  return response.data.data;
};

export const deleteCommunityNewsPost = (id) => axios.delete(`${API_URL}/community-news/${id}`, authorization());

export const changeCommunityNewsStatus = async (id, status) => {
  const response = await axios.patch(`${API_URL}/community-news/${id}/status`, { status }, authorization());
  return response.data.data;
};
