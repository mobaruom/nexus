import { afterEach, describe, expect, it } from 'vitest';
import { HyperFormula } from 'hyperformula';
import ExcelJS from 'exceljs';
import { columnIndex, columnName, toExcelFormula, toFrenchFormula } from './SpreadsheetTool';

describe('Nexus spreadsheet formula engine', () => {
  let engine: HyperFormula | undefined;
  afterEach(() => {
    engine?.destroy();
    engine = undefined;
  });

  it('supports 52 columns from A through AZ', () => {\n    expect(columnName(0)).toBe('A');\n    expect(columnName(25)).toBe('Z');\n    expect(columnName(26)).toBe('AA');\n    expect(columnName(51)).toBe('AZ');\n    expect(columnIndex('AZ')).toBe(51);\n  });\n\n  it('calculates ranges and arithmetic formulas locally', () => {
    engine = HyperFormula.buildFromArray([
      ['10'],
      ['15'],
      ['=SUM(A1:A2)'],
      ['=A3*2'],
    ], { licenseKey: 'gpl-v3' });
    expect(engine.getCellValue({ sheet: 0, row: 2, col: 0 })).toBe(25);
    expect(engine.getCellValue({ sheet: 0, row: 3, col: 0 })).toBe(50);
  });

  it('supports multiple sheets and cross-sheet references', () => {
    engine = HyperFormula.buildFromSheets({
      'Feuille 1': [['10'], ["='Feuille 2'!A1+5"]],
      'Feuille 2': [['20']],
    }, { licenseKey: 'gpl-v3', maxRows: 1000, maxColumns: 52 });
    const sheetId = engine.getSheetId('Feuille 1') ?? 0;
    expect(engine.getCellValue({ sheet: sheetId, row: 1, col: 0 })).toBe(25);
  });

  it('translates French formulas to Excel function names', () => {
    expect(toExcelFormula('SOMME(A1:A3)')).toBe('SUM(A1:A3)');
    expect(toExcelFormula('SOMME.SI(A1:A3; "oui")')).toBe('SUMIF(A1:A3, "oui")');
  });

  it('translates Excel formulas back to French names', () => {
    expect(toFrenchFormula('AVERAGE(A1:A3)')).toBe('MOYENNE(A1:A3)');
    expect(toFrenchFormula('SUMIF(A1:A3, "oui")')).toBe('SOMME.SI(A1:A3; "oui")');
  });

  it('exports and imports a workbook with multiple sheets', async () => {
    const workbook = new ExcelJS.Workbook();
    workbook.addWorksheet('Données').addRows([['Nom', 'Valeur'], ['Test', 42]]);
    workbook.addWorksheet('Synthèse').addRow(['Total', 42]);
    const buffer = await workbook.xlsx.writeBuffer();
    const restored = new ExcelJS.Workbook();
    await restored.xlsx.load(buffer);
    expect(restored.worksheets).toHaveLength(2);
    expect(restored.getWorksheet('Données')?.getCell('A2').value).toBe('Test');
    expect(restored.getWorksheet('Synthèse')?.getCell('B1').value).toBe(42);
  });

  it('returns a formula error for division by zero', () => {
    engine = HyperFormula.buildFromArray([['=1/0']], { licenseKey: 'gpl-v3' });
    expect(String(engine.getCellValue({ sheet: 0, row: 0, col: 0 }))).toContain('DIV');
  });
});
