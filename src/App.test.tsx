// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from './App';

function createMemoryStorage(): Storage {
  let store: Record<string, string> = {};
  return {
    get length() {
      return Object.keys(store).length;
    },
    clear: () => {
      store = {};
    },
    getItem: (key) => (key in store ? store[key] : null),
    key: (index) => Object.keys(store)[index] ?? null,
    removeItem: (key) => {
      delete store[key];
    },
    setItem: (key, value) => {
      store[key] = String(value);
    },
  };
}

describe('Mirai × University CGPA Studio UI', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage());
    document.documentElement.classList.remove('dark');
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('loads Student A (Slide 18) defaults and switches Truncate / Round precision', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByTestId('final-cgpa-value').textContent).toBe('9.20');

    await user.click(screen.getByRole('button', { name: 'Round (.xx)' }));
    expect(screen.getByTestId('final-cgpa-value').textContent).toBe('9.21');

    await user.click(screen.getByRole('button', { name: 'Truncate (.xx)' }));
    expect(screen.getByTestId('final-cgpa-value').textContent).toBe('9.20');
  });

  it('toggles dark mode class on documentElement', async () => {
    const user = userEvent.setup();
    render(<App />);

    const themeBtn = screen.getByRole('button', { name: /switch to dark mode/i });
    await user.click(themeBtn);
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    const lightBtn = screen.getByRole('button', { name: /switch to light mode/i });
    await user.click(lightBtn);
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('triggers Failing Override <40% and rescues course via Medical Certificate in Borderline preset', async () => {
    const user = userEvent.setup();
    render(<App />);

    const presetSelect = screen.getByLabelText(/load preset scenario/i);
    await user.selectOptions(presetSelect, 'borderline');

    // Switch to DSA tab
    const dsaTab = screen.getByRole('tab', { name: /data structures/i });
    await user.click(dsaTab);

    // Initially 64% attendance w/o med cert => 0 marks => total 36.50% => Failing Override alert visible
    expect(screen.getByRole('alert').textContent).toMatch(/Failing Override Active/i);

    // Toggle Med Certificate to Yes => +4 marks => 40.50% => Failing Override disappears
    const yesBtn = screen.getByRole('button', { name: 'Yes' });
    await user.click(yesBtn);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('keeps synced dual inputs aligned and updates University Track CGPA live', async () => {
    const user = userEvent.setup();
    render(<App />);

    const rawMidInput = screen.getByLabelText('Web Development Mid-Term Exam raw marks') as HTMLInputElement;
    const pctMidInput = screen.getByLabelText('Web Development Mid-Term Exam percentage') as HTMLInputElement;

    expect(rawMidInput.value).toBe('17');
    expect(pctMidInput.value).toBe('85');

    await user.clear(pctMidInput);
    await user.type(pctMidInput, '100');
    fireEvent.blur(pctMidInput);

    expect(rawMidInput.value).toBe('20');

    const univInput = screen.getByLabelText('University CGPA') as HTMLInputElement;
    await user.clear(univInput);
    await user.type(univInput, '9.00');
    fireEvent.blur(univInput);

    // Mirai = 9.50 (Web Dev A+ 10, DSA A- 9), Univ = 9.00 => 9.50*0.6 + 9.00*0.4 = 9.30
    expect(screen.getByTestId('final-cgpa-value').textContent).toBe('9.30');
  });

  it('simulates What-If Final Exam scores, resets, and applies changes', async () => {
    const user = userEvent.setup();
    render(<App />);

    const dsaSimInput = screen.getByLabelText(
      'What-If Final Exam numeric input for Data Structures & Algorithms (DSA)'
    ) as HTMLInputElement;

    await user.clear(dsaSimInput);
    await user.type(dsaSimInput, '100');
    fireEvent.blur(dsaSimInput);

    expect(screen.getByTestId('sim-mirai-cgpa').textContent).toBe('10.00');
    expect(screen.getByTestId('sim-final-cgpa').textContent).toBe('9.50');
    // Baseline remains untouched
    expect(screen.getByTestId('final-cgpa-value').textContent).toBe('9.20');

    // Apply simulation
    await user.click(screen.getByRole('button', { name: /apply to scores/i }));
    expect(screen.getByTestId('final-cgpa-value').textContent).toBe('9.50');
  });

  it('adds, edits, and deletes a custom course via modal and displays rubric tables', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /add course/i }));
    const dialog = screen.getByRole('dialog');

    const nameInput = within(dialog).getByPlaceholderText(/system design/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'Cloud Architecture');

    const creditsInput = within(dialog).getByLabelText(/course credits/i);
    await user.clear(creditsInput);
    await user.type(creditsInput, '1.5');
    fireEvent.blur(creditsInput);

    await user.click(within(dialog).getByRole('button', { name: /add course to mirai track/i }));

    expect(screen.getByRole('tab', { name: /cloud architecture/i })).toBeTruthy();

    // Delete the custom course
    await user.click(screen.getByRole('button', { name: /delete cloud architecture/i }));
    expect(screen.queryByRole('tab', { name: /cloud architecture/i })).toBeNull();

    await user.click(screen.getByRole('button', { name: /mirai rubric & rules/i }));
    expect(screen.getByText(/Mirai Percentile Grade Rubric/i)).toBeTruthy();
    expect(screen.getByText(/Attendance Scoring Pattern/i)).toBeTruthy();
  });

  it('allows typing multi-digit values smoothly into Class Mean, Spread SD, and Manual Top %', async () => {
    const user = userEvent.setup();
    render(<App />);

    const meanInput = screen.getByLabelText('Class Mean percentage') as HTMLInputElement;
    await user.clear(meanInput);
    await user.type(meanInput, '85');
    fireEvent.blur(meanInput);
    expect(meanInput.value).toBe('85');

    const sdInput = screen.getByLabelText('Cohort Spread SD') as HTMLInputElement;
    await user.clear(sdInput);
    await user.type(sdInput, '15');
    fireEvent.blur(sdInput);
    expect(sdInput.value).toBe('15');

    await user.click(screen.getByRole('button', { name: 'Enter My Rank' }));
    const manualInput = screen.getByLabelText('Manual class rank numeric input') as HTMLInputElement;
    await user.clear(manualInput);
    await user.type(manualInput, '12');
    fireEvent.blur(manualInput);
    expect(manualInput.value).toBe('12');

    await user.clear(manualInput);
    await user.type(manualInput, '99');
    fireEvent.blur(manualInput);
    expect(manualInput.value).toBe('34');
  });

  it('persists edited University CGPA, Class Mean, and What-If overrides across full unmount and remount', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);

    const univInput = screen.getByLabelText('University CGPA') as HTMLInputElement;
    await user.clear(univInput);
    await user.type(univInput, '7.85');
    fireEvent.blur(univInput);

    const meanInput = screen.getByLabelText('Class Mean percentage') as HTMLInputElement;
    await user.clear(meanInput);
    await user.type(meanInput, '75');
    fireEvent.blur(meanInput);

    const dsaSimInput = screen.getByLabelText(
      'What-If Final Exam numeric input for Data Structures & Algorithms (DSA)'
    ) as HTMLInputElement;
    await user.clear(dsaSimInput);
    await user.type(dsaSimInput, '90');
    fireEvent.blur(dsaSimInput);

    const expectedFinalBeforeUnmount = screen.getByTestId('final-cgpa-value').textContent;

    // Simulate closing and reopening the app
    unmount();
    render(<App />);

    expect((screen.getByLabelText('University CGPA') as HTMLInputElement).value).toBe('7.85');
    expect((screen.getByLabelText('Class Mean percentage') as HTMLInputElement).value).toBe('75');
    expect(
      (
        screen.getByLabelText(
          'What-If Final Exam numeric input for Data Structures & Algorithms (DSA)'
        ) as HTMLInputElement
      ).value
    ).toBe('90');
    expect(screen.getByTestId('final-cgpa-value').textContent).toBe(expectedFinalBeforeUnmount);
  });

  it('switches mobile bottom dock navigation tabs cleanly', async () => {
    const user = userEvent.setup();
    render(<App />);

    const nav = screen.getByRole('navigation', { name: /mobile workspace navigation/i });
    const breakdownBtn = within(nav).getByRole('button', { name: 'Breakdown' });
    const whatIfBtn = within(nav).getByRole('button', { name: 'What-If' });
    const scoresBtn = within(nav).getByRole('button', { name: 'Scores' });

    await user.click(breakdownBtn);
    expect(breakdownBtn.getAttribute('aria-current')).toBe('page');

    await user.click(whatIfBtn);
    expect(whatIfBtn.getAttribute('aria-current')).toBe('page');

    await user.click(scoresBtn);
    expect(scoresBtn.getAttribute('aria-current')).toBe('page');
  });

  it('supports keyboard Escape closing on CourseModal and provides skip-to-content link', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByRole('link', { name: /skip to main content/i }).getAttribute('href')).toBe(
      '#main-content'
    );

    const addCourseBtn = screen.getByRole('button', { name: /add course/i });
    await user.click(addCourseBtn);
    expect(screen.getByRole('dialog')).toBeTruthy();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('uploads descending Class CSV via modal, re-grades against real class ranks, and persists', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);

    await user.click(screen.getByRole('button', { name: 'Class CSV' }));
    await user.click(screen.getByRole('button', { name: /upload \/ paste csv/i }));

    const dialog = screen.getByRole('dialog');
    const textarea = within(dialog).getByLabelText(/csv \/ marks data/i);
    // 10 students where 3 scored 96, 94, 91 — so Web Dev's 88.0% becomes rank #4/10 (B+ 8.5) instead of A+ (10.0)
    await user.type(textarea, '96\n94\n91\n88\n82\n78\n72\n65\n55\n45');

    await user.click(within(dialog).getByRole('button', { name: /use class csv \(10 students\)/i }));

    expect(screen.getByText(/10 students • Top 40\.0% \(Rank #4\)/i)).toBeTruthy();
    expect(screen.getByText(/B\+ ≥ 88\.0%/i)).toBeTruthy();

    // Open Class Leaderboard tab
    await user.click(screen.getByRole('button', { name: /view leaderboard/i }));
    expect(screen.getByText(/Exact Class Grade Cutoffs \(10 Students\)/i)).toBeTruthy();

    // Persists across unmount/remount
    unmount();
    render(<App />);
    expect(screen.getByText(/10 students • Top 40\.0% \(Rank #4\)/i)).toBeTruthy();
  });
});
