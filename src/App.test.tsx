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

describe('Mirai × University CGPA Studio UI (CSV-First Workflow)', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage());
    document.documentElement.classList.remove('dark');
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('starts in clean CSV Hub mode with separate Web Dev & DSA slots and zero legacy cohort/rank clutter', () => {
    render(<App />);

    // Both CSV slots present independently and start awaiting CSV uploads
    const webSlot = screen.getByTestId('csv-slot-course-web-dev');
    const dsaSlot = screen.getByTestId('csv-slot-course-dsa');

    expect(within(webSlot).getByRole('heading', { name: 'Web Development' })).toBeTruthy();
    expect(within(webSlot).getByText('Upload CSV needed')).toBeTruthy();
    expect(within(dsaSlot).getByRole('heading', { name: /Data Structures/i })).toBeTruthy();
    expect(within(dsaSlot).getByText('Upload CSV needed')).toBeTruthy();

    expect(screen.getByTestId('final-cgpa-value').textContent).toBe('—');

    // Legacy Cohort Estimator, Class Mean, Spread SD, and Enter My Rank are completely removed
    expect(screen.queryByText(/Cohort Estimator/i)).toBeNull();
    expect(screen.queryByLabelText(/Class Mean percentage/i)).toBeNull();
    expect(screen.queryByLabelText(/Cohort Spread SD/i)).toBeNull();
    expect(screen.queryByRole('button', { name: /Enter My Rank/i })).toBeNull();
  });

  it('supports distinct Web Dev & DSA CSVs, provisional partial state, and Truncate / Round precision', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Upload Sample CSV to Web Dev only -> provisional calculation while DSA awaits CSV
    const webSlot = screen.getByTestId('csv-slot-course-web-dev');
    await user.click(within(webSlot).getByRole('button', { name: /sample/i }));

    expect(screen.getByText(/Provisional · Missing: Data Structures & Algorithms \(DSA\)/i)).toBeTruthy();
    // Web Dev 88% -> 10.0 Mirai; 10.0*0.6 + 8.77*0.4 = 9.508 -> 9.50
    expect(screen.getByTestId('final-cgpa-value').textContent).toBe('9.50');

    // Upload Sample CSV to DSA too -> full calculation (10.0 + 9.0)/2 = 9.50 Mirai => 9.20 Final
    const dsaSlot = screen.getByTestId('csv-slot-course-dsa');
    await user.click(within(dsaSlot).getByRole('button', { name: /sample/i }));

    expect(screen.getByText(/2\/2 Course CSVs Ready/i)).toBeTruthy();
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

  it('triggers Failing Override <40% and rescues course via Medical Certificate when scores drop', async () => {
    const user = userEvent.setup();
    render(<App />);

    const dsaTab = screen.getByRole('tab', { name: /data structures/i });
    await user.click(dsaTab);

    // Lower attendance to 64% (in Med Cert window -> 0 marks) and lower other scores below 40%
    const attInput = screen.getByLabelText('Data Structures & Algorithms (DSA) attendance percentage') as HTMLInputElement;
    await user.clear(attInput);
    await user.type(attInput, '64');
    fireEvent.blur(attInput);

    const finalInput = screen.getByLabelText('Data Structures & Algorithms (DSA) Final Exam raw marks') as HTMLInputElement;
    await user.clear(finalInput);
    await user.type(finalInput, '4');
    fireEvent.blur(finalInput);

    const midInput = screen.getByLabelText('Data Structures & Algorithms (DSA) Mid-Term Exam raw marks') as HTMLInputElement;
    await user.clear(midInput);
    await user.type(midInput, '10');
    fireEvent.blur(midInput);

    // Total = 0 + 7.5 + 16 + 10 + 4 = 37.50% < 40% -> Failing Override visible
    expect(screen.getByRole('alert').textContent).toMatch(/Failing Override \(< 40%\)/i);

    // Toggle Med Certificate to Yes => +4 marks => 41.50% >= 40% => Failing Override clears
    const yesBtn = screen.getByRole('button', { name: 'Yes' });
    await user.click(yesBtn);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('keeps synced dual inputs aligned and updates University Track CGPA live', async () => {
    const user = userEvent.setup();
    render(<App />);

    const presetSelect = screen.getByLabelText(/load preset scenario/i);
    await user.selectOptions(presetSelect, 'slide-18-demo');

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

    // Web Dev 91% (#2/36 -> A+ 10.0), DSA 76% (#8/32 -> A- 9.0) => Mirai 9.50; 9.50*0.6 + 9.00*0.4 = 9.30
    expect(screen.getByTestId('final-cgpa-value').textContent).toBe('9.30');
  });

  it('switches a course to Enter Final % Directly, matches against CSV, and updates Final CGPA', async () => {
    const user = userEvent.setup();
    render(<App />);

    const presetSelect = screen.getByLabelText(/load preset scenario/i);
    await user.selectOptions(presetSelect, 'slide-18-demo');

    // Web Dev is A+ (10.0). Drop Direct Final % to 45.0% -> Rank #31/36 (86.1%) -> E (6.0)
    await user.click(screen.getByRole('button', { name: /enter final % directly/i }));

    const directInput = screen.getByLabelText('Web Development direct final percentage') as HTMLInputElement;
    expect(directInput.value).toBe('88');

    await user.clear(directInput);
    await user.type(directInput, '45');
    fireEvent.blur(directInput);

    // Web Dev E (6.0) + DSA A- (9.0) => Mirai 7.50 => 7.50*0.6 + 8.77*0.4 = 4.5 + 3.508 = 8.008 -> 8.00
    expect(screen.getByTestId('final-cgpa-value').textContent).toBe('8.00');
  });

  it('simulates What-If Final Exam scores against uploaded CSV, resets, and applies changes', async () => {
    const user = userEvent.setup();
    render(<App />);

    const presetSelect = screen.getByLabelText(/load preset scenario/i);
    await user.selectOptions(presetSelect, 'slide-18-demo');

    const dsaSimInput = screen.getByLabelText(
      'What-If Final Exam numeric input for Data Structures & Algorithms (DSA)'
    ) as HTMLInputElement;

    await user.clear(dsaSimInput);
    await user.type(dsaSimInput, '100');
    fireEvent.blur(dsaSimInput);

    // DSA reaches 85.0% -> #4/32 (Top 12.50% -> A 9.5) => Mirai = (10.0+9.5)/2 = 9.75, Final = 9.358 -> 9.35
    expect(screen.getByTestId('sim-mirai-cgpa').textContent).toBe('9.75');
    expect(screen.getByTestId('sim-final-cgpa').textContent).toBe('9.35');
    expect(screen.getByTestId('final-cgpa-value').textContent).toBe('9.20');

    await user.click(screen.getByRole('button', { name: /apply to scores/i }));
    expect(screen.getByTestId('final-cgpa-value').textContent).toBe('9.35');
  });

  it('adds and deletes a custom course via modal and displays rubric tables', async () => {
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

    await user.click(screen.getByRole('button', { name: /delete cloud architecture/i }));
    expect(screen.queryByRole('tab', { name: /cloud architecture/i })).toBeNull();

    await user.click(screen.getByRole('button', { name: /mirai rubric & rules/i }));
    expect(screen.getByText(/Mirai Percentile Grade Rubric/i)).toBeTruthy();
    expect(screen.getByText(/Attendance Scoring Pattern/i)).toBeTruthy();
  });

  it('uploads descending Class CSV per course via modal, re-grades against real class ranks, and persists', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);

    const webSlot = screen.getByTestId('csv-slot-course-web-dev');
    await user.click(within(webSlot).getByRole('button', { name: /paste csv/i }));

    const dialog = screen.getByRole('dialog');
    const textarea = within(dialog).getByLabelText(/csv \/ marks data/i);
    await user.type(textarea, '96\n94\n91\n88\n82\n78\n72\n65\n55\n45');

    await user.click(within(dialog).getByRole('button', { name: /use web-101 csv \(10 students\)/i }));

    expect(screen.getByText(/10 students • Top 40\.0% \(Rank #4\)/i)).toBeTruthy();
    expect(screen.getByText(/B\+ ≥ 88\.0%/i)).toBeTruthy();
    // DSA slot still needs its own separate CSV
    expect(within(screen.getByTestId('csv-slot-course-dsa')).getByText('Upload CSV needed')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /view leaderboard/i }));
    expect(screen.getByText(/Exact Class Grade Cutoffs \(10 Students\)/i)).toBeTruthy();

    // Update University CGPA and confirm full reload persistence
    const univInput = screen.getByLabelText('University CGPA') as HTMLInputElement;
    await user.clear(univInput);
    await user.type(univInput, '7.85');
    fireEvent.blur(univInput);

    unmount();
    render(<App />);
    expect((screen.getByLabelText('University CGPA') as HTMLInputElement).value).toBe('7.85');
    expect(screen.getByText(/10 students • Top 40\.0% \(Rank #4\)/i)).toBeTruthy();
    expect(within(screen.getByTestId('csv-slot-course-dsa')).getByText('Upload CSV needed')).toBeTruthy();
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

    await user.click(screen.getByRole('button', { name: /add course/i }));
    expect(screen.getByRole('dialog')).toBeTruthy();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
