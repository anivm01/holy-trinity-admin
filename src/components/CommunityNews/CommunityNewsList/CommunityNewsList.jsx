import Button from "../../UI/Button/Button";
import CommunityNewsPostCard from "../CommunityNewsPostCard/CommunityNewsPostCard";
import "./CommunityNewsList.scss";

function CommunityNewsList({
  posts,
  onEdit = () => {},
  onDelete = () => {},
  onStatusChange = () => {},
  filters = { search: "", status: "all", page: 1 },
  onFiltersChange = () => {},
  pagination = { page: 1, total: posts.length, total_pages: 1 },
  totalPosts = posts.length,
  loading = false,
  error = "",
  onRetry = () => {},
  disabled = false,
}) {
  return (
    <section className="community-news-list" aria-labelledby="community-posts-title">
      <div className="community-news-list__toolbar">
        <h2 className="community-news-list__title" id="community-posts-title">
          Saved posts
        </h2>
        <div className="community-news-list__controls">
          <label className="community-news-list__field">
            <span>Search posts</span>
            <input
              type="search"
              value={filters.search}
              onChange={(event) => onFiltersChange({ search: event.target.value, page: 1 })}
              maxLength={255}
              placeholder="Search title or author"
            />
          </label>
          <label className="community-news-list__field">
            <span>Status</span>
            <select
              value={filters.status}
              onChange={(event) => onFiltersChange({ status: event.target.value, page: 1 })}
            >
              <option value="all">All posts</option>
              <option value="published">Published</option>
              <option value="draft">Drafts</option>
            </select>
          </label>
        </div>
        <p className="community-news-list__count" aria-live="polite">
          {loading ? "Loading posts..." : "Showing " + posts.length + " of " + pagination.total + " matching posts (" + totalPosts + " total)"}
        </p>
      </div>

      {error ? (
        <div className="community-news-list__empty" role="alert">
          <p>{error}</p>
          <Button text="Retry" onClick={onRetry} />
        </div>
      ) : loading ? <p className="community-news-list__empty" role="status">Loading community posts...</p> : posts.length > 0 ? (
        <div className="community-news-list__feed">
          {posts.map((post) => (
            <CommunityNewsPostCard
              key={post.id}
              post={post}
              onEdit={onEdit}
              onDelete={onDelete}
              onStatusChange={onStatusChange}
              disabled={disabled}
            />
          ))}
        </div>
      ) : (
        <div className="community-news-list__empty">
          <h3>{totalPosts ? "No matching posts" : "No posts yet"}</h3>
          <p>{totalPosts ? "Try another search or status filter." : "Create your first community post using the form above."}</p>
        </div>
      )}
      {!error && pagination.total_pages > 1 && (
        <nav className="community-news-list__pagination" aria-label="Post pages">
          <Button text="Previous" variant="secondary" disabled={loading || filters.page <= 1}
            onClick={() => onFiltersChange({ page: filters.page - 1 })} />
          <span>Page {filters.page} of {pagination.total_pages}</span>
          <Button text="Next" variant="secondary" disabled={loading || filters.page >= pagination.total_pages}
            onClick={() => onFiltersChange({ page: filters.page + 1 })} />
        </nav>
      )}
    </section>
  );
}

export default CommunityNewsList;
