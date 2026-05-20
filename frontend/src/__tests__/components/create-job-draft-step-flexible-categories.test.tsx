/** @vitest-environment jsdom */
import '@testing-library/jest-dom/vitest';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { CreateJobDraftStep } from '@/features/jobs/createjob/components/CreateJobDraftStep';
import { emptyDraft } from '@/features/jobs/createjob/draftHelpers';
import {
  FLEXIBLE_CATEGORY_NAME_MAX_LENGTH,
  type Draft,
} from '@/features/jobs/createjob/draftTypes';

vi.mock('@/features/jobs/services/jobsApi', () => ({
  createJob: vi.fn().mockResolvedValue({ id: 'new-job-id' }),
}));

function baseDraft(overrides: Partial<Draft> = {}): Draft {
  return { ...emptyDraft(), ...overrides };
}

function renderStep(initialDraft: Draft, onBack = vi.fn()) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <CreateJobDraftStep initialDraft={initialDraft} onBack={onBack} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('CreateJobDraftStep — flexible categories', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    cleanup();
  });

  it('lists every flexible category from the draft when skill matching is flexible', () => {
    const draft = baseDraft({
      skillMatching: 'flexible',
      flexibleCategories: [
        { name: 'Frontend', skills: [] },
        { name: 'Backend', skills: [] },
        { name: 'Databases', skills: [] },
        { name: 'Cloud & DevOps', skills: [] },
      ],
    });
    renderStep(draft);

    expect(screen.getByText('Frontend')).toBeInTheDocument();
    expect(screen.getByText('Backend')).toBeInTheDocument();
    expect(screen.getByText('Databases')).toBeInTheDocument();
    expect(screen.getByText('Cloud & DevOps')).toBeInTheDocument();
  });

  /**
   * Why: The product requires at least one bucket for flexible matching so scoring and
   * requirements text stay well-defined. Regression here would let users publish an invalid shape.
   */
  it('disables remove when only one flexible category remains', () => {
    const draft = baseDraft({
      skillMatching: 'flexible',
      flexibleCategories: [{ name: 'Solo', skills: [] }],
    });
    renderStep(draft);

    const removeBtn = screen.getByTitle('Remove category');
    expect(removeBtn).toBeDisabled();
  });

  /**
   * Why: Confirms delete wiring and that the UI stays usable when hiring managers trim categories.
   */
  it('removes a category when several exist and remove is used', async () => {
    const user = userEvent.setup();
    const draft = baseDraft({
      skillMatching: 'flexible',
      flexibleCategories: [
        { name: 'Alpha', skills: [] },
        { name: 'Beta', skills: [] },
      ],
    });
    renderStep(draft);

    const removeButtons = screen.getAllByTitle('Remove category');
    expect(removeButtons).toHaveLength(2);
    await user.click(removeButtons[0]);

    expect(screen.queryByText('Alpha')).not.toBeInTheDocument();
    expect(screen.getByText('Beta')).toBeInTheDocument();
    expect(screen.getAllByTitle('Remove category')).toHaveLength(1);
  });

  /**
   * Why: Validates the primary “happy path” for adding custom pillars beyond the default four.
   */
  it('adds a category from the text field via the Add button (preserves casing, clears input)', async () => {
    const user = userEvent.setup();
    const draft = baseDraft({
      skillMatching: 'flexible',
      flexibleCategories: [{ name: 'Frontend', skills: [] }],
    });
    renderStep(draft);

    const newCat = screen.getByPlaceholderText('New category name…');
    await user.type(newCat, 'data engineering');
    await user.click(screen.getByRole('button', { name: '+ Add category' }));

    expect(screen.getByText('data engineering')).toBeInTheDocument();
    expect(newCat).toHaveValue('');
  });

  /**
   * Why: Keyboard submit is a common flow; ensures Enter matches button behavior and does not submit the page.
   */
  it('adds a category when pressing Enter in the new-category field', async () => {
    const user = userEvent.setup();
    const draft = baseDraft({
      skillMatching: 'flexible',
      flexibleCategories: [{ name: 'Frontend', skills: [] }],
    });
    renderStep(draft);

    const newCat = screen.getByPlaceholderText('New category name…');
    await user.type(newCat, 'security{enter}');

    expect(screen.getByText('security')).toBeInTheDocument();
    expect(newCat).toHaveValue('');
  });

  it('preserves technical casing such as iOS and GraphQL when adding a category', async () => {
    const user = userEvent.setup();
    const draft = baseDraft({
      skillMatching: 'flexible',
      flexibleCategories: [{ name: 'Frontend', skills: [] }],
    });
    renderStep(draft);

    const newCat = screen.getByPlaceholderText('New category name…');
    await user.type(newCat, 'iOS');
    await user.click(screen.getByRole('button', { name: '+ Add category' }));
    expect(screen.getByText('iOS')).toBeInTheDocument();

    await user.type(newCat, 'GraphQL');
    await user.keyboard('{Enter}');
    expect(screen.getByText('GraphQL')).toBeInTheDocument();
  });

  /**
   * Why: Duplicate buckets would confuse scoring and payload `requirements` text; guard must stay in sync for button + Enter.
   */
  it('blocks duplicate category names case-insensitively for the button and Enter', async () => {
    const user = userEvent.setup();
    const draft = baseDraft({
      skillMatching: 'flexible',
      flexibleCategories: [
        { name: 'Frontend', skills: [] },
        { name: 'Backend', skills: [] },
      ],
    });
    renderStep(draft);

    const newCat = screen.getByPlaceholderText('New category name…');
    await user.type(newCat, 'frontend');

    expect(screen.getByRole('button', { name: '+ Add category' })).toBeDisabled();
    expect(
      screen.getByText('This category already exists. Use a different name.'),
    ).toBeInTheDocument();
    expect(newCat).toHaveAttribute('aria-invalid', 'true');

    await user.keyboard('{Enter}');
    expect(screen.getAllByText('Frontend')).toHaveLength(1);
  });

  /**
   * Why: Hiring managers need explicit feedback when the name clashes; silent disable alone is easy to misread as a bug.
   */
  it('shows the duplicate hint while the new name clashes, and hides it when the name becomes unique', async () => {
    const user = userEvent.setup();
    const draft = baseDraft({
      skillMatching: 'flexible',
      flexibleCategories: [{ name: 'Frontend', skills: [] }],
    });
    renderStep(draft);

    const newCat = screen.getByPlaceholderText('New category name…');
    await user.type(newCat, 'front');
    expect(
      screen.queryByText('This category already exists. Use a different name.'),
    ).not.toBeInTheDocument();

    await user.type(newCat, 'end');
    expect(screen.getByText('This category already exists. Use a different name.')).toBeInTheDocument();

    await user.clear(newCat);
    await user.type(newCat, 'Mobile');
    expect(
      screen.queryByText('This category already exists. Use a different name.'),
    ).not.toBeInTheDocument();
    expect(newCat).not.toHaveAttribute('aria-invalid', 'true');
  });

  /**
   * Why: After a successful add, the field clears; the hint must not stick around for an empty value.
   */
  it('does not show the duplicate hint for an empty new-category field after adding a valid category', async () => {
    const user = userEvent.setup();
    const draft = baseDraft({
      skillMatching: 'flexible',
      flexibleCategories: [{ name: 'Frontend', skills: [] }],
    });
    renderStep(draft);

    const newCat = screen.getByPlaceholderText('New category name…');
    await user.type(newCat, 'Security');
    await user.click(screen.getByRole('button', { name: '+ Add category' }));

    expect(newCat).toHaveValue('');
    expect(
      screen.queryByText('This category already exists. Use a different name.'),
    ).not.toBeInTheDocument();
  });

  /**
   * Why: Empty labels must not create rows; avoids junk categories in API payloads.
   */
  it('keeps Add disabled for blank input and does not add on Enter when empty', async () => {
    const user = userEvent.setup();
    const draft = baseDraft({
      skillMatching: 'flexible',
      flexibleCategories: [{ name: 'Only', skills: [] }],
    });
    renderStep(draft);

    const addBtn = screen.getByRole('button', { name: '+ Add category' });
    expect(addBtn).toBeDisabled();

    const newCat = screen.getByPlaceholderText('New category name…');
    await user.click(newCat);
    await user.keyboard('{Enter}');

    expect(screen.queryByText('Untitled')).not.toBeInTheDocument();
    expect(screen.getByText('Only')).toBeInTheDocument();
  });

  /**
   * Why: After adding, focus returns to the same field so power users can add several categories quickly.
   */
  it('focuses the new-category input after adding with the button', async () => {
    const user = userEvent.setup();
    const draft = baseDraft({
      skillMatching: 'flexible',
      flexibleCategories: [{ name: 'A', skills: [] }],
    });
    renderStep(draft);

    const newCat = screen.getByPlaceholderText('New category name…') as HTMLInputElement;
    await user.type(newCat, 'B');
    await user.click(screen.getByRole('button', { name: '+ Add category' }));

    expect(document.activeElement).toBe(newCat);
  });

  /**
   * Why: Each row has its own ChipEditor; we must not write skills into the wrong category (index bugs).
   */
  it('appends skills only to the intended flexible category', async () => {
    const user = userEvent.setup();
    const draft = baseDraft({
      skillMatching: 'flexible',
      flexibleCategories: [
        { name: 'BucketA', skills: [] },
        { name: 'BucketB', skills: [] },
      ],
    });
    renderStep(draft);

    const rowA = screen.getByText('BucketA').closest('div')!.parentElement!;
    const chipInputA = within(rowA).getByPlaceholderText('add…');
    await user.type(chipInputA, 'Go{enter}');

    const rowB = screen.getByText('BucketB').closest('div')!.parentElement!;
    expect(within(rowB).queryByText('Go')).not.toBeInTheDocument();
    expect(within(rowA).getByText('Go')).toBeInTheDocument();
  });

  /**
   * Why: The add-category UI only applies to flexible mode; strict mode uses fixed tool/soft fields instead.
   */
  it('shows a character counter and enforces the max category name length', async () => {
    const user = userEvent.setup();
    const draft = baseDraft({
      skillMatching: 'flexible',
      flexibleCategories: [{ name: 'Frontend', skills: [] }],
    });
    renderStep(draft);

    const newCat = screen.getByPlaceholderText('New category name…') as HTMLInputElement;
    expect(screen.getByText(`0/${FLEXIBLE_CATEGORY_NAME_MAX_LENGTH}`)).toBeInTheDocument();
    expect(newCat).toHaveAttribute('maxLength', String(FLEXIBLE_CATEGORY_NAME_MAX_LENGTH));

    const maxName = 'x'.repeat(FLEXIBLE_CATEGORY_NAME_MAX_LENGTH);
    await user.type(newCat, maxName);
    expect(screen.getByText(`${FLEXIBLE_CATEGORY_NAME_MAX_LENGTH}/${FLEXIBLE_CATEGORY_NAME_MAX_LENGTH}`)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '+ Add category' })).toBeEnabled();

    await user.click(screen.getByRole('button', { name: '+ Add category' }));
    expect(screen.getByText(maxName)).toBeInTheDocument();
  });

  it('hides flexible add/remove UI when skill matching is strict', async () => {
    const user = userEvent.setup();
    const draft = baseDraft({ skillMatching: 'flexible' });
    renderStep(draft);

    await user.click(screen.getByRole('button', { name: 'Strict' }));

    expect(screen.queryByPlaceholderText('New category name…')).not.toBeInTheDocument();
    expect(screen.queryByTitle('Remove category')).not.toBeInTheDocument();
    expect(screen.getByPlaceholderText('e.g. Datadog, Terraform')).toBeInTheDocument();
  });
});
