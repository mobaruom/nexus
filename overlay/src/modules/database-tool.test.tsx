// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { db } from "../lib/db";
import DatabaseTool from "./DatabaseTool";

const key = "module-data:database";

describe("Nexus database builder", () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
  });

  afterEach(async () => {
    cleanup();
    await db.delete();
  });

  const addField = async (name: string, type: string, options?: string) => {
    // DatabaseTool hydrates its IndexedDB state asynchronously on mount.
    // Wait for the form to become ready before interacting with it.
    await screen.findByLabelText("Nom du champ");
    fireEvent.change(screen.getByLabelText("Nom du champ"), { target: { value: name } });
    fireEvent.change(screen.getByLabelText("Type du champ"), { target: { value: type } });
    if (options !== undefined) {
      fireEvent.change(screen.getByLabelText("Options du champ"), { target: { value: options } });
    }
    fireEvent.click(screen.getByRole("button", { name: "Ajouter un champ" }));
    await waitFor(async () => {
      const saved = await db.settings.get(key);
      expect(saved?.value).toMatchObject({
        fields: expect.arrayContaining([expect.objectContaining({ name, type })]),
      });
    });
  };

  it("supports text, number, date, select and checkbox fields with local persistence", async () => {
    render(<DatabaseTool />);

    await addField("Nom", "text");
    await addField("Montant", "number");
    await addField("Échéance", "date");
    await addField("Statut", "select", "Ouvert,Clos");
    await addField("Payé", "checkbox");

    fireEvent.change(screen.getByLabelText("Nom"), { target: { value: "Facture test" } });
    fireEvent.change(screen.getByLabelText("Montant"), { target: { value: "125.50" } });
    fireEvent.change(screen.getByLabelText("Échéance"), { target: { value: "2026-12-25" } });
    fireEvent.change(screen.getByLabelText("Statut"), { target: { value: "Clos" } });
    fireEvent.click(screen.getByLabelText("Payé"));
    fireEvent.click(screen.getByRole("button", { name: "Ajouter une ligne" }));

    await waitFor(async () => {
      const saved = await db.settings.get(key);
      expect(saved?.value).toMatchObject({
        rows: [
          expect.objectContaining({
            Nom: "Facture test",
            Montant: "125.50",
            "Échéance": "2026-12-25",
            Statut: "Clos",
            Payé: "true",
          }),
        ],
      });
    });
    expect(screen.getAllByText("Oui").length).toBeGreaterThan(0);
  });

  it("sorts numeric values and filters rows", async () => {
    render(<DatabaseTool />);
    await addField("Montant", "number");

    fireEvent.change(screen.getByLabelText("Montant"), { target: { value: "10" } });
    fireEvent.click(screen.getByRole("button", { name: "Ajouter une ligne" }));
    fireEvent.change(screen.getByLabelText("Montant"), { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: "Ajouter une ligne" }));

    fireEvent.change(screen.getByLabelText("Trier par champ"), { target: { value: "Montant" } });
    let rows = screen.getAllByRole("row");
    expect(within(rows[1]).getByText("2")).toBeTruthy();
    expect(within(rows[2]).getByText("10")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Inverser le tri" }));
    rows = screen.getAllByRole("row");
    expect(within(rows[1]).getByText("10")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Filtrer la base"), { target: { value: "2" } });
    rows = screen.getAllByRole("row");
    expect(rows).toHaveLength(2);
    expect(within(rows[1]).getByText("2")).toBeTruthy();
  });

  it("migrates existing text-only column schemas without losing rows", async () => {
    await db.settings.put({
      key,
      value: {
        columns: ["Nom", "Statut"],
        rows: [{ __id: "legacy-1", Nom: "Ancienne ligne", Statut: "Ouvert" }],
      },
    });

    render(<DatabaseTool />);
    expect(await screen.findByText("Ancienne ligne")).toBeTruthy();
    expect(screen.getByLabelText("Nom")).toBeTruthy();

    await waitFor(async () => {
      const saved = await db.settings.get(key);
      expect(saved?.value).toMatchObject({
        rows: [expect.objectContaining({ __id: "legacy-1", Nom: "Ancienne ligne", Statut: "Ouvert" })],
      });
    });
  });
});
