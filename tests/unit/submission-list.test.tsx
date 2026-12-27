import { useState } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { I18nProvider } from "@/components/providers/i18n-provider";
import { SubmissionList } from "@/features/submissions/submission-list";
import { getSubmissionDisplayState } from "@/lib/domain/submission";
import { mockSubmissions } from "@/lib/mock/fixtures";

const items = Array.from({ length: 23 }, (_, index) => ({
  ...mockSubmissions[0],
  id: index + 1,
  problemTitle: `Problem ${index + 1}`,
  submittedAt: new Date(2026, 1, 1, 12, index).toISOString(),
  displayState: getSubmissionDisplayState(mockSubmissions[0].status),
}));

function History({ count }: { count: number }) {
  const [page, setPage] = useState(1);
  const current = Math.min(page, Math.max(1, Math.ceil(count / 20)));
  return (
    <I18nProvider locale="en">
      <SubmissionList
        key={current}
        submissions={items.slice(0, count).reverse().slice((current - 1) * 20, current * 20)}
        paging={{ total: count, page: current, pageSize: 20, onPageChange: setPage }}
      />
    </I18nProvider>
  );
}

describe("submission history pagination", () => {
  it("filters current rows without replacing the server total, and resets filters on a page change", async () => {
    render(<History count={23} />);
    const rows = () => screen.getAllByRole("row").slice(1);
    expect(rows()).toHaveLength(20);
    expect(rows()[0]).toHaveTextContent("#23");
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "#12" } });
    await waitFor(() => expect(rows()).toHaveLength(1));
    expect(rows()[0]).toHaveTextContent("#12");
    expect(screen.getByText("23 total")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(rows()).toHaveLength(3);
    expect(rows()[0]).toHaveTextContent("#3");
    expect(screen.getByRole("searchbox")).toHaveValue("");
  });

  it("shows the updated server page after a refresh with fewer results", async () => {
    const { rerender } = render(<History count={23} />);
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    rerender(<History count={12} />);
    await waitFor(() => expect(screen.getAllByRole("row")).toHaveLength(13));
    expect(screen.getByRole("link", { name: "#12" })).toBeVisible();
  });
});
