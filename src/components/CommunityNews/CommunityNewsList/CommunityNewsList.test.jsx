import { fireEvent, render, screen } from "@testing-library/react";
import { communityNewsPosts } from "../../../data/communityNewsPosts";
import CommunityNewsList from "./CommunityNewsList";

test("renders API results and server counts without filtering just the current page", () => {
  render(<CommunityNewsList posts={communityNewsPosts} pagination={{ page: 1, total: 45, total_pages: 3 }} totalPosts={60} />);
  expect(screen.getByRole("heading", { name: "Parish council update" })).toBeInTheDocument();
  expect(screen.getByText("Showing 4 of 45 matching posts (60 total)")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Next" })).toBeEnabled();
});

test("search and status filters request the first page, and pagination requests another page", () => {
  const onFiltersChange = jest.fn();
  render(<CommunityNewsList posts={communityNewsPosts} filters={{ search: "", status: "all", page: 2 }}
    pagination={{ total: 45, total_pages: 3 }} onFiltersChange={onFiltersChange} />);
  fireEvent.change(screen.getByLabelText("Search posts"), { target: { value: "joyful" } });
  expect(onFiltersChange).toHaveBeenLastCalledWith({ search: "joyful", page: 1 });
  fireEvent.change(screen.getByLabelText("Status"), { target: { value: "draft" } });
  expect(onFiltersChange).toHaveBeenLastCalledWith({ status: "draft", page: 1 });
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(onFiltersChange).toHaveBeenLastCalledWith({ page: 3 });
});

test("loading and failures do not masquerade as an empty list", () => {
  const retry = jest.fn();
  const { rerender } = render(<CommunityNewsList posts={[]} loading />);
  expect(screen.getByText("Loading community posts...")).toBeInTheDocument();
  expect(screen.queryByText("No posts yet")).not.toBeInTheDocument();
  rerender(<CommunityNewsList posts={[]} error="Cannot load posts" onRetry={retry} />);
  expect(screen.getByRole("alert")).toHaveTextContent("Cannot load posts");
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  expect(retry).toHaveBeenCalledTimes(1);
});

test("explains why future-dated published posts are hidden publicly, without marking drafts or past posts as scheduled", () => {
  const post = { ...communityNewsPosts[0], status: "published", publish_date: "2099-01-01T15:30:00.000Z" };
  const { rerender } = render(<CommunityNewsList posts={[post]} />);
  const notice = screen.getByText(/Scheduled: this post will appear publicly on/);
  expect(notice.querySelector("time")).toHaveAttribute("datetime", post.publish_date);
  rerender(<CommunityNewsList posts={[{ ...post, status: "draft" }]} />);
  expect(screen.queryByText(/Scheduled: this post will appear publicly on/)).not.toBeInTheDocument();
  rerender(<CommunityNewsList posts={[{ ...post, publish_date: "2020-01-01T15:30:00.000Z" }]} />);
  expect(screen.queryByText(/Scheduled: this post will appear publicly on/)).not.toBeInTheDocument();
});
