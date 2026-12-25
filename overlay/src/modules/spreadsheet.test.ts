import { afterEach, describe, expect, it } from 'vitest';
import { HyperFormula } from 'hyperformula';

describe('Nexus spreadsheet formula engine', () => {
  let engine: HyperFormula | undefined;
  afterEach(() => {
    engine?.destroy();
    engine = undefined;
  });

  it('calculates ranges and arithmetic formulas locally', () => {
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
    }, { licenseKey: 'gpl-v3', maxRows: 1000, maxColumns: 26 });
    const sheetId = engine.getSheetId('Feuille 1') ?? 0;
    expect(engine.getCellValue({ sheet: sheetId, row: 1, col: 0 })).toBe(25);
  });

  it('returns a formula error for division by zero', () => {
    engine = HyperFormula.buildFromArray([['=1/0']], { licenseKey: 'gpl-v3' });
    expect(String(engine.getCellValue({ sheet: 0, row: 0, col: 0 }))).toContain('DIV');
  });
});
