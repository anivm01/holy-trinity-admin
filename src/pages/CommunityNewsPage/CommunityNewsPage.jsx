import { useEffect, useRef, useState } from "react";
import CommunityNewsList from "../../components/CommunityNews/CommunityNewsList/CommunityNewsList";
import CommunityNewsPostForm from "../../components/CommunityNews/CommunityNewsPostForm/CommunityNewsPostForm";
import CommunityNewsStatusConfirmation from "../../components/CommunityNews/CommunityNewsStatusConfirmation/CommunityNewsStatusConfirmation";
import {
  fetchCommunityNews, saveCommunityNewsPost, deleteCommunityNewsPost,
  changeCommunityNewsStatus, getCommunityNewsError,
} from "../../components/CommunityNews/communityNewsApi";
import PageHeader from "../../components/UI/PageHeader/PageHeader";
import Modal from "../../components/UI/Modal/Modal";
import { DeletePopup } from "../../components/UI/DeletePopup/DeletePopup";
import "./CommunityNewsPage.scss";

function CommunityNewsPage() {
  const [posts, setPosts] = useState([]);
  const [filters, setFilters] = useState({ search: "", status: "all", page: 1 });
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, total_pages: 0 });
  const [totalPosts, setTotalPosts] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reload, setReload] = useState(0);
  const [message, setMessage] = useState("");
  const [editingPost, setEditingPost] = useState(null);
  const [deletingPost, setDeletingPost] = useState(null);
  const [statusPost, setStatusPost] = useState(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isEditingSaving, setIsEditingSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isChangingStatus, setIsChangingStatus] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [statusError, setStatusError] = useState("");
  const mutationPending = useRef(false);
  const busy = isCreating || isEditingSaving || isDeleting || isChangingStatus;

  useEffect(() => {
    let current = true;
    const controller = new AbortController();
    setLoading(true);
    setLoadError("");
    const loadPosts = async () => {
      try {
        const result = await fetchCommunityNews(filters, controller.signal);
        if (!current) return;
        // Deleting or filtering the last item on a page can reduce the page count.
        const lastPage = Math.max(1, result.pagination.total_pages);
        if (filters.page > lastPage) {
          setFilters((previous) => ({ ...previous, page: lastPage }));
          return;
        }
        setPosts(result.data);
        setPagination(result.pagination);
        setTotalPosts(result.total_posts);
      } catch (error) {
        if (current) setLoadError(getCommunityNewsError(error, "Unable to load community posts."));
      } finally {
        if (current) setLoading(false);
      }
    };
    loadPosts();
    return () => { current = false; controller.abort(); };
  }, [filters, reload]);

  const refreshPosts = () => setReload((version) => version + 1);

  const addPost = async (payload) => {
    const saved = await saveCommunityNewsPost(payload);
    setMessage("Post saved.");
    setFilters((previous) => ({ ...previous, page: 1 }));
    refreshPosts();
    return saved;
  };

  const updatePost = async (payload) => {
    const saved = await saveCommunityNewsPost(payload, editingPost.id);
    setEditingPost(null);
    setMessage("Changes saved.");
    refreshPosts();
    return saved;
  };

  const deletePost = async () => {
    if (mutationPending.current) return;
    mutationPending.current = true;
    setIsDeleting(true);
    setDeleteError("");
    try {
      await deleteCommunityNewsPost(deletingPost.id);
      setDeletingPost(null);
      setMessage("Post deleted.");
      refreshPosts();
    } catch (error) {
      setDeleteError(getCommunityNewsError(error, "Unable to delete the post."));
    } finally {
      mutationPending.current = false;
      setIsDeleting(false);
    }
  };

  const changePostStatus = async () => {
    if (mutationPending.current) return;
    mutationPending.current = true;
    setIsChangingStatus(true);
    setStatusError("");
    const nextStatus = statusPost.status === "published" ? "draft" : "published";
    try {
      await changeCommunityNewsStatus(statusPost.id, nextStatus);
      setStatusPost(null);
      setMessage(nextStatus === "published" ? "Post marked as published." : "Post moved to draft.");
      refreshPosts();
    } catch (error) {
      setStatusError(getCommunityNewsError(error, "Unable to change the post status."));
    } finally {
      mutationPending.current = false;
      setIsChangingStatus(false);
    }
  };

  return (
    <main className="community-news-page">
      <PageHeader title="Community News" />
      <section className="community-news-page__intro">
        <h2 className="community-news-page__heading">Community posts</h2>
        <p className="community-news-page__description">
          Create a bilingual post with optional text, images, and YouTube videos.
          New images are uploaded when you save the post.
        </p>
        {message && <p role="status">{message}</p>}
      </section>
      <CommunityNewsPostForm onSave={addPost} onBusyChange={setIsCreating} />
      <CommunityNewsList
        posts={posts}
        filters={filters}
        onFiltersChange={(changes) => setFilters((previous) => ({ ...previous, ...changes }))}
        pagination={pagination}
        totalPosts={totalPosts}
        loading={loading}
        error={loadError}
        onRetry={refreshPosts}
        disabled={busy}
        onEdit={setEditingPost}
        onDelete={(post) => { setDeleteError(""); setDeletingPost(post); }}
        onStatusChange={(post) => { setStatusError(""); setStatusPost(post); }}
      />

      <CommunityNewsStatusConfirmation
        post={statusPost}
        onConfirm={changePostStatus}
        onCancel={() => !isChangingStatus && setStatusPost(null)}
        isSaving={isChangingStatus}
        error={statusError}
      />

      <Modal
        visible={Boolean(editingPost)}
        setVisible={(visible) => !visible && !isEditingSaving && setEditingPost(null)}
        size="wide"
      >
        {editingPost && (
          <CommunityNewsPostForm
            key={editingPost.id}
            initialPost={editingPost}
            onCancel={() => setEditingPost(null)}
            onSave={updatePost}
            onBusyChange={setIsEditingSaving}
          />
        )}
      </Modal>

      <Modal
        visible={Boolean(deletingPost)}
        setVisible={(visible) => !visible && !isDeleting && setDeletingPost(null)}
      >
        <DeletePopup
          deleteItem={deletePost}
          setVisible={(visible) => !visible && !isDeleting && setDeletingPost(null)}
          isDeleting={isDeleting}
          error={deleteError}
        />
      </Modal>
    </main>
  );
}

export default CommunityNewsPage;
