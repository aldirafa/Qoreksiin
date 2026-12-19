import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ExcelJS from "exceljs";
import { beforeEach, describe, expect, it } from "vitest";
import App from "./App";
import { createDocument } from "./features/exams/document";
import { serializeExam } from "./features/exams/exam-file";
import { setLanguage } from "./i18n";
import { ThemeProvider } from "./lib/theme";

function renderApp() {
  return render(
    <ThemeProvider>
      <App />
    </ThemeProvider>,
  );
}

const GOOD_ROWS = [
  ["Nama", "Kelas", 1, 2, 3],
  ["KUNCI", null, "A", "B", "C"],
  ["Ani", "VII-A", "A", "B", "C"],
  ["Budi", "VII-B", "A", "C", null],
];

async function answerFile(rows: (string | number | null)[][] = GOOD_ROWS): Promise<File> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Jawaban");
  for (const r of rows) ws.addRow(r);
  return new File([await wb.xlsx.writeBuffer()], "ulangan.xlsx");
}

function fileInput(container: HTMLElement, accept: string): HTMLInputElement {
  const input = container.querySelector<HTMLInputElement>(
    `input[type="file"][accept^="${accept}"]`,
  );
  if (!input) throw new Error(`file input ${accept} missing`);
  return input;
}

async function uploadWorkbook(container: HTMLElement, file?: File) {
  await userEvent.upload(fileInput(container, ".xlsx"), file ?? (await answerFile()));
  await screen.findByText("ulangan");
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
    await uploadWorkbook(container);

    expect(screen.getByRole("button", { name: "Hasil", pressed: true })).toBeInTheDocument();
    const rows = screen.getAllByRole("row");
    expect(rows).toHaveLength(3);
    expect(rows[1]).toHaveTextContent("Ani");
    expect(rows[1]).toHaveTextContent("3");
    expect(rows[2]).toHaveTextContent("Budi");
  });

  it("applies a pass mark from the scoring rules", async () => {
    const { container } = renderApp();
    await uploadWorkbook(container);

    await userEvent.click(screen.getByRole("button", { name: /Aturan penilaian/ }));
    await userEvent.click(screen.getByRole("checkbox", { name: /Pakai batas tuntas/ }));

    const rows = screen.getAllByRole("row");
    expect(rows[1]).toHaveTextContent("100");
    expect(rows[1]).toHaveTextContent("Tuntas");
    expect(rows[2]).toHaveTextContent("33");
    expect(rows[2]).toHaveTextContent("Belum tuntas");
    expect(screen.getByText(/1 siswa tuntas, 1 belum tuntas/)).toBeInTheDocument();
  });

  it("opens a workbook with problems on the answers tab, ready to fix", async () => {
    const { container } = renderApp();
    await uploadWorkbook(
      container,
      await answerFile([
        ["Nama", 1, 2],
        ["KUNCI", "A", null],
        ["Ani", "A", "F"],
        [null, "B", "B"],
      ]),
    );

    expect(screen.getByRole("button", { name: "Jawaban", pressed: true })).toBeInTheDocument();
    expect(screen.getByText("Kunci jawaban soal 2 masih kosong.")).toBeInTheDocument();
    expect(screen.getAllByText(/soal 2: "F" bukan pilihan A–E/).length).toBeGreaterThan(0);
    expect(screen.getAllByText("Siswa baris 2 belum punya nama.").length).toBeGreaterThan(0);

    await userEvent.click(screen.getByRole("button", { name: "Hasil" }));
    expect(screen.getByText("Hasil belum bisa dihitung")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Buka tab Jawaban" }));
    await userEvent.type(screen.getByRole("textbox", { name: "Kunci soal 2" }), "b");
    await userEvent.type(screen.getByRole("textbox", { name: "Nama siswa baris 2" }), "Budi");
    expect(screen.queryByText(/masih kosong/)).not.toBeInTheDocument();
    expect(screen.queryByText(/belum punya nama/)).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Hasil" }));
    const rows = screen.getAllByRole("row");
    expect(rows[1]).toHaveTextContent("Ani");
    expect(rows[1]).toHaveTextContent("50");
    expect(rows[2]).toHaveTextContent("Budi");
    expect(rows[2]).toHaveTextContent("50");
  });

  it("checks answers typed by hand and keeps them in the saved list", async () => {
    renderApp();
    const count = screen.getAllByRole("textbox", { name: "Jumlah soal" })[0];
    if (!count) throw new Error("question count missing");
    await userEvent.clear(count);
    await userEvent.type(count, "3");
    await userEvent.click(screen.getByRole("button", { name: "Mulai ketik" }));

    await userEvent.type(await screen.findByRole("textbox", { name: "Judul ujian" }), "UH IPA");
    await userEvent.type(
      screen.getByRole("textbox", { name: "Kunci jawaban sebagai deret huruf" }),
      "abc",
    );
    await userEvent.type(screen.getByRole("textbox", { name: "Nama siswa baris 1" }), "Ani");
    await userEvent.type(screen.getByRole("textbox", { name: "Jawaban Ani" }), "ab-{Enter}");

    // Enter adds the next student and puts the cursor on their name.
    const next = screen.getByRole("textbox", { name: "Nama siswa baris 2" });
    expect(next).toHaveFocus();
    await userEvent.type(next, "Budi");
    await userEvent.type(screen.getByRole("textbox", { name: "Jawaban Budi" }), "ABC");

    await userEvent.click(screen.getByRole("button", { name: "Hasil" }));
    const rows = screen.getAllByRole("row");
    expect(rows[1]).toHaveTextContent("Ani");
    expect(rows[1]).toHaveTextContent("67");
    expect(rows[2]).toHaveTextContent("Budi");
    expect(rows[2]).toHaveTextContent("100");

    await userEvent.click(screen.getByRole("button", { name: "Tutup" }));
    const saved = await screen.findByRole("button", { name: /^UH IPA/ });
    expect(saved).toHaveTextContent("3 soal, 2 siswa");

    await userEvent.click(saved);
    expect(await screen.findByRole("button", { name: "Hasil", pressed: true })).toBeInTheDocument();
    expect(screen.getAllByRole("row")[1]).toHaveTextContent("67");
  });

  it("opens an exam file and deletes it from the saved list", async () => {
    const doc = createDocument({
      title: "Dari guru lain",
      answerKey: ["A", "B"],
      sheets: [{ id: "x", name: "Citra", className: "", answers: ["A", "A"] }],
    });
    const { container } = renderApp();
    await userEvent.upload(
      fileInput(container, ".qoreksiin"),
      new File([serializeExam(doc)], "ujian.qoreksiin"),
    );

    expect(await screen.findByText("Dari guru lain")).toBeInTheDocument();
    expect(screen.getAllByRole("row")[1]).toHaveTextContent("Citra");

    await userEvent.click(screen.getByRole("button", { name: "Tutup" }));
    const list = (await screen.findByText("Ujian tersimpan")).closest("[data-slot=card]");
    if (!(list instanceof HTMLElement)) throw new Error("saved list missing");
    await userEvent.click(within(list).getByRole("button", { name: "Hapus Dari guru lain" }));
    await userEvent.click(within(list).getByRole("button", { name: "Ya, hapus" }));
    expect(await within(list).findByText(/Belum ada ujian tersimpan/)).toBeInTheDocument();
  });

  it("rejects a file that is not an exam", async () => {
    const { container } = renderApp();
    await userEvent.upload(fileInput(container, ".qoreksiin"), new File(["{}"], "lain.qoreksiin"));
    expect(await screen.findByText("Ini bukan file ujian Qoreksiin.")).toBeInTheDocument();
  });

  it("shows the item analysis of the results", async () => {
    const { container } = renderApp();
    await uploadWorkbook(container);

    await userEvent.click(screen.getByRole("button", { name: /Analisis butir soal \(ABS\)/ }));
    expect(screen.getByText(/Hanya 2 siswa/)).toBeInTheDocument();
    expect(screen.getByText("Reliabilitas KR-20")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Lihat sebaran jawaban soal 2" }));
    expect(screen.getByText("1 siswa (50%) · atas 0, bawah 1")).toBeInTheDocument();
  });

  it("offers downloads with ranking and sheet choices that are remembered", async () => {
    const { container } = renderApp();
    await uploadWorkbook(container);

    expect(screen.getByRole("button", { name: "Rekap Excel" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Semua siswa (PDF)" })).toBeEnabled();
    await userEvent.click(screen.getByRole("button", { name: "Seangkatan" }));
    await userEvent.click(screen.getByRole("button", { name: "Semua kelas satu sheet" }));
    expect(JSON.parse(localStorage.getItem("qoreksiin.exportOptions") ?? "{}")).toEqual({
      rank: "all",
      layout: "single",
    });
  });

  it("offers answer sheets to print and to read on the LJK tab", async () => {
    const { container } = renderApp();
    await uploadWorkbook(container);

    await userEvent.click(screen.getByRole("button", { name: "LJK & Foto" }));
    expect(screen.getByText("Cetak LJK")).toBeVisible();
    expect(screen.getByRole("checkbox", { name: /LJK bernama untuk 2 siswa/ })).toBeChecked();
    expect(screen.getByRole("button", { name: "Unduh 2 LJK (PDF)" })).toBeEnabled();

    await userEvent.click(screen.getByRole("checkbox", { name: /LJK bernama/ }));
    expect(screen.getByRole("button", { name: "Unduh 0 LJK (PDF)" })).toBeDisabled();
    await userEvent.clear(screen.getByRole("textbox", { name: "LJK kosong" }));
    await userEvent.type(screen.getByRole("textbox", { name: "LJK kosong" }), "30");
    expect(screen.getByRole("button", { name: "Unduh 30 LJK (PDF)" })).toBeEnabled();
    expect(screen.getByLabelText("Pilih foto atau PDF LJK")).toHaveAttribute("multiple");
    expect(screen.getByRole("combobox", { name: "Kelas untuk LJK kosong" })).toHaveValue("VII-A");
    // Outside the desktop app the AI card explains why it cannot be used.
    expect(screen.getByText("Baca foto bebas dengan AI")).toBeVisible();
    expect(screen.getByText(/hanya ada di aplikasi desktop/)).toBeVisible();
  });
});
