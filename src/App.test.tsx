import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ExcelJS from "exceljs";
import { beforeEach, describe, expect, it } from "vitest";
import App from "./App";
import { setLanguage } from "./i18n";
import { ThemeProvider } from "./lib/theme";

function renderApp() {
  return render(
    <ThemeProvider>
      <App />
    </ThemeProvider>,
  );
}

async function answerFile(): Promise<File> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Jawaban");
  ws.addRow(["Nama", "Kelas", 1, 2, 3]);
  ws.addRow(["KUNCI", null, "A", "B", "C"]);
  ws.addRow(["Ani", "VII-A", "A", "B", "C"]);
  ws.addRow(["Budi", "VII-B", "A", "C", null]);
  return new File([await wb.xlsx.writeBuffer()], "ulangan.xlsx");
}

describe("App", () => {
  beforeEach(async () => {
    await setLanguage("id");
    document.documentElement.classList.remove("dark");
  });

  it("renders in Indonesian by default", () => {
    renderApp();
    expect(screen.getByRole("heading", { name: "Qoreksiin" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Koreksi ulangan" })).toBeInTheDocument();
  });

  it("switches to English", async () => {
    await setLanguage("en");
    renderApp();
    expect(screen.getByRole("heading", { name: "Check a test" })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("en");
  });

  it("toggles dark mode and remembers it", async () => {
    renderApp();
    await userEvent.click(screen.getByRole("button", { name: /tema/i }));
    expect(document.documentElement).toHaveClass("dark");
    expect(localStorage.getItem("qoreksiin.theme")).toBe("dark");
  });

  it("checks an uploaded workbook and lists the marks", async () => {
    const { container } = renderApp();
    const input = container.querySelector<HTMLInputElement>('input[type="file"]');
    if (!input) throw new Error("file input missing");
    await userEvent.upload(input, await answerFile());

    expect(await screen.findByText("ulangan.xlsx")).toBeInTheDocument();
    const rows = screen.getAllByRole("row");
    expect(rows).toHaveLength(3);
    expect(rows[1]).toHaveTextContent("Ani");
    expect(rows[1]).toHaveTextContent("3");
    expect(rows[2]).toHaveTextContent("Budi");
  });

  it("applies a pass mark from the scoring rules", async () => {
    const { container } = renderApp();
    const input = container.querySelector<HTMLInputElement>('input[type="file"]');
    if (!input) throw new Error("file input missing");
    await userEvent.upload(input, await answerFile());
    await screen.findByText("ulangan.xlsx");

    await userEvent.click(screen.getByRole("button", { name: /Aturan penilaian/ }));
    await userEvent.click(screen.getByRole("checkbox", { name: /Pakai batas tuntas/ }));

    const rows = screen.getAllByRole("row");
    expect(rows[1]).toHaveTextContent("100");
    expect(rows[1]).toHaveTextContent("Tuntas");
    expect(rows[2]).toHaveTextContent("33");
    expect(rows[2]).toHaveTextContent("Belum tuntas");
    expect(screen.getByText(/1 siswa tuntas, 1 belum tuntas/)).toBeInTheDocument();
  });
});
