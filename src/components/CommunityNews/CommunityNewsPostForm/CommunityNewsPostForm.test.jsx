import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { uploadCommunityNewsImage } from "../uploadCommunityNewsImage";
import CommunityNewsPostForm from "./CommunityNewsPostForm";

jest.mock("axios", () => ({}));

jest.mock("../uploadCommunityNewsImage", () => ({
  uploadCommunityNewsImage: jest.fn(),
}));

jest.mock(
  "../CommunityNewsImageLibraryPicker/CommunityNewsImageLibraryPicker",
  () =>
    function MockCommunityNewsImageLibraryPicker({ onToggle }) {
      return (
        <button
          type="button"
          onClick={() =>
            onToggle({
              id: 41,
              type: "image",
            url: "https://uploads.example.com/saved.jpg",
              fileName: "saved.jpg",
            })
          }
        >
          Select saved test image
        </button>
      );
    },
);

jest.mock(
  "../CommunityNewsHomePreview/CommunityNewsHomePreview",
  () => function MockCommunityNewsHomePreview() {
    return <div data-testid="community-home-preview" />;
  },
);

const fillRequiredTitles = () => {
  fireEvent.change(screen.getByLabelText("Title in English *"), {
    target: { value: "Wedding announcement" },
  });
  fireEvent.change(screen.getByLabelText("Заглавие на български *"), {
    target: { value: "Сватбено тържество" },
  });
};

describe("CommunityNewsPostForm", () => {
  beforeEach(() => {
    uploadCommunityNewsImage.mockReset();
    uploadCommunityNewsImage.mockImplementation((file) =>
      Promise.resolve({
        id: file.name === "first.jpg" ? 501 : 502,
        url: `https://uploads.example.com/${file.name}`,
      }),
    );
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: jest
        .fn()
        .mockReturnValueOnce("blob:first-image")
        .mockReturnValueOnce("blob:second-image"),
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      value: jest.fn(),
    });
  });

  it("requires both titles", () => {
    const onSave = jest.fn();
    render(<CommunityNewsPostForm onSave={onSave} />);

    fireEvent.click(screen.getByRole("button", { name: "Add post" }));

    expect(screen.getByText("Add the English title.")).toBeInTheDocument();
    expect(screen.getByText("Add the Bulgarian title.")).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });

  it("defaults morning posts to the current local minute so publishing does not schedule them for 10:30", () => {
    jest.useFakeTimers("modern");
    try {
      jest.setSystemTime(new Date(2027, 0, 1, 9, 5, 37));
      render(<CommunityNewsPostForm onSave={jest.fn()} />);
      expect(screen.getByLabelText("Publication date")).toHaveValue("2027-01-01T09:05");
      expect(screen.getByLabelText("Publication date")).toHaveAccessibleDescription(
        "Published posts appear publicly only after this date and time, in your local timezone.",
      );
    } finally {
      jest.useRealTimers();
    }
  });

  it("preserves an explicitly chosen future publication time when publishing", async () => {
    const onSave = jest.fn();
    render(<CommunityNewsPostForm onSave={onSave} />);
    fillRequiredTitles();
    fireEvent.change(screen.getByLabelText("Publication date"), {
      target: { value: "2099-01-01T10:30" },
    });
    fireEvent.change(screen.getByLabelText("Status"), {
      target: { value: "published" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add post" }));
    await waitFor(() => expect(onSave).toHaveBeenCalledWith(expect.objectContaining({
      status: "published", publish_date: new Date(2099, 0, 1, 10, 30).toISOString(),
    })));
  });

  it("allows a title-only post", async () => {
    const onSave = jest.fn();
    render(<CommunityNewsPostForm onSave={onSave} />);
    fillRequiredTitles();

    fireEvent.click(screen.getByRole("button", { name: "Add post" }));

    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({
          title_en: "Wedding announcement",
          title_bg: "Сватбено тържество",
          body_en: "",
          body_bg: "",
          media: [],
        }),
      ),
    );
  });

  it("keeps selected files local until the post is saved", () => {
    render(<CommunityNewsPostForm onSave={jest.fn()} />);
    expect(screen.getByLabelText("Add new images")).toHaveAttribute("multiple");
    const firstImage = new File(["first"], "first.jpg", {
      type: "image/jpeg",
    });
    const secondImage = new File(["second"], "second.jpg", {
      type: "image/jpeg",
    });

    fireEvent.change(screen.getByLabelText("Add new images"), {
      target: { files: [firstImage, secondImage] },
    });

    expect(uploadCommunityNewsImage).not.toHaveBeenCalled();
    expect(screen.getByAltText("image 1 of 2")).toHaveAttribute(
      "src",
      "blob:first-image",
    );
    expect(screen.getByAltText("image 2 of 2")).toHaveAttribute(
      "src",
      "blob:second-image",
    );
    expect(
      screen.getAllByText("Ready to upload when the post is saved"),
    ).toHaveLength(2);

    fireEvent.change(screen.getByLabelText("Title in English *"), {
      target: { value: "Wedding announcement" },
    });
    fireEvent.change(
      screen.getAllByLabelText("English image comment (optional)")[0],
      { target: { value: "First image comment" } },
    );
    fireEvent.click(
      screen.getAllByRole("button", { name: "Move earlier" })[1],
    );
    expect(screen.getAllByRole("img")[0]).toHaveAttribute(
      "src",
      "blob:second-image",
    );

    fireEvent.click(
      screen.getAllByRole("button", { name: "Remove media" })[0],
    );
    expect(screen.getAllByRole("img")).toHaveLength(1);
    expect(screen.getByRole("img")).toHaveAttribute("src", "blob:first-image");
  });

  it("uploads pending files when the whole post is saved", async () => {
    const onSave = jest.fn();
    render(<CommunityNewsPostForm onSave={onSave} />);
    fillRequiredTitles();
    const firstImage = new File(["first"], "first.jpg", {
      type: "image/jpeg",
    });
    const secondImage = new File(["second"], "second.jpg", {
      type: "image/jpeg",
    });
    fireEvent.change(screen.getByLabelText("Add new images"), {
      target: { files: [firstImage, secondImage] },
    });

    fireEvent.click(screen.getByRole("button", { name: "Add post" }));

    expect(uploadCommunityNewsImage).toHaveBeenNthCalledWith(1, firstImage);
    expect(uploadCommunityNewsImage).toHaveBeenNthCalledWith(2, secondImage);
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        media: [
          {
            type: "image",
            url: "https://uploads.example.com/first.jpg",
            comment_en: "",
            comment_bg: "",
          },
          {
            type: "image",
            url: "https://uploads.example.com/second.jpg",
            comment_en: "",
            comment_bg: "",
          },
        ],
      }),
    );
  });

  it("retries only failed local files on the next save", async () => {
    const onSave = jest.fn();
    uploadCommunityNewsImage.mockRejectedValueOnce({
      response: { data: { message: "Upload refused" } },
    });
    render(<CommunityNewsPostForm onSave={onSave} />);
    fillRequiredTitles();
    const image = new File(["first"], "first.jpg", { type: "image/jpeg" });
    fireEvent.change(screen.getByLabelText("Add new images"), {
      target: { files: [image] },
    });

    fireEvent.click(screen.getByRole("button", { name: "Add post" }));
    expect(
      await screen.findByText(
        "Upload failed: Upload refused. Save again to retry.",
      ),
    ).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Add post" }));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(uploadCommunityNewsImage).toHaveBeenCalledTimes(2);
  });

  it("adds saved gallery images without uploading them again", async () => {
    const onSave = jest.fn();
    render(<CommunityNewsPostForm onSave={onSave} />);
    fillRequiredTitles();

    fireEvent.click(
      screen.getByRole("button", { name: "Choose saved images" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Select saved test image" }),
    );
    expect(screen.getByAltText("Wedding announcement")).toHaveAttribute(
      "src",
      "https://uploads.example.com/saved.jpg",
    );

    fireEvent.click(screen.getByRole("button", { name: "Add post" }));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(uploadCommunityNewsImage).not.toHaveBeenCalled();
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        media: [
          {
            type: "image",
            url: "https://uploads.example.com/saved.jpg",
            comment_en: "",
            comment_bg: "",
          },
        ],
      }),
    );
  });

  it("waits for the post request, prevents duplicate saves, and clears only after success", async () => {
    let finishSave;
    const onSave = jest.fn(() => new Promise((resolve) => { finishSave = resolve; }));
    const { container } = render(<CommunityNewsPostForm onSave={onSave} />);
    fillRequiredTitles();
    fireEvent.submit(container.querySelector("form"));
    fireEvent.submit(container.querySelector("form"));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(screen.getByLabelText("Title in English *")).toHaveValue("Wedding announcement");
    expect(screen.getByLabelText("Title in English *")).toBeDisabled();
    await act(async () => finishSave({ id: 7 }));
    expect(screen.getByText("Post saved.")).toBeInTheDocument();
    expect(screen.getByLabelText("Title in English *")).toHaveValue("");
  });

  it("retains fields and successful upload URLs when the post request fails, then retries without uploading twice", async () => {
    const onSave = jest.fn().mockRejectedValueOnce({ response: { data: { message: "Database temporarily unavailable" } } }).mockResolvedValueOnce({ id: 7 });
    render(<CommunityNewsPostForm onSave={onSave} />);
    fillRequiredTitles();
    fireEvent.change(screen.getByLabelText("Add new images"), {
      target: { files: [new File(["first"], "first.jpg", { type: "image/jpeg" })] },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add post" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Database temporarily unavailable");
    expect(screen.getByLabelText("Title in English *")).toHaveValue("Wedding announcement");
    expect(screen.getByAltText("Wedding announcement")).toHaveAttribute("src", "https://uploads.example.com/first.jpg");
    fireEvent.click(screen.getByRole("button", { name: "Add post" }));
    await screen.findByText("Post saved.");
    expect(uploadCommunityNewsImage).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledTimes(2);
    expect(onSave.mock.calls[1][0].media[0].url).toBe("https://uploads.example.com/first.jpg");
    expect(onSave.mock.calls[1][0]).not.toHaveProperty("images");
    expect(onSave.mock.calls[1][0]).not.toHaveProperty("id");
  });

  it("retries only the failed file after a partially successful multi-image upload", async () => {
    uploadCommunityNewsImage.mockResolvedValueOnce({ url: "https://uploads.example.com/first.jpg" }).mockRejectedValueOnce(new Error("Try again"));
    const onSave = jest.fn();
    render(<CommunityNewsPostForm onSave={onSave} />);
    fillRequiredTitles();
    fireEvent.change(screen.getByLabelText("Add new images"), {
      target: { files: [new File(["a"], "first.jpg", { type: "image/jpeg" }), new File(["b"], "second.jpg", { type: "image/jpeg" })] },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add post" }));
    await screen.findByText("Some images could not be uploaded. Save again to retry them, or remove them.");
    expect(onSave).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Add post" }));
    await screen.findByText("Post saved.");
    expect(uploadCommunityNewsImage).toHaveBeenCalledTimes(3);
    expect(onSave.mock.calls[0][0].media.map((item) => item.url)).toEqual(["https://uploads.example.com/first.jpg", "https://uploads.example.com/second.jpg"]);
  });

  it("normalizes a null author and server date for editing and preserves the edit after errors", async () => {
    const instant = "2026-11-29T15:30:00.000Z";
    const onSave = jest.fn().mockRejectedValue({ response: { data: { message: "Save failed" } } });
    render(<CommunityNewsPostForm initialPost={{ id: 8, title_en: "Existing post", title_bg: "Новини", author: null, publish_date: instant, media: [] }} onSave={onSave} />);
    expect(screen.getByLabelText("Author (optional)")).toHaveValue("");
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Save failed");
    expect(screen.getByLabelText("Title in English *")).toHaveValue("Existing post");
    expect(onSave.mock.calls[0][0].publish_date).toBe(instant);
  });
});
