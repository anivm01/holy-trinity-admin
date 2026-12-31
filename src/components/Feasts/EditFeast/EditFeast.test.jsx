import { fireEvent, render, screen, within } from "@testing-library/react";
import AddNewFeast from "../AddNewFeast/AddNewFeast";
import EditFeast from "./EditFeast";

jest.mock("axios", () => ({}));

test("switching the edited feast between Custom and Divine Liturgy leaves the new feast alone", () => {
  const feast = {
    id: 1,
    event_date: "2027-01-06T15:30:00Z",
    title: "Theophany",
    title_bg: "Богоявление",
    is_default: true,
    event_details: "",
    event_details_bg: "",
  };

  render(
    <>
      <AddNewFeast />
      <EditFeast single={feast} />
    </>,
  );

  const newFeast = screen.getByRole("radio", { name: /Divine Liturgy/ });
  fireEvent.click(screen.getByRole("button", { name: "Edit" }));
  const edit = within(screen.getByText("Edit Feast").closest("form"));

  fireEvent.click(edit.getByText("Custom"));
  expect(edit.getByRole("radio", { name: "Custom" }).checked).toBe(true);
  expect(edit.getByText("Enter the main content:")).toBeTruthy();
  expect(edit.getByText("Въведете основното съдържание:")).toBeTruthy();
  expect(newFeast.checked).toBe(true);

  fireEvent.click(edit.getByText(/Divine Liturgy/));
  expect(edit.queryByText("Enter the main content:")).toBeNull();
  expect(newFeast.checked).toBe(true);
});
