import { describe, expect, it } from 'vitest';
import {
  buildClassCsvData,
  buildSampleCourseCsv,
  createSampleClassCsvText,
  generateGradedCsvExport,
  parseRawCsvGrid,
  tryAutoBuildCourseCsv,
} from './csvParser';
import { evaluateClassCsvDistribution } from './cgpaEngine';

describe('csvParser', () => {
  it('parses single-column headerless descending marks cleanly', () => {
    const grid = parseRawCsvGrid('98.5\n94\n91.25\n86\n38');
    expect(grid).not.toBeNull();
    expect(grid!.hasHeader).toBe(false);
    expect(grid!.detectedScoreCol).toBe(0);
    expect(grid!.detectedLabelCol).toBeNull();

    const csv = buildClassCsvData(grid!, {
      fileName: 'marks.csv',
      scoreCol: 0,
      labelCol: null,
      maxMarks: 100,
    });
    expect(csv?.entries.map((e) => e.score)).toEqual([98.5, 94, 91.25, 86, 38]);
    expect(csv?.entries[0].label).toBe('Student #1');
  });

  it('parses multi-column CSV with quoted names, sorts descending, and ignores Rank column', () => {
    const raw = [
      'Rank,Student Name,Total Marks',
      '2,"Verma, Riya",88.0',
      '1,"Sharma, Aarav",95.5',
      '3,Kabir,72.0',
    ].join('\n');

    const grid = parseRawCsvGrid(raw);
    expect(grid).not.toBeNull();
    expect(grid!.hasHeader).toBe(true);
    expect(grid!.detectedLabelCol).toBe(1);
    expect(grid!.detectedScoreCol).toBe(2);

    const csv = buildClassCsvData(grid!, {
      fileName: 'batch.csv',
      scoreCol: grid!.detectedScoreCol,
      labelCol: grid!.detectedLabelCol,
      maxMarks: 100,
    });
    expect(csv?.entries.map((e) => [e.label, e.score])).toEqual([
      ['Sharma, Aarav', 95.5],
      ['Verma, Riya', 88],
      ['Kabir', 72],
    ]);
  });

  it('normalizes marks when CSV is out of a custom max score', () => {
    const grid = parseRawCsvGrid('Name,Score\nA,45\nB,25');
    const csv = buildClassCsvData(grid!, {
      fileName: 'mid.csv',
      scoreCol: 1,
      labelCol: 0,
      maxMarks: 50,
    });
    expect(csv?.entries.map((e) => e.score)).toEqual([90, 50]);
  });

  it('generates distinct sample CSV cohorts for Web Development and DSA', () => {
    const webCsv = buildSampleCourseCsv('Web Development');
    const dsaCsv = buildSampleCourseCsv('Data Structures & Algorithms (DSA)');

    expect(webCsv).toBeDefined();
    expect(dsaCsv).toBeDefined();
    expect(webCsv!.entries).toHaveLength(36);
    expect(dsaCsv!.entries).toHaveLength(32);
    expect(webCsv!.entries[0].label).toMatch(/^WEB Student/);
    expect(dsaCsv!.entries[0].label).toMatch(/^DSA Student/);
    expect(webCsv!.entries[0].score).not.toBe(dsaCsv!.entries[0].score);
  });

  it('auto-builds valid CSV data in one call and rejects empty/unparseable text', () => {
    const quick = tryAutoBuildCourseCsv('Student,Marks\nNeha,92\nRohan,84\nSara,77', 'quick.csv');
    expect(quick).not.toBeNull();
    expect(quick!.fileName).toBe('quick.csv');
    expect(quick!.entries.map((e) => e.score)).toEqual([92, 84, 77]);

    expect(tryAutoBuildCourseCsv('')).toBeNull();
    expect(tryAutoBuildCourseCsv('Name\nAlice\nBob')).toBeNull();
  });

  it('generates clean graded CSV export from Web Dev sample cohort', () => {
    const sample = createSampleClassCsvText('Web Development');
    const grid = parseRawCsvGrid(sample)!;
    const csv = buildClassCsvData(grid, {
      fileName: 'sample.csv',
      scoreCol: grid.detectedScoreCol,
      labelCol: grid.detectedLabelCol,
      maxMarks: 100,
    })!;
    const evalResult = evaluateClassCsvDistribution(csv);
    const exported = generateGradedCsvExport(evalResult.leaderboard);
    const lines = exported.split('\n');
    expect(lines[0]).toBe('Rank,Student,Score_Percent,Top_Percentile,Grade,CGPA,Status');
    expect(lines.length).toBe(37); // header + 36 Web Dev students
    expect(lines[1]).toContain('1,WEB Student 01,94.00,2.78,A+,10.0');
    expect(lines[36]).toContain('36,WEB Student 36,31.00,100.00,F,4.0,Fail Override (<40%)');
  });
});
